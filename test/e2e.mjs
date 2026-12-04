// Loads the extension in Chromium against a stand-in for Gmail's split view.
// Run: node test/e2e.mjs   (needs playwright-core; see README)
import { createRequire } from 'node:module';
import { readFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url);
const { chromium } = require('playwright-core');

const root = path.resolve(import.meta.dirname, '..');
const mock = await readFile(path.join(root, 'test/mock.html'), 'utf8');
const context = await chromium.launchPersistentContext(await mkdtemp(path.join(tmpdir(), 'mail-focus-')), {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1200, height: 700 },
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
});
await context.route('https://mail.google.com/**', (route) =>
  route.fulfill({ contentType: 'text/html', body: mock }));
const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
const setHidden = (v) => worker.evaluate((v) => chrome.storage.local.set({ listHidden: v }), v);
const settle = (page) => page.waitForTimeout(250);

for (const layout of ['flex', 'float', 'abs']) {
  await setHidden(false);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto(`https://mail.google.com/mail/u/0/?layout=${layout}`);
  const width = (id) => page.evaluate((id) => document.getElementById(id).getBoundingClientRect().width, id);
  const left = (id) => page.evaluate((id) => document.getElementById(id).getBoundingClientRect().left, id);
  const handle = page.locator('#mail-focus-handle');

  await settle(page);
  assert.equal(await handle.isVisible(), false, `${layout}: no handle without an open email`);

  await page.evaluate(() => openMail());
  await settle(page);
  assert.equal(await handle.isVisible(), true, `${layout}: handle shows with an open email`);
  assert.equal(await width('listpane'), 400, `${layout}: list still there`);

  await handle.click();
  await settle(page);
  assert.equal(await width('listpane'), 0, `${layout}: list hidden`);
  assert.equal(await width('drag'), 0, `${layout}: drag bar hidden`);
  assert.equal(await width('readerpane'), 1140, `${layout}: reader fills the room`);
  assert.equal(await left('readerpane'), 60, `${layout}: reader starts where the list did`);
  assert.equal(await handle.isVisible(), true, `${layout}: handle stays to bring the list back`);

  await page.setViewportSize({ width: 1000, height: 700 });
  await settle(page);
  assert.equal(await width('readerpane'), 940, `${layout}: reader follows the window`);

  await page.evaluate(() => closeMail());
  await settle(page);
  assert.equal(await width('listpane'), 400, `${layout}: list back when the email closes`);
  assert.equal(await width('readerpane'), 500, `${layout}: reader back to its own width`);

  await page.evaluate(() => openMail());
  await settle(page);
  assert.equal(await width('listpane'), 0, `${layout}: hides again for the next email`);

  // The toolbar button does the same, and comes back if Gmail redraws the toolbar.
  const button = page.locator('#mail-focus-button');
  await button.click();
  await settle(page);
  assert.equal(await width('listpane'), 400, `${layout}: toolbar button shows the list`);
  await page.evaluate(() => { tbrow.innerHTML = '<div><div role="button">A</div></div>'; });
  await settle(page);
  await button.click();
  await settle(page);
  assert.equal(await width('listpane'), 0, `${layout}: toolbar button hides the list`);
  assert.equal(await button.getAttribute('aria-pressed'), 'true', `${layout}: button shows it's on`);

  await setHidden(false); // what the toolbar icon and the shortcut do
  await settle(page);
  assert.equal(await width('listpane'), 400, `${layout}: list back`);
  assert.equal(await width('readerpane'), 500, `${layout}: reader back`);

  // No runaway loop: the page goes quiet.
  const frames = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    new MutationObserver((r) => { n += r.length; }).observe(document, { subtree: true, attributes: true, childList: true });
    setTimeout(() => done(n), 400);
  }));
  assert.equal(frames, 0, `${layout}: page is quiet when nothing happens`);
  assert.deepEqual(errors, [], `${layout}: no page errors`);
  await page.close();
  console.log(`ok ${layout}`);
}
await context.close();
