import { expect, test, type Page } from '@playwright/test';

const api = (process.env.API_BASE_URL || '').replace(/\/$/, '');
function credentials(role = 'TECHNICIAN') {
  const username = process.env[`EVAL_${role}_USERNAME`];
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!api || !username || !password) throw new Error('Supply API_BASE_URL and six EVAL_* values.');
  return { username, password };
}
async function signIn(page: Page, role = 'TECHNICIAN') {
  await page.goto('/login');
  await page.getByLabel('Username', { exact: true }).fill(credentials(role).username);
  await page.getByLabel('Password', { exact: true }).fill(credentials(role).password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: /A1.*Transfer/i })).toBeVisible();
}
async function fillLoad(page: Page, suffix: string, destination: string) {
  await page.getByRole('button', { name: 'Load pallet', exact: true }).click();
  await page.getByLabel('Pallet number', { exact: true }).fill(`PW-${suffix}`);
  await page.getByLabel('Barcode', { exact: true }).fill(`PW-BC-${suffix}`);
  await page.getByLabel('Item name', { exact: true }).fill('Repeatable test stock');
  await page.getByLabel('Quantity', { exact: true }).fill('12');
  await page.getByLabel('Destination', { exact: true }).selectOption(destination);
}

test('real load, persisted details, unload and responsive keyboard dialogs', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await signIn(page);
  const token = JSON.parse((await page.evaluate(() => sessionStorage.getItem('wms.session')))!).token;
  const auth = { Authorization: `Token ${token}` };
  const snapshot = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
  const destination = snapshot.locations.find((row: {code:string;pallet:unknown}) => row.code !== 'A1' && !row.pallet).code;
  const suffix = `${Date.now()}`;
  await fillLoad(page, suffix, destination);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm load', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`${destination}.*Occupied`, 'i') })).toBeVisible();
  await page.getByRole('button', { name: new RegExp(`${destination}.*Occupied`, 'i') }).click();
  await expect(page.getByText(`PW-BC-${suffix}`, { exact: true })).toBeVisible();
  const after = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
  expect(after.counts.occupied).toBe(snapshot.counts.occupied + 1);
  const pallet = after.locations.find((row: {code:string}) => row.code === destination).pallet;
  await page.getByRole('button', { name: 'Unload pallet', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Unload pallet', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm unload', exact: true }).click();
  await expect(page.getByRole('button', { name: new RegExp(`${destination}.*Free`, 'i') })).toBeVisible();
  const final = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
  expect(final.counts.occupied).toBe(snapshot.counts.occupied);
  expect(final.locations.some((row: {pallet:{id:string}|null}) => row.pallet?.id === pallet.id)).toBe(false);
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('link', { name: 'Shuttle', exact: true }).click();
  await expect(page.getByText('SH-01', { exact: true })).toBeVisible();
  await expect(page.getByText(/82%/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('another account update appears within five seconds and auditor cannot mutate', async ({ page, request }) => {
  await signIn(page, 'AUDITOR');
  await expect(page.getByRole('button', { name: 'Load pallet', exact: true })).toHaveCount(0);
  const login = await request.post(`${api}/api/auth/login/`, { data: credentials() });
  expect(login.status()).toBe(200);
  const auth = { Authorization: `Token ${(await login.json()).data.token}` };
  const before = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
  const destination = before.locations.find((row: {code:string;pallet:unknown}) => row.code !== 'A1' && !row.pallet);
  const suffix = `${Date.now()}`;
  const loaded = await request.post(`${api}/api/warehouse/load/`, { headers: auth, data: {
    destination: destination.code, location_version: destination.version, pallet_number: `SYNC-${suffix}`,
    barcode: `SYNC-BC-${suffix}`, item_name: 'Other session', quantity: 2,
  } });
  expect(loaded.status()).toBe(201);
  try {
    await expect(page.getByRole('button', { name: new RegExp(`${destination.code}.*Occupied`, 'i') })).toBeVisible({ timeout: 5000 });
  } finally {
    const row = (await loaded.json()).data.locations.find((item: {code:string}) => item.code === destination.code);
    expect((await request.post(`${api}/api/warehouse/unload/`, { headers: auth, data: {
      location: row.code, location_version: row.version, pallet_id: row.pallet.id,
    } })).status()).toBe(200);
  }
});

test('a committed load with a lost response refreshes without replaying the write', async ({ page, request }) => {
  await signIn(page);
  const stored = await page.evaluate(() => sessionStorage.getItem('wms.session'));
  const auth = { Authorization: `Token ${JSON.parse(stored!).token}` };
  const before = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
  const destination = before.locations.find((row: {code:string;pallet:unknown}) => row.code !== 'A1' && !row.pallet);
  let writes = 0;
  let reads = 0;
  page.on('request', outgoing => { if (outgoing.url().endsWith('/api/warehouse/')) reads++; });
  await page.route('**/api/warehouse/load/', async route => {
    writes++;
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    await route.abort('failed');
  });
  try {
    await fillLoad(page, `LOST-${Date.now()}`, destination.code);
    await page.getByRole('button', { name: 'Confirm load', exact: true }).click();
    await expect(page.getByText(/unconfirmed|uncertain|could not confirm/i).first()).toBeVisible();
    await expect.poll(() => reads, { timeout: 5000 }).toBeGreaterThanOrEqual(2);
    expect(writes).toBe(1);
    const after = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
    expect(after.revision).toBe(before.revision + 1);
    expect(after.counts.occupied).toBe(before.counts.occupied + 1);
  } finally {
    const current = (await (await request.get(`${api}/api/warehouse/`, { headers: auth })).json()).data;
    const row = current.locations.find((item: {code:string}) => item.code === destination.code);
    if (row.pallet) expect((await request.post(`${api}/api/warehouse/unload/`, { headers: auth, data: {
      location: row.code, location_version: row.version, pallet_id: row.pallet.id,
    } })).status()).toBe(200);
  }
});

test('failed stock refresh disables writes and retains the last snapshot until recovery', async ({ page }) => {
  await signIn(page);
  await page.route('**/api/warehouse/', route => route.abort('failed'));
  await expect(page.getByRole('button', { name: 'Load pallet', exact: true })).toBeDisabled({ timeout: 5000 });
  await expect(page.getByRole('button', { name: /A1.*Transfer/i })).toBeVisible();
  await page.unroute('**/api/warehouse/');
  await expect(page.getByRole('button', { name: 'Load pallet', exact: true })).toBeEnabled({ timeout: 5000 });
});

test('auditor dashboard separates live counts from seven labelled reproducible samples', async ({ page, request }) => {
  await signIn(page, 'AUDITOR');
  const auth = { Authorization: `Token ${JSON.parse((await page.evaluate(() => sessionStorage.getItem('wms.session')))!).token}` };
  const data = (await (await request.get(`${api}/api/dashboard/`, { headers: auth })).json()).data;
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Live now', exact: true })).toBeVisible();
  await expect(page.getByText(`${data.current.occupied} occupied`, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sample history — seven completed UTC days' })).toBeVisible();
  await expect(page.getByText('synthetic_samples_v1', { exact: true })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(8);
  for (const sample of data.history.samples) {
    const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: sample.date, exact: true }) });
    await expect(row.getByRole('cell')).toHaveText([String(sample.occupied), String(sample.free)]);
  }
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
