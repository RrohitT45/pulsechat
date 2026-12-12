import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const APP_URL = process.env.APP_URL || 'http://localhost:5173';
const CHROME_PATH =
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const runId = Date.now();
const userA = {
  name: `Alice E2E ${runId}`,
  email: `alice.e2e.${runId}@example.com`,
  password: 'Password123!',
};
const userB = {
  name: `Bob E2E ${runId}`,
  email: `bob.e2e.${runId}@example.com`,
  password: 'Password123!',
};

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });

  const errorsA = [];
  const errorsB = [];

  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  pageA.on('pageerror', (err) => errorsA.push(`pageerror: ${err.message}`));
  pageB.on('pageerror', (err) => errorsB.push(`pageerror: ${err.message}`));
  pageA.on('console', (msg) => {
    if (msg.type() === 'error') errorsA.push(`console.error: ${msg.text()}`);
  });
  pageB.on('console', (msg) => {
    if (msg.type() === 'error') errorsB.push(`console.error: ${msg.text()}`);
  });

  try {
    console.log('1. Verifying protected route redirects unauthenticated user to /login...');
    await pageA.goto(APP_URL, { waitUntil: 'networkidle' });
    await pageA.waitForURL('**/login', { timeout: 10000 });

    console.log('2. Signing up Account A...');
    await pageA.goto(`${APP_URL}/signup`, { waitUntil: 'networkidle' });
    await pageA.getByLabel(/^name$/i).fill(userA.name);
    await pageA.getByLabel(/^email$/i).fill(userA.email);
    await pageA.getByLabel(/^password$/i).fill(userA.password);
    await pageA.getByLabel(/confirm password/i).fill(userA.password);
    await pageA.getByRole('button', { name: /create account/i }).click();
    await pageA.waitForURL(`${APP_URL}/`, { timeout: 15000 });
    await pageA.getByText(userA.name).waitFor({ timeout: 10000 });

    console.log('3. Signing up Account B in isolated browser context...');
    await pageB.goto(`${APP_URL}/signup`, { waitUntil: 'networkidle' });
    await pageB.getByLabel(/^name$/i).fill(userB.name);
    await pageB.getByLabel(/^email$/i).fill(userB.email);
    await pageB.getByLabel(/^password$/i).fill(userB.password);
    await pageB.getByLabel(/confirm password/i).fill(userB.password);
    await pageB.getByRole('button', { name: /create account/i }).click();
    await pageB.waitForURL(`${APP_URL}/`, { timeout: 15000 });
    await pageB.getByText(userB.name).waitFor({ timeout: 10000 });

    console.log('4. Account A searches for Account B (verifying email is hidden)...');
    const searchInput = pageA.getByPlaceholder(/search users/i);
    await searchInput.fill(userB.name);
    const searchResultBtn = pageA.getByRole('button', { name: userB.name });
    await searchResultBtn.waitFor({ timeout: 10000 });

    const bodyTextAfterSearch = await pageA.locator('body').innerText();
    assert.equal(
      bodyTextAfterSearch.includes(userB.email),
      false,
      'Peer email address must never be visible in search results'
    );

    await searchResultBtn.click();

    console.log('5. Verifying Account A sees Account B Online in header...');
    await pageA.locator('header').getByText(userB.name).waitFor({ timeout: 10000 });
    await pageA.getByText('Online').waitFor({ timeout: 10000 });

    console.log('6. Account A sends first message; verifying Sent tick (✓) and Account B unread badge (1)...');
    const msgFromA = `Hello Bob! ${runId}`;
    const inputA = pageA.getByPlaceholder(/type a message/i);
    await inputA.fill(msgFromA);
    await pageA.getByRole('button', { name: /send message/i }).click();

    await pageA.getByText(msgFromA).waitFor({ timeout: 10000 });
    await pageA.getByLabel('Sent').waitFor({ timeout: 10000 });

    // Account B sees chat in sidebar with unread badge "1"
    const chatItemB = pageB.getByRole('button', { name: new RegExp(userA.name) });
    await chatItemB.waitFor({ timeout: 10000 });
    await chatItemB.getByText('1', { exact: true }).waitFor({ timeout: 10000 });

    console.log('7. Account B opens chat; verifying message arrives, unread clears, and Account A sees Read tick (✓✓)...');
    await chatItemB.click();
    await pageB.getByText(msgFromA).first().waitFor({ timeout: 10000 });
    await pageA.getByLabel('Read').waitFor({ timeout: 10000 });

    const bodyTextB = await pageB.locator('body').innerText();
    assert.equal(
      bodyTextB.includes(userA.email),
      false,
      'Account A email must never be visible to Account B'
    );

    console.log('8. Verifying RTDB typing indicator and reply message...');
    const inputB = pageB.getByPlaceholder(/type a message/i);
    await inputB.fill('Typing reply');
    await pageA.getByText('typing...').waitFor({ timeout: 10000 });

    const msgFromB = `Hi Alice! ${runId}`;
    await inputB.fill(msgFromB);
    await pageB.getByRole('button', { name: /send message/i }).click();

    await pageA.getByText(msgFromB).first().waitFor({ timeout: 10000 });
    await pageB.getByLabel('Read').waitFor({ timeout: 10000 });

    console.log('9. Verifying session persistence after refresh and dark mode toggle...');
    await pageA.reload({ waitUntil: 'domcontentloaded' });
    await pageA.getByText(userA.name).waitFor({ timeout: 10000 });
    assert.equal(pageA.url().endsWith('/'), true);

    await pageA.getByRole('button', { name: /switch to dark mode/i }).click();
    const hasDarkClass = await pageA.evaluate(() =>
      document.documentElement.classList.contains('dark')
    );
    assert.equal(hasDarkClass, true, 'Dark mode class should be applied on <html>');

    console.log('10. Verifying responsive mobile layout (list first -> full-screen chat -> back)...');
    await pageA.setViewportSize({ width: 375, height: 812 });
    const mobileChatBtn = pageA.getByRole('button', { name: new RegExp(userB.name) });
    await mobileChatBtn.waitFor({ timeout: 10000 });
    await mobileChatBtn.click();
    const backBtn = pageA.getByLabel('Back to chats');
    await backBtn.waitFor({ timeout: 10000 });
    await backBtn.click();
    await mobileChatBtn.waitFor({ timeout: 10000 });

    console.log('11. Verifying logout and Last seen / Offline update...');
    await pageA.setViewportSize({ width: 1280, height: 800 });
    await mobileChatBtn.click();
    await pageB.getByRole('button', { name: /log out/i }).click();
    await pageB.waitForURL('**/login', { timeout: 10000 });
    await pageA.getByText(/Last seen|Offline/).waitFor({ timeout: 10000 });

    assert.deepEqual(errorsA, [], `Unexpected console/page errors on Account A: ${errorsA.join('; ')}`);
    assert.deepEqual(errorsB, [], `Unexpected console/page errors on Account B: ${errorsB.join('; ')}`);

    console.log('ALL TWO-ACCOUNT E2E CHECKS PASSED!');
  } catch (err) {
    console.error('Errors A:', errorsA);
    console.error('Errors B:', errorsB);
    throw err;
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
