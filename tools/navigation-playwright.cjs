const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(process.argv[2] || 'http://localhost:5178/');
    assert.equal(new URL(page.url()).pathname, '/index.html');
    await page.getByRole('heading', { name: 'Where shall we go?' }).waitFor();
    for (const id of ['portals', 'village', 'seamless-progression', 'idle', 'proto']) {
      await page.locator(`nav a[data-endpoint="${id}"]`).click();
      assert.equal(await page.locator('.hub-frame').getAttribute('data-endpoint'), id);
      assert.equal(await page.locator('.hub-toggle').getAttribute('aria-expanded'), 'false');
      await page.waitForFunction(() => document.querySelector('.hub-sidebar').getBoundingClientRect().width === 40);
      await page.getByRole('button', { name: 'Expand navigation' }).click();
      assert.equal(await page.locator('.hub-toggle').getAttribute('aria-expanded'), 'true');
    }
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => new URLSearchParams(location.search).get('page') === 'idle');
    assert.equal(await page.locator('.hub-frame').getAttribute('data-endpoint'), 'idle');
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('.hub-frame').getAttribute('data-endpoint'), 'idle');
    await page.getByRole('button', { name: 'Expand navigation' }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.hub-toggle').getAttribute('aria-expanded'), 'false');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.getByRole('button', { name: 'Expand navigation' }).click();
    fs.mkdirSync('artifacts/navigation', { recursive: true });
    await page.waitForFunction(() => document.querySelector('.hub-sidebar').getBoundingClientRect().width === 152);
    await page.screenshot({ path: 'artifacts/navigation/mobile.png' });
    await page.goto('http://localhost:5178/index.html');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForFunction(() => document.querySelector('.hub-sidebar').getBoundingClientRect().width === 168);
    await page.screenshot({ path: 'artifacts/navigation/desktop.png' });
    console.log('PASS: root landing, five endpoints, collapse/expand, keyboard, history, reload and mobile bounds');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
