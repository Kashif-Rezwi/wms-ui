import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
const api = (process.env.API_BASE_URL || '').replace(/\/$/, '');
function credentials() {
  const username = process.env.EVAL_ADMIN_USERNAME, password = process.env.EVAL_ADMIN_PASSWORD;
  if (!api || !username || !password) throw new Error('Supply API_BASE_URL and EVAL_* credentials.');
  return {username,password};
}
async function adminLogin(page: Page) {
  await page.goto('/users');
  await page.getByLabel('Username', {exact:true}).fill(credentials().username);
  await page.getByLabel('Password', {exact:true}).fill(credentials().password);
  await page.getByRole('button', {name:'Sign in',exact:true}).click();
  await expect(page.getByRole('button', {name:'Create user',exact:true})).toBeEnabled();
}
const password = () => `Disposable!${randomUUID()}-Z9`;

test('disposable account lifecycle changes current permissions and revokes access without seed resets', async ({page,request,browser}) => {
  const errors:string[]=[]; page.on('pageerror', error=>errors.push(error.message));
  await adminLogin(page);
  const username=`pw_user_${Date.now()}`; const initial=password(); const replacement=password()+'-reset';
  const token=JSON.parse((await page.evaluate(()=>sessionStorage.getItem('wms.session')))!).token;
  const headers={Authorization:`Token ${token}`};
  await page.getByRole('button', {name:'Create user',exact:true}).click();
  await page.getByLabel('Username',{exact:true}).fill(username);
  await page.getByLabel('New password',{exact:true}).fill(initial);
  await page.getByLabel('Role',{exact:true}).selectOption('technician');
  await page.getByRole('button',{name:'Confirm create',exact:true}).click();
  await expect(page.getByRole('heading',{name:username,exact:true})).toBeVisible();
  const target=(await (await request.get(`${api}/api/users/`,{headers})).json()).data.users.find((u:{username:string})=>u.username===username);
  const signIn=async (value:string)=>(await request.post(`${api}/api/auth/login/`,{data:{username,password:value}}));
  const context=await browser.newContext(); const targetPage=await context.newPage();
  const targetLogin=async(value:string)=>{
    await targetPage.goto('/login');
    await targetPage.getByLabel('Username',{exact:true}).fill(username);
    await targetPage.getByLabel('Password',{exact:true}).fill(value);
    await targetPage.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(targetPage.getByRole('navigation',{name:'Workspace'})).toBeVisible();
    return JSON.parse((await targetPage.evaluate(()=>sessionStorage.getItem('wms.session')))!).token;
  };
  const userToken=await targetLogin(initial);
  const userHeaders={Authorization:`Token ${userToken}`};
  try {
    expect((await request.get(`${api}/api/dashboard/`,{headers:userHeaders})).status()).toBe(403);
    await page.getByRole('button',{name:`Change role for ${username}`,exact:true}).click();
    await page.getByLabel('Role',{exact:true}).selectOption('auditor');
    await page.getByRole('button',{name:'Confirm role',exact:true}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await request.get(`${api}/api/dashboard/`,{headers:userHeaders})).status()).toBe(200);
    await expect(targetPage.getByRole('link',{name:'Dashboard',exact:true})).toBeVisible({timeout:5000});
    await page.getByRole('button',{name:`Disable access for ${username}`,exact:true}).click();
    await expect(page.getByRole('button',{name:'Cancel',exact:true})).toBeFocused();
    await page.getByRole('button',{name:'Confirm disable',exact:true}).click();
    await expect(page.getByRole('button',{name:`Enable access for ${username}`,exact:true})).toBeVisible();
    expect((await request.get(`${api}/api/auth/me/`,{headers:userHeaders})).status()).toBe(401);
    expect((await signIn(initial)).status()).toBe(401);
    await expect(targetPage.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible({timeout:5000});
    expect(await targetPage.evaluate(()=>sessionStorage.getItem('wms.session'))).toBeNull();
    await page.getByRole('button',{name:`Enable access for ${username}`,exact:true}).click();
    await page.getByRole('button',{name:'Confirm enable',exact:true}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const next=await targetLogin(initial);
    await page.getByRole('button',{name:`Reset password for ${username}`,exact:true}).click();
    await page.getByLabel('New password',{exact:true}).fill(replacement);
    await page.getByRole('button',{name:'Confirm reset',exact:true}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect((await request.get(`${api}/api/auth/me/`,{headers:{Authorization:`Token ${next}`}})).status()).toBe(401);
    expect((await signIn(initial)).status()).toBe(401);
    await expect(targetPage.getByRole('heading',{name:'Sign in',exact:true})).toBeVisible({timeout:5000});
    expect((await signIn(replacement)).status()).toBe(200);
    for(const width of [320,768,1024,1440]){
      await page.setViewportSize({width,height:900});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    const current=(await (await request.get(`${api}/api/users/`,{headers})).json()).data.users.find((u:{id:number})=>u.id===target.id);
    if(current.is_active) expect((await request.patch(`${api}/api/users/${target.id}/`,{headers,data:{expected_version:current.version,is_active:false}})).status()).toBe(200);
  }
});

test('admin dialog keyboard containment, Escape focus restoration and self-protection',async({page})=>{
  await page.setViewportSize({width:320,height:850});await adminLogin(page);
  await expect(page.getByRole('button',{name:`Disable access for ${credentials().username}`,exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Create user',exact:true}).click();
  await expect(page.getByLabel('Username',{exact:true})).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('button',{name:'Confirm create',exact:true})).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.getByLabel('Username',{exact:true})).toBeFocused();
  await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Create user',exact:true})).toBeFocused();
  await page.getByRole('button',{name:`Reset password for ${credentials().username}`,exact:true}).click();
  await expect(page.getByText(/Resetting your password signs you out immediately/)).toBeVisible();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
});

test('stale account edits require review and an uncertain create is refreshed without replay',async({page,request})=>{
  await adminLogin(page);
  const token=JSON.parse((await page.evaluate(()=>sessionStorage.getItem('wms.session')))!).token;
  const headers={Authorization:`Token ${token}`}; const username=`pw_conflict_${Date.now()}`;
  const created=await request.post(`${api}/api/users/`,{headers,data:{username,password:password(),role:'auditor'}});
  expect(created.status()).toBe(201); const original=(await created.json()).data;
  await page.getByRole('button',{name:'Refresh users',exact:true}).click();
  await page.getByRole('button',{name:`Change role for ${username}`,exact:true}).click();
  expect((await request.patch(`${api}/api/users/${original.id}/`,{headers,data:{expected_version:0,role:'technician'}})).status()).toBe(200);
  await page.getByLabel('Role',{exact:true}).selectOption('auditor');
  await page.getByRole('button',{name:'Confirm role',exact:true}).click();
  await expect(page.getByRole('dialog').getByText(/account changed|account was changed/i)).toBeVisible();
  await expect(page.getByRole('button',{name:'Confirm role',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  const nextName=`pw_lost_${Date.now()}`; let writes=0;
  await page.route('**/api/users/',async route=>{
    if(route.request().method()!=='POST'){await route.continue();return;}
    writes++;const response=await route.fetch();expect(response.status()).toBe(201);await route.abort('failed');
  });
  await page.getByRole('button',{name:'Create user',exact:true}).click();
  await page.getByLabel('Username',{exact:true}).fill(nextName);
  await page.getByLabel('New password',{exact:true}).fill(password());
  await page.getByRole('button',{name:'Confirm create',exact:true}).click();
  await expect(page.getByRole('dialog').getByText(/outcome is unconfirmed/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Confirm create',exact:true})).toBeDisabled();
  expect(writes).toBe(1);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.getByRole('heading',{name:nextName,exact:true})).toBeVisible();
  const users=(await (await request.get(`${api}/api/users/`,{headers})).json()).data.users;
  for(const user of users.filter((u:{username:string})=>[username,nextName].includes(u.username)))
    expect((await request.patch(`${api}/api/users/${user.id}/`,{headers,data:{expected_version:user.version,is_active:false}})).status()).toBe(200);
});
