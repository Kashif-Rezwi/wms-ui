import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Optional extra fixture: never change a supplied EVAL_* account's password.
// The API repository documents the explicit isolated local fixture command.
test('disposable admin self-reset clears browser state for confirmed and lost responses', async ({ page, request }) => {
  const username = process.env.SELF_RESET_ADMIN_USERNAME;
  const original = process.env.SELF_RESET_ADMIN_PASSWORD;
  const api = (process.env.API_BASE_URL || '').replace(/\/$/, '');
  test.skip(!username || !original, 'Supply the documented extra isolated SELF_RESET_ADMIN_* fixture; demo passwords must remain unchanged.');
  if (!api || !username!.startsWith('pw_self_reset_') || Object.entries(process.env).some(([key, value]) => /^EVAL_.*_USERNAME$/.test(key) && value === username)) {
    throw new Error('Self-reset requires API_BASE_URL and a separate pw_self_reset_ account, never an evaluator account.');
  }
  await page.setViewportSize({ width: 320, height: 850 });
  let current = original!;
  const candidates = new Set([original!]);
  try {
    for (const lost of [false, true]) {
      const next = `Reset!${randomUUID()}-X9`;
      await page.goto('/login');
      await page.getByLabel('Username', { exact: true }).fill(username!);
      await page.getByLabel('Password', { exact: true }).fill(current);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.getByRole('link', { name: 'Users', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Create user', exact: true })).toBeEnabled();
      const before = JSON.parse((await page.evaluate(() => sessionStorage.getItem('wms.session')))!);
      await page.getByRole('button', { name: `Reset password for ${username}`, exact: true }).click();
      await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
      await expect(page.getByText(/Resetting your password signs you out immediately/)).toBeVisible();
      await page.getByLabel('New password', { exact: true }).fill(next);
      if (lost) await page.route('**/reset-password/', async route => {
        const response = await route.fetch();
        expect(response.status()).toBe(200);
        await route.abort('failed');
      });
      candidates.add(next); // The operation may commit even if later assertions fail.
      await page.getByRole('button', { name: 'Confirm reset', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
      expect(await page.evaluate(() => sessionStorage.getItem('wms.session'))).toBeNull();
      if (lost) await expect(page.getByText(/Password reset could not be confirmed/)).toBeVisible();
      expect((await request.get(`${api}/api/auth/me/`, { headers: { Authorization: `Token ${before.token}` } })).status()).toBe(401);
      expect((await request.post(`${api}/api/auth/login/`, { data: { username, password: current } })).status()).toBe(401);
      const login = await request.post(`${api}/api/auth/login/`, { data: { username, password: next } });
      expect(login.status()).toBe(200);
      await request.post(`${api}/api/auth/logout/`, { headers: { Authorization: `Token ${(await login.json()).data.token}` } });
      current = next;
    }
  } finally {
    // Restore only the disposable test account so this optional test is repeatable.
    await page.unroute('**/reset-password/');
    let restored = false;
    for (const password of Array.from(candidates).reverse()) {
      const result = await request.post(`${api}/api/auth/login/`, { data: { username, password } });
      if (!result.ok()) continue;
      const login = (await result.json()).data;
      const reset = await request.post(`${api}/api/users/${login.user.id}/reset-password/`, {
        headers: { Authorization: `Token ${login.token}` }, data: { expected_version: login.user.version, password: original },
      });
      expect(reset.status()).toBe(200);
      const verification = await request.post(`${api}/api/auth/login/`, { data: { username, password: original } });
      expect(verification.status()).toBe(200);
      await request.post(`${api}/api/auth/logout/`, { headers: { Authorization: `Token ${(await verification.json()).data.token}` } });
      restored = true;
      break;
    }
    expect(restored, 'The disposable self-reset fixture must be restored, even after a failed assertion.').toBe(true);
  }
});
