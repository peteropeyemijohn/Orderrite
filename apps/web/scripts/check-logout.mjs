// Dev-only browser check of web logout (not part of `pnpm test` or CI).
// Needs Playwright, which is not a project dependency.
// How to run: in an empty folder outside the repo, run
//   pnpm add playwright@1.56.1 && pnpm exec playwright install chromium
// then copy this file there and run
//   node check-logout.mjs https://orderrite-apps.vercel.app   (or http://localhost:3000)
// Wait 1 minute between runs (a new sign-in code can only be requested once a minute).

// Logout check: run with a base URL, e.g. node logout-check.mjs https://orderrite-apps.vercel.app
// Uses the demo admin and demo vendor only. Prints PASS/FAIL per check.
import { chromium } from 'playwright';
const base = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage();
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const visibleH1 = () => p.locator('h1:visible').first().innerText();

async function signIn(role) {
  await p.goto(`${base}/login`, { timeout: 120000 });
  await p.getByRole('button', { name: new RegExp(`${role} ·`) }).click({ timeout: 120000 });
  await p.getByLabel('6-digit code').fill('123456', { timeout: 60000 });
  await p.getByRole('button', { name: 'Continue' }).click();
  await p.waitForURL('**/dashboard', { timeout: 120000 });
  await p.getByRole('button', { name: 'Log out' }).waitFor({ timeout: 60000 });
}
async function logOutAndCheck(label) {
  await p.getByRole('button', { name: 'Log out' }).click();
  await p.waitForURL('**/login', { timeout: 60000 });
  await p.getByRole('heading', { name: /Your phone number|Enter the code/ }).first().waitFor({ timeout: 60000 });
  await p.waitForTimeout(1000);
  const h1 = await visibleH1();
  check(`${label}: logout shows the phone-number step`, h1 === 'Your phone number', `heading "${h1}"`);
  const phoneBox = await p.getByLabel('Phone number').inputValue().catch(() => '(missing)');
  check(`${label}: phone box is empty`, phoneBox === '', `"${phoneBox}"`);
  const body = await p.locator('body').innerText();
  check(`${label}: no old code, "Checking…" or countdown`, !/Checking…|Send a new code in|Enter the code/.test(body));
  const cookies = (await p.context().cookies()).filter((c) => c.name.startsWith('orderrite_')).map((c) => c.name);
  check(`${label}: session cookies gone`, cookies.length === 0, cookies.join(',') || 'none');
}

// 1. Admin: sign in, log out, Back.
await signIn('Admin');
await logOutAndCheck('admin');
await p.goBack();
await p.waitForTimeout(3000);
check('admin: Back after logout stays on /login', new URL(p.url()).pathname === '/login', new URL(p.url()).pathname);
check('admin: Back shows no dashboard', !(await p.getByText('Signed in as').isVisible().catch(() => false)));

// 2. Vendor: sign in again works; a GET /logout (pasted address) does NOT log out; then a real logout.
await signIn('Vendor');
check('vendor: signing in again after a logout works', new URL(p.url()).pathname === '/dashboard');
const getResponse = await p.goto(`${base}/logout`);
check('GET /logout lands on /login', new URL(p.url()).pathname === '/login', `status ${getResponse?.status()}`);
const stillCookies = (await p.context().cookies()).filter((c) => c.name.startsWith('orderrite_')).length;
check('GET /logout keeps the session (cookies still there)', stillCookies === 2, `${stillCookies} cookies`);
await p.goto(`${base}/dashboard`);
await p.waitForTimeout(2000);
check('GET /logout: dashboard still opens', new URL(p.url()).pathname === '/dashboard' && (await p.getByRole('button', { name: 'Log out' }).isVisible()));
await logOutAndCheck('vendor');

// 3. A post from another website is refused.
const cross = await p.request.post(`${base}/logout`, { headers: { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' }, maxRedirects: 0 });
check('POST /logout from another site is refused', cross.status() === 403, `status ${cross.status()}`);

await b.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
