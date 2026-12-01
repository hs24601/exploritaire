// Layout and play check for idle.html (desktop sizes; Eric 2026-11-27: skip Z Fold for now).
// Usage: node tools/idle-layout-playwright.cjs [baseUrl] [outDir]
// Screens: a fresh day deal, a mid-game day with an idea on the table, a slime fight and a
// full hand, and a night deal with Cir and a Lantern Post. Also drags a tableau card and the
// stock onto a foundation with the mouse. Runs the shared layout check (forbidScroll) on each.
// Set PW_CHROMIUM to a Chrome/Edge executable if Playwright's own browser isn't installed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { findLayoutDefects } = require('./lib/layout-check.cjs');

const base = process.argv[2] || 'http://localhost:5178';
const out = process.argv[3] || 'artifacts/idle';
fs.mkdirSync(out, { recursive: true });
const SIZES = [{ name: '1912', width: 1912, height: 914 }, { name: '1280', width: 1280, height: 720 }];
// The log is a fading ticker (masked on purpose), so it is left out of the clip check.
const PARTS = ['.il-hud', '.il-brand', '.il-day', '.il-stores', '.vg-store', '.il-table', '.il-side', '.il-map-wrap', '.il-map', '.il-panel-head',
  '.il-charter li', '.il-fbadge', '.il-scene-title', '.il-tableau', '.il-playrow', '.il-fcol', '.il-fhead', '.il-fname', '.il-shift', '.il-needs', '.il-hp',
  '.il-hand', '.il-hand-card', '.il-hand-name', '.il-cost-line'].join(', ');

const SCENES = {
  fresh: () => {},
  midday: (w) => {
    const { state: s, set, rules: R } = w.__idle;
    let n = R.playHand(s, s.hand.find(h => h.kind === 'idea').id, { kind: 'idea-slot' });
    n = { ...n, minutes: 300, res: { wood: 24, food: 17, stone: 5 }, buildings: [{ building: 'campfire', tile: 32 }],
      idea: { ...n.idea, got: { wood: 2 } }, foundations: n.foundations.map((f, i) => ({ ...f, shift: 2 + i })) };
    set(n);
  },
  combat: (w) => {
    const { state: s, set, rules: R } = w.__idle;
    const hand = [{ id: 901, kind: 'number', rank: 12, el: 'stone' }, { id: 902, kind: 'peek' }, { id: 903, kind: 'sundial' },
      { id: 904, kind: 'idea', building: 'lantern' }, { id: 905, kind: 'wild' }];
    set({ ...s, minutes: 500, hand, combat: { hp: 4, max: 6 }, idea: { building: 'woodshed', top: null, got: { wood: 1 } },
      construction: { building: 'leanto', tile: 31, left: 100, paid: true }, freeDraws: 1 });
  },
  night: (w) => {
    const { state: s, set, rules: R } = w.__idle;
    let n = { ...s, kin: ['mochi', 'banks', 'cir'], buildings: [{ building: 'leanto', tile: 31 }, { building: 'lantern', tile: 22 }, { building: 'woodshed', tile: 10 }],
      minutes: R.DAY_MINUTES - 5 };
    n = R.drawTo(n, { kind: 'foundation', index: 0 });
    set(n);
  },
};

(async () => {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const defects = [];
  for (const size of SIZES) {
    for (const [scene, setup] of Object.entries(SCENES)) {
      const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
      page.on('pageerror', e => defects.push(`${size.name}/${scene}: page error ${e.message}`));
      await page.goto(`${base}/idle.html?seed=42`, { waitUntil: 'networkidle' });
      await page.evaluate(`(${setup.toString()})(window)`);
      await page.waitForTimeout(1300); // let the payout pop fade
      const found = await findLayoutDefects(page, '.il-app', { parts: PARTS, forbidScroll: true });
      for (const d of found) defects.push(`${size.name}/${scene}: ${d}`);
      await page.screenshot({ path: path.join(out, `${scene}-${size.name}.png`) });
      await page.close();
    }
  }
  // Drag play: a playable tableau card onto its foundation, then the stock onto Banks.
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${base}/idle.html?seed=42`, { waitUntil: 'networkidle' });
  const drag = async (from, to) => {
    const a = await from.boundingBox(), b = await to.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(100);
  };
  const legal = await page.evaluate(() => {
    const { state: s, rules: R } = window.__idle;
    for (let i = 0; i < s.piles.length; i++) for (let f = 0; f < s.foundations.length; f++) if (R.canPlayPile(s, i, { kind: 'foundation', index: f })) return { i, f };
    return null;
  });
  if (legal) {
    const before = await page.evaluate(() => window.__idle.state.receipts);
    await drag(page.locator('.il-pile').nth(legal.i).locator('.vg-pile-top'), page.locator('.il-foundation').nth(legal.f));
    const after = await page.evaluate(() => window.__idle.state.receipts);
    if (after !== before + 1) defects.push('drag: a legal tableau card did not land on its foundation');
  } else defects.push('drag: seed 42 has no legal opening play to test');
  const draws = await page.evaluate(() => window.__idle.state.draws);
  await drag(page.locator('.il-stock'), page.locator('.il-foundation').nth(1));
  if (await page.evaluate(() => window.__idle.state.draws) !== draws + 1) defects.push('drag: the stock did not turn onto Banks');
  // Ctrl auto-solve: a tap plays exactly one receipt, a hold keeps playing; flights clean up.
  const planned = () => page.evaluate(() => window.__idle.rules.planReceipts(window.__idle.state).length);
  const receipts = () => page.evaluate(() => window.__idle.state.receipts);
  if (await planned() > 0) {
    const r0 = await receipts();
    await page.keyboard.down('Control'); await page.waitForTimeout(60); await page.keyboard.up('Control');
    await page.waitForTimeout(500);
    if (await receipts() !== r0 + 1) defects.push(`ctrl: a tap played ${(await receipts()) - r0} receipts, not 1`);
  } else defects.push('ctrl: no planned receipt to test the tap');
  if (await planned() > 1) {
    const r0 = await receipts();
    await page.keyboard.down('Control'); await page.waitForTimeout(1400); await page.keyboard.up('Control');
    await page.waitForTimeout(300);
    if (await receipts() < r0 + 2) defects.push('ctrl: holding Ctrl did not keep playing');
  }
  await page.waitForTimeout(400);
  if (await page.locator('.il-flight').count()) defects.push('flight: a receipt flight clone was left behind');
  await page.screenshot({ path: path.join(out, 'after-ctrl-1280.png') });
  await browser.close();
  console.log(defects.length ? defects.join('\n') : 'idle layout: no defects');
  process.exit(defects.length ? 1 : 0);
})();
