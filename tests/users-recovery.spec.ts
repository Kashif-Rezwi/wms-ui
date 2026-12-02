import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const api = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || '').replace(/\/$/, '');
interface Account { id: number; username: string; role: string; version: number; is_active: boolean }
function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}
async function setup(page: Page, request: APIRequestContext) {
  const username = process.env.EVAL_ADMIN_USERNAME, password = process.env.EVAL_ADMIN_PASSWORD;
  if (!api || !username || !password) throw new Error('Supply API_BASE_URL and evaluator credentials.');
  await page.goto('/users');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create user', exact: true })).toBeEnabled();
  const token = JSON.parse((await page.evaluate(() => sessionStorage.getItem('wms.session')))!).token;
  const headers = { Authorization: `Token ${token}` };
  const name = `pw_recovery_${randomUUID().replaceAll('-', '').slice(0, 18)}`;
  const response = await request.post(`${api}/api/users/`, { headers, data: { username: name, password: `Test!${randomUUID()}-Z9`, role: 'auditor' } });
  expect(response.status()).toBe(201);
  const account: Account = (await response.json()).data;
  await page.getByRole('button', { name: 'Refresh users', exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  const cleanup = async () => {
    const users: Account[] = (await (await request.get(`${api}/api/users/`, { headers })).json()).data.users;
    const current = users.find(user => user.id === account.id);
    if (current?.is_active) expect((await request.patch(`${api}/api/users/${current.id}/`, { headers,
      data: { expected_version: current.version, is_active: false } })).status()).toBe(200);
  };
  return { headers, account, cleanup };
}
function accountCard(page: Page, username: string) {
  return page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: username, exact: true }) });
}

test('post-edit refresh starts after the write and a delayed older list cannot replace it', async ({ page, request }) => {
  // Exercise the generation guard even when cancelling an old fetch is ineffective.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = (input, init) => original(input, { ...init, signal: undefined });
  });
  const fixture = await setup(page, request);
  const arrived = deferred(), release = deferred(), delivered = deferred();
  let hold = true, mutationReturned = false, freshReads = 0;
  page.on('response', response => {
    if (response.url() === `${api}/api/users/${fixture.account.id}/` && response.request().method() === 'PATCH') mutationReturned = true;
  });
  await page.route('**/api/users/', async route => {
    if (route.request().method() !== 'GET') { await route.continue(); return; }
    if (mutationReturned) freshReads++;
    if (!hold) { await route.continue(); return; }
    hold = false;
    const response = await route.fetch();
    arrived.release(); await release.promise;
    await route.fulfill({ response }); delivered.release();
  });
  try {
    await page.getByRole('button', { name: 'Refresh users', exact: true }).click();
    await arrived.promise;
    await page.getByRole('button', { name: `Change role for ${fixture.account.username}`, exact: true }).click();
    await page.getByLabel('Role', { exact: true }).selectOption('technician');
    await page.getByRole('button', { name: 'Confirm role', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(accountCard(page, fixture.account.username).getByText('technician · Active', { exact: true })).toBeVisible();
    expect(freshReads).toBeGreaterThanOrEqual(1);
    release.release(); await delivered.promise;
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
    await expect(accountCard(page, fixture.account.username).getByText('technician · Active', { exact: true })).toBeVisible();
  } finally { release.release(); await fixture.cleanup(); }
});

test('a saved edit and failed list refresh are distinguished and retry never saves twice', async ({ page, request }) => {
  const fixture = await setup(page, request);
  let failReads = false, writes = 0;
  await page.route('**/api/users/', async route => {
    if (failReads && route.request().method() === 'GET') await route.abort('failed'); else await route.continue();
  });
  await page.route(`**/api/users/${fixture.account.id}/`, async route => {
    if (route.request().method() !== 'PATCH') { await route.continue(); return; }
    writes++;
    const response = await route.fetch(); expect(response.status()).toBe(200);
    failReads = true; await route.fulfill({ response });
  });
  try {
    await page.getByRole('button', { name: `Change role for ${fixture.account.username}`, exact: true }).click();
    await page.getByLabel('Role', { exact: true }).selectOption('technician');
    await page.getByRole('button', { name: 'Confirm role', exact: true }).click();
    await expect(page.getByRole('dialog').getByText(/Change role saved, but the account list could not be refreshed/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm role', exact: true })).toBeDisabled();
    expect(writes).toBe(1);
    failReads = false;
    await page.getByRole('button', { name: 'Retry account refresh', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Change role saved. Account list refreshed.', { exact: true })).toBeVisible();
    await expect(accountCard(page, fixture.account.username).getByText('technician · Active', { exact: true })).toBeVisible();
    expect(writes).toBe(1);
  } finally { failReads = false; await fixture.cleanup(); }
});

test('an open stale mobile dialog requires successful refresh and deliberate current-data confirmation', async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 850 });
  const fixture = await setup(page, request);
  let writes = 0;
  page.on('request', outgoing => { if (outgoing.url() === `${api}/api/users/${fixture.account.id}/` && outgoing.method() === 'PATCH') writes++; });
  await page.getByRole('button', { name: `Change role for ${fixture.account.username}`, exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await page.route('**/api/users/', route => route.abort('failed'));
  try {
    await expect(page.getByRole('button', { name: 'Confirm role', exact: true })).toBeDisabled({ timeout: 5000 });
    expect((await request.patch(`${api}/api/users/${fixture.account.id}/`, { headers: fixture.headers,
      data: { expected_version: 0, role: 'technician' } })).status()).toBe(200);
    await page.getByRole('button', { name: 'Refresh account data', exact: true }).click();
    await expect(page.getByRole('dialog').getByText(/Account data could not be refreshed/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm role', exact: true })).toBeDisabled();
    await page.unroute('**/api/users/');
    await page.getByRole('button', { name: 'Refresh account data', exact: true }).click();
    await expect(page.getByRole('dialog').getByText(new RegExp(`Current account: ${fixture.account.username}.*technician.*version 1`))).toBeVisible();
    await expect(page.getByRole('button', { name: 'Confirm role', exact: true })).toBeDisabled();
    expect(writes).toBe(0);
    await page.getByRole('button', { name: 'Use refreshed account data', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Confirm role', exact: true })).toBeEnabled();
    expect(writes).toBe(0);
    await page.getByRole('button', { name: 'Confirm role', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const current = (await (await request.get(`${api}/api/users/`, { headers: fixture.headers })).json()).data.users.find((user: Account) => user.id === fixture.account.id);
    expect(current.role).toBe('auditor'); expect(current.version).toBe(2); expect(writes).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await page.unroute('**/api/users/'); await fixture.cleanup(); }
});
