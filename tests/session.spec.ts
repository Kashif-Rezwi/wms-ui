import { expect, test, type Page } from '@playwright/test';

const api = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || '').replace(/\/$/, '');
const key = 'wms.session';
function credentials(role = 'TECHNICIAN') {
  const username = process.env[`EVAL_${role}_USERNAME`];
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!username || !password || !api) throw new Error('Supply API_BASE_URL and all six EVAL_* values.');
  return { username, password };
}
async function signIn(page: Page, role = 'TECHNICIAN') {
  const values = credentials(role);
  await page.getByLabel('Username', { exact: true }).fill(values.username);
  await page.getByLabel('Password', { exact: true }).fill(values.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
}
async function storage(page: Page) {
  return page.evaluate(name => sessionStorage.getItem(name), key);
}
function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}

test('real login, reload validation gate, unchanged expiry and presented-token logout', async ({ page, request }) => {
  await page.goto('/login');
  await signIn(page);
  const before = await storage(page);
  expect(before).not.toBeNull();
  const original = JSON.parse(before!);
  const held = deferred();
  const arrived = deferred();
  let intercept = true;
  await page.route('**/api/auth/me/', async route => {
    if (intercept) { intercept = false; arrived.release(); await held.promise; }
    await route.continue();
  });
  try {
    await page.reload();
    await arrived.promise;
    await expect(page.getByRole('heading', { name: 'Checking your session…' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toHaveCount(0);
    await expect(page.getByText(credentials().username, { exact: true })).toHaveCount(0);
    expect(await storage(page)).toBe(before);
    held.release();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
    expect(JSON.parse((await storage(page))!).expiresAt).toBe(original.expiresAt);
    await page.getByRole('button', { name: 'Check session', exact: true }).click();
    expect(await storage(page)).toBe(before);
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    expect(await storage(page)).toBeNull();
    await expect.poll(async () => (await request.get(`${api}/api/auth/me/`, { headers: { Authorization: `Token ${original.token}` } })).status()).toBe(401);
  } finally { held.release(); }
});

for (const failure of ['network', 'server']) {
  test(`temporary ${failure} failure retains restored token and retry uses real API`, async ({ page }) => {
    await page.goto('/login');
    await signIn(page);
    const before = await storage(page);
    await page.route('**/api/auth/me/', async route => {
      if (failure === 'network') await route.abort('failed');
      else await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'service_unavailable', message: 'Temporary failure.' } }) });
    });
    await page.reload();
    await expect(page.getByRole('button', { name: 'Retry session check' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toHaveCount(0);
    expect(await storage(page)).toBe(before);
    await page.unroute('**/api/auth/me/');
    await page.getByRole('button', { name: 'Retry session check' }).click();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
    expect(await storage(page)).toBe(before);
  });
}

test('a real replacement-login 401 clears stored and visible session state', async ({ page, request }) => {
  await page.goto('/login');
  await signIn(page);
  const replacement = await request.post(`${api}/api/auth/login/`, { data: credentials() });
  expect(replacement.status()).toBe(200);
  const token = (await replacement.json()).data.token;
  try {
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Workspace' })).toHaveCount(0);
    expect(await storage(page)).toBeNull();
    await expect(page.getByText('Your session has ended. Sign in again.')).toBeVisible();
  } finally { await request.post(`${api}/api/auth/logout/`, { headers: { Authorization: `Token ${token}` } }); }
});

for (const late of ['success', '401']) {
  test(`a late old-session ${late} cannot affect a newer session`, async ({ page }) => {
    // Force cancellation to be ineffective so the generation guard itself is exercised.
    await page.addInitScript(() => {
      const original = window.fetch.bind(window);
      window.fetch = (input, init) => original(input, { ...init, signal: undefined });
    });
    await page.goto('/login');
    await signIn(page, 'ADMIN');
    const held = deferred();
    const arrived = deferred();
    const delivered = deferred();
    let intercept = true;
    await page.route('**/api/auth/me/', async route => {
      if (!intercept) { await route.continue(); return; }
      intercept = false;
      const response = late === 'success' ? await route.fetch() : null;
      arrived.release();
      await held.promise;
      // The old key has really been logged out before this delayed 401 fetch.
      const finalResponse = response || await route.fetch();
      expect(finalResponse.status()).toBe(late === 'success' ? 200 : 401);
      await route.fulfill({ response: finalResponse });
      delivered.release();
    });
    try {
      await page.getByRole('button', { name: 'Check session', exact: true }).click();
      await arrived.promise;
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      await signIn(page, 'AUDITOR');
      const newer = await storage(page);
      held.release();
      await delivered.promise;
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(null))));
      await expect(page.getByText(credentials('AUDITOR').username, { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0);
      await expect.poll(() => storage(page)).toBe(newer);
      await page.getByRole('button', { name: 'Check session', exact: true }).click();
      await expect(page.getByText(credentials('AUDITOR').username, { exact: true })).toBeVisible();
    } finally { held.release(); }
  });
}

for (const role of ['ADMIN', 'AUDITOR', 'TECHNICIAN']) {
  test(`${role.toLowerCase()} navigation and direct route guards use current permissions`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/users');
    await signIn(page, role);
    await expect(page.getByRole('heading', { name: role === 'ADMIN' ? 'Users' : 'Warehouse', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Warehouse', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Shuttle', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Dashboard', exact: true })).toHaveCount(role === 'TECHNICIAN' ? 0 : 1);
    await expect(page.getByRole('link', { name: 'Users', exact: true })).toHaveCount(role === 'ADMIN' ? 1 : 0);
    await page.goto('/users');
    await expect(page.getByRole('heading', { name: role === 'ADMIN' ? 'Users' : 'Warehouse', exact: true })).toBeVisible();
    if (role === 'ADMIN') await expect(page.getByRole('button', { name: 'Create user', exact: true })).toBeVisible();
    else await expect(page.getByRole('button', { name: /A1.*Transfer/i })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('keyboard login feedback and responsive layouts at 320, 768, 1024 and 1440px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Username', { exact: true })).toBeFocused();
  await page.getByLabel('Username', { exact: true }).fill(credentials().username);
  await page.getByLabel('Password', { exact: true }).fill('invalid-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('status')).toBeFocused();
  await signIn(page);
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const link of await page.getByRole('navigation').getByRole('link').all()) {
      const box = await link.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
  }
  await page.screenshot({ path: 'test-results/desktop-session.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 800 });
  await page.screenshot({ path: 'test-results/mobile-session.png', fullPage: true });
});

test('lost logout response still clears the local session and the real token', async ({ page, request }) => {
  await page.goto('/login');
  await signIn(page);
  const token = JSON.parse((await storage(page))!).token;
  await page.route('**/api/auth/logout/', async route => { await route.fetch(); await route.abort('failed'); });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await storage(page)).toBeNull();
  await expect(page.getByText(/Server sign-out could not be confirmed/)).toBeVisible();
  expect((await request.get(`${api}/api/auth/me/`, { headers: { Authorization: `Token ${token}` } })).status()).toBe(401);
});
