const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const pause = page => page.waitForTimeout(450);
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('http://localhost:5178/seamless-progression.html?seed=42');
    await page.getByRole('button', { name: 'Auto-solve', exact: true }).waitFor();
    await page.keyboard.press('ControlLeft');
    await page.waitForFunction(() => document.querySelector('.sp-turn > strong').textContent === '1 receipt');
    await pause(page);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '1 receipt');
    // Ctrl chords are never interpreted as a receipt.
    await page.keyboard.down('ControlLeft');
    await page.keyboard.press('a');
    await page.keyboard.up('ControlLeft');
    await pause(page);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '1 receipt');
    // Both Ctrl keys own a hold; releasing one must leave the other active.
    await page.keyboard.down('ControlLeft');
    await page.keyboard.down('ControlRight');
    await page.keyboard.up('ControlLeft');
    await page.locator('.sp-clue').waitFor();
    await page.keyboard.up('ControlRight');
    assert.equal(await page.getByRole('heading', { name: 'Forest Verge' }).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Auto-solve', exact: true }).isDisabled(), true);
    await page.getByRole('button', { name: 'End Hero’s turn' }).tap();
    await page.getByRole('button', { name: 'Auto-solve', exact: true }).tap();
    await page.waitForFunction(() => document.querySelector('.sp-turn > strong').textContent === '1 / 12');
    await pause(page);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '1 / 12');
    // Text editing and focus loss interrupt automation.
    await page.evaluate(() => { const input = document.createElement('input'); input.id = 'solver-edit-test'; document.body.append(input); input.focus(); });
    await page.keyboard.press('ControlLeft');
    await pause(page);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '1 / 12');
    await page.evaluate(() => document.querySelector('#solver-edit-test').remove());
    await page.keyboard.down('ControlLeft');
    await page.waitForFunction(() => document.querySelector('.sp-turn > strong').textContent !== '1 / 12');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const stopped = await page.locator('.sp-turn > strong').textContent();
    await pause(page);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), stopped);
    await page.keyboard.up('ControlLeft');
    // Holding the on-screen control completes receipts, but leaves the reward manual.
    const button = await page.getByRole('button', { name: 'Auto-solve', exact: true }).boundingBox();
    await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
    await page.mouse.down();
    await page.getByRole('region', { name: 'Berry Patch discovered' }).waitFor();
    await page.mouse.up();
    await pause(page);
    assert.equal(await page.getByRole('button', { name: 'Begin next round' }).count(), 1);
    assert.equal(await page.locator('.sp-round').textContent(), 'Round 1');
    await page.getByRole('button', { name: 'Begin next round' }).tap();
    if (await page.getByRole('button', { name: 'Greet dawn', exact: true }).count()) await page.getByRole('button', { name: 'Greet dawn', exact: true }).click();
    if (await page.getByRole('button', { name: 'Lay in provisions', exact: false }).count()) await page.getByRole('button', { name: 'Lay in provisions', exact: false }).click();
    if (await page.getByRole('button', { name: 'Berry Lane', exact: false }).count()) await page.getByRole('button', { name: 'Berry Lane', exact: false }).click();
    assert.equal(await page.getByRole('button', { name: 'Auto-solve', exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole('button', { name: 'Choose Berry Patch', exact: true }).count(), 1);
    await page.getByRole('button', { name: 'Choose Berry Patch', exact: true }).tap();
    const before = await page.locator('.sp-resource').textContent();
    await page.keyboard.press('ControlRight');
    await page.waitForFunction(value => document.querySelector('.sp-resource').textContent !== value, before);
    assert.deepEqual(errors, []);
    console.log('PASS: Ctrl tap/hold, mixed Ctrl ownership, shortcut/text guards, touch Auto, blur cancellation, normal berry rewards and manual turn/reward gates');
    await page.screenshot({ path: 'artifacts/seamless-progression/autosolver-mobile.png' });
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
