// Layout and play check for idle.html (desktop sizes; Eric 2026-11-27: skip Z Fold for now).
// Usage: node tools/idle-layout-playwright.cjs [baseUrl] [outDir]
// Screens: a fresh day deal, a mid-game day with an idea at its site, a slime fight and a
// full hand, a night deal with Cir and a Lantern Post, and a finished table waiting to move on. Also drags a tableau card and the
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
const PARTS = ['.il-hud', '.il-day', '.il-agenda', '.il-stores', '.vg-store', '.il-village', '.il-map-wrap', '.il-map', '.il-under', '.il-panel-head',
  '.il-charter li', '.il-table', '.il-table-head', '.il-site-title', '.il-felt', '.il-fbadge', '.il-scene-title', '.il-tableau', '.il-playrow', '.il-fcol',
  '.il-fhead', '.il-fname', '.il-shift', '.il-hp', '.il-idea-count', '.il-hand', '.il-hand-card', '.il-hand-name'].join(', ');

const SCENES = {
  fresh: () => {},
  midday: (w) => {
    const { state: s, set, rules: R } = w.__idle;
    const site = s.table.site;
    const building = R.IDEA_ORDER.find(b => R.BUILDINGS[b].site === site) || 'leanto';
    const skills = Object.fromEntries(s.table.foundations.map(f => [f.kin, { [site]: R.TRAIT_LEVELS[1] }]));
    set({ ...s, res: { wood: 24, food: 17, stone: 5 }, buildings: [{ building: 'campfire', tile: 32 }], skills,
      construction: { building: 'woodshed', tile: 10, work: 1, paid: true },
      hand: s.hand.filter(h => h.kind !== 'idea'), idea: { building, top: null, got: 2 },
      table: { ...s.table, used: 4, foundations: s.table.foundations.map((f, i) => ({ ...f, shift: 2 + i })) } });
  },
  combat: (w) => {
    const { state: s, set } = w.__idle;
    const hand = [{ id: 901, kind: 'number', rank: 12 }, { id: 902, kind: 'peek' }, { id: 903, kind: 'stock' },
      { id: 904, kind: 'idea', building: 'lantern' }, { id: 905, kind: 'wild' }];
    set({ ...s, hand, combat: { hp: 4, max: 6 }, construction: { building: 'leanto', tile: 31, work: 0, paid: false },
      pulse: { id: 77, kin: s.table.foundations[0].kin, site: s.table.site, text: '−2', strike: true } });
  },
  night: (w) => {
    const { state: s, set, rules: R } = w.__idle;
    let n = { ...s, kin: ['mochi', 'banks', 'cir'], buildings: [{ building: 'leanto', tile: 31 }, { building: 'lantern', tile: 22 }, { building: 'woodshed', tile: 10 }] };
    for (let i = 0; i < 8 && n.phase === 'day'; i++) n = R.endShift(n);
    set(n);
  },
  wrapup: (w) => {
    const { state: s, set } = w.__idle;
    set({ ...s, table: { ...s.table, stock: [], piles: s.table.piles.map(() => []), used: s.table.budget } });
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
    for (let i = 0; i < s.table.piles.length; i++) for (let f = 0; f < s.table.foundations.length; f++) if (R.canPlayPile(s, i, { kind: 'foundation', index: f })) return { i, f };
    return null;
  });
  if (legal) {
    const before = await page.evaluate(() => window.__idle.state.receipts);
    await drag(page.locator('.il-pile').nth(legal.i).locator('.vg-pile-top'), page.locator('.il-foundation').nth(legal.f));
    const after = await page.evaluate(() => window.__idle.state.receipts);
    if (after !== before + 1) defects.push('drag: a legal tableau card did not land on its foundation');
  } else defects.push('drag: seed 42 has no legal opening play to test');
  const draws = await page.evaluate(() => window.__idle.state.draws);
  await drag(page.locator('.il-stock'), page.locator('.il-foundation').last());
  if (await page.evaluate(() => window.__idle.state.draws) !== draws + 1) defects.push('drag: the stock did not turn onto a foundation');
  // Out of stock and moves: the table moves itself on to the next site.
  const site0 = await page.evaluate(() => { const { state: s, set } = window.__idle; set({ ...s, table: { ...s.table, stock: [], piles: s.table.piles.map(() => []) } }); return s.shiftIndex; });
  await page.waitForTimeout(3600);
  if (await page.evaluate(() => window.__idle.state.shiftIndex) === site0 && await page.evaluate(() => window.__idle.state.phase) === 'day' && await page.evaluate(() => window.__idle.state.day) === 1)
    defects.push('wrap-up: the table did not move on by itself');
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
