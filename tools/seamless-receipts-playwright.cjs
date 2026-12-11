const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:5178/seamless-progression.html?seed=42');
    await page.getByRole('button', { name: 'Auto-solve', exact: true }).waitFor();
    const settle = () => page.locator('.sp-app:not(.is-receipting)').waitFor();
    const start = async () => {
      await page.keyboard.press('ControlLeft');
      await page.locator('.receipt-flight').waitFor();
      await page.locator('.receipt-flight').evaluate(el => el.getAnimations()[0].pause());
    };
    await start();
    assert.equal(await page.locator('.receipt-flight').textContent(), '6');
    assert.equal(await page.locator('.vg-ghost').count(), 0);
    assert.equal(await page.locator('.sp-card').count(), 34);
    assert.equal(await page.locator('.sp-foundation-face strong').textContent(), '7');
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '1 receipt');
    await page.locator('.receipt-flight').evaluate(el => { el.getAnimations()[0].currentTime = 90; });
    fs.mkdirSync('artifacts/seamless-progression', { recursive: true });
    await page.screenshot({ path: 'artifacts/seamless-progression/receipt-flight.png' });
    await page.locator('.receipt-flight').evaluate(el => el.getAnimations()[0].play());
    await page.waitForFunction(() => document.querySelector('.sp-foundation-face').getAnimations().length > 0);
    assert.equal(await page.locator('.sp-foundation-face strong').textContent(), '6');
    await settle();
    // A dragged card hands off to exactly one flight at the drop position.
    const source = await page.locator('.sp-card.is-legal').boundingBox();
    const target = await page.locator('.sp-foundation-face').boundingBox();
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.locator('.receipt-flight').waitFor();
    await page.locator('.receipt-flight').evaluate(el => el.getAnimations()[0].pause());
    assert.equal(await page.locator('.vg-ghost').count(), 0);
    assert.equal(await page.locator('.receipt-flight').count(), 1);
    await page.getByRole('button', { name: 'Restart turn', exact: true }).click();
    assert.equal(await page.locator('.receipt-flight').count(), 0);
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '0 receipts');
    // Reduced motion preserves an arrival cue without spatial travel.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.press('ControlLeft');
    await page.waitForFunction(() => document.querySelector('.sp-foundation-face').getAnimations().length > 0);
    assert.equal(await page.locator('.receipt-flight').count(), 0);
    const keys = await page.locator('.sp-foundation-face').evaluate(el => el.getAnimations()[0].effect.getKeyframes());
    assert.equal(keys.some(key => key.transform && key.transform !== 'none'), false);
    await settle();
    assert.equal(await page.locator('.sp-foundation-face strong').textContent(), '6');
    // A resize cancels only presentation; the receipt stays committed.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await start();
    await page.setViewportSize({ width: 390, height: 844 });
    await settle();
    assert.equal(await page.locator('.receipt-flight').count(), 0);
    assert.equal(await page.locator('.sp-foundation-face strong').textContent(), '5');
    assert.equal(await page.locator('.sp-turn > strong').textContent(), '2 receipts');
    // Keep the final receiving foundation until its receipt has arrived.
    await page.keyboard.down('ControlLeft');
    await page.locator('.sp-clue').waitFor();
    await page.keyboard.up('ControlLeft');
    await page.getByRole('button', { name: 'End Hero’s turn' }).click();
    for (let i = 0; i < 11; i++) { await page.keyboard.press('ControlLeft'); await page.waitForFunction(count => document.querySelector('.sp-turn > strong').textContent === `${count} / 12`, i + 1); await settle(); }
    await start();
    assert.equal(await page.getByRole('region', { name: 'Berry Patch discovered' }).count(), 0);
    assert.equal(await page.locator('[data-drop="seamless-foundation"]').count(), 1);
    assert.equal(await page.locator('.receipt-flight').textContent(), 'K');
    await page.locator('.receipt-flight').evaluate(el => el.getAnimations()[0].play());
    await page.getByRole('region', { name: 'Berry Patch discovered' }).waitFor();
    assert.equal(await page.locator('.receipt-flight').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: visible flight, rank at arrival, receipt pulse, single drag handoff, restart/resize cleanup, exactly-once progress, reduced motion and final reward timing');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
