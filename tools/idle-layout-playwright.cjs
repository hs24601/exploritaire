// Layout and play check for idle.html (desktop sizes; Eric 2026-11-27: skip Z Fold for now).
// Usage: node tools/idle-layout-playwright.cjs [baseUrl] [outDir]
// Checks the full-screen Stellar opening and legacy shift layouts. Runs the shared
// layout check (forbidScroll) and clears the opening through the normal card controls.
// Set PW_CHROMIUM to a Chrome/Edge executable if Playwright's own browser isn't installed.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { findLayoutDefects } = require('./lib/layout-check.cjs');

const base = process.argv[2] || 'http://localhost:5178';
const out = process.argv[3] || 'artifacts/idle';
fs.mkdirSync(out, { recursive: true });
const SIZES = [{ name: '1912', width: 1912, height: 914 }, { name: '1280', width: 1280, height: 720 }];
// The camera deliberately clips its world and the fan deliberately overlaps both panels.
const PARTS = ['.il-hud', '.il-day', '.il-agenda', '.il-stores', '.vg-store', '.il-village',
  '.il-table', '.il-table-head', '.il-site-title', '.il-felt', '.il-fbadge', '.il-scene-title', '.il-tableau', '.il-playrow', '.il-fcol',
  '.il-fhead', '.il-fname', '.il-shift', '.il-hp', '.il-idea-count'].join(', ');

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
    set({ ...s, hand, combat: { hp: 4, max: 6 }, construction: { building: 'leanto', tile: 31, work: 0, paid: false } });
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
      if (scene !== 'fresh') {
        await page.evaluate(() => window.__idle.set(window.__idle.rules.newGame(42)));
        await page.waitForFunction(() => !!window.__idle.state.table);
      }
      await page.evaluate(`(${setup.toString()})(window)`);
      await page.waitForTimeout(1300); // let the payout pop fade
      const found = await findLayoutDefects(page, scene === 'fresh' ? '.il-opening-screen' : '.il-app', { parts: PARTS, forbidScroll: true });
      for (const d of found) defects.push(`${size.name}/${scene}: ${d}`);
      const cardOutside = await page.locator('.il-hand-position').evaluateAll(cards => cards.some(card => {
        const rect = card.getBoundingClientRect();
        return rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight;
      }));
      if (cardOutside) defects.push(`${size.name}/${scene}: a hand card escapes the viewport`);
      await page.screenshot({ path: path.join(out, `${scene}-${size.name}.png`) });
      await page.close();
    }
  }
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await page.goto(`${base}/idle.html?seed=42&iso=0`, { waitUntil: 'networkidle' });
  const tap = page.getByRole('button', { name: 'Tap the starfield to deal' });
  await tap.waitFor();
  const box = await tap.boundingBox();
  const viewport = page.viewportSize();
  if (!box || box.x !== 0 || box.y !== 0 || box.width !== viewport.width || box.height !== viewport.height) {
    defects.push('the starting starfield does not fill the viewport');
  }
  if (await page.locator('.il-hud, .il-village, .il-hand-position, .stellar-stage .card:visible').count()) {
    defects.push('opening exposed another pane, the hand, or dealt cards');
  }
  await tap.click();
  await page.getByText('0 / 22 receipts').waitFor();
  const read = () => page.evaluate(() => window.__idle.state.awakening);
  const fresh = (await read()).stellar;
  if (fresh.state.phase === 'play') {
    const routes = (slots, rank, remaining) => {
      if (!remaining) return 1;
      let count = 0;
      for (const [name, slot] of Object.entries(slots)) {
        if (!slot.top || slot.top === 'unknown-refill') continue;
        const nextRank = fresh.cards[slot.top].rank;
        if (![1, 12].includes(Math.abs(nextRank - rank))) continue;
        const next = { ...slot, v: [...slot.v], s: [...slot.s] };
        const side = next.v.length && next.s.length ? next.turn : next.v.length ? 'v' : next.s.length ? 's' : null;
        next.top = side ? next[side].shift() : null;
        if (side) {
          next.turn = side === 'v' ? 's' : 'v';
          if (!next[side].length) next[side].push('unknown-refill');
        }
        count += routes({ ...slots, [name]: next }, nextRank, remaining - 1);
        if (count >= 4) break;
      }
      return count;
    };
    if (routes(fresh.state.slots, fresh.cards[fresh.state.found.at(-1)].rank, 4) < 4) {
      defects.push('fresh stellar opening offered fewer than four stock-free receipt routes');
    }
  } else defects.push('fresh stellar opening did not select a foundation');
  await page.evaluate(() => {
    const { state, rules } = window.__idle;
    const hand = rules.newGame(state.seed).hand;
    localStorage.setItem('exploritaire.idle.lost-glen.v1', JSON.stringify({
      ...state, hand, awakening: { ...state.awakening, tile: null },
    }));
  });
  await page.goto(`${base}/idle.html?iso=0`, { waitUntil: 'networkidle' });
  await page.locator('.il-stellar[data-started="true"][data-active="true"]').waitFor();
  if (await page.evaluate(() => window.__idle.state.hand.length)) {
    defects.push('the restored stellar deal retained an unplayed Cir card');
  }
  await page.keyboard.press('ControlLeft');
  await page.getByText('1 / 22 receipts').waitFor();
  await page.keyboard.press('ControlRight');
  await page.getByText('2 / 22 receipts').waitFor();
  await page.keyboard.down('ControlLeft');
  await page.waitForFunction(() => window.__idle.state.awakening.stellar.receipts >= 4);
  await page.keyboard.up('ControlLeft');
  const stoppedAt = (await read()).stellar.receipts;
  await page.waitForTimeout(500);
  if ((await read()).stellar.receipts !== stoppedAt) defects.push('Ctrl hold continued after release');
  for (let draw = 0; draw < 13; draw++) {
    await page.getByRole('button', { name: 'Draw stock' }).click();
  }
  for (let action = 0; action < 180; action++) {
    const opening = await read();
    if (opening.cleared) break;
    const { state, cards } = opening.stellar;
    if (state.phase === 'pick') {
      await page.locator('.stellar-board .card.pickable').first().press('Enter');
      continue;
    }
    const rank = cards[state.found.at(-1)].rank;
    const legal = Object.values(state.slots).map(slot => slot.top)
      .find(id => id && [1, 12].includes(Math.abs(cards[id].rank - rank)));
    if (legal) await page.locator(`.stellar-board .card[data-id="${legal}"]`).press('Enter');
    else await page.getByRole('button', { name: 'Draw stock' }).click();
  }
  if ((await read()).stellar.receipts !== 22) defects.push('stellar opening did not end at 22 receipts');
  await page.getByText('First iteration complete').waitFor();
  const cir = page.getByRole('button', { name: 'Play Cir', exact: true });
  await page.locator('.il-cir-constellation[data-lit="22"][data-paint-phase="complete"]').waitFor();
  await cir.waitFor();
  if (await cir.count() !== 1 || await page.locator('.il-village').count()) defects.push('completion should award exactly one Cir holocard');
  await page.reload({ waitUntil: 'networkidle' });
  await cir.press('Enter');
  await page.locator('.il-summoned-cir').waitFor();
  if (await cir.count()) defects.push('played Cir stayed in the hand');
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.il-summoned-cir').waitFor();
  if (await cir.count()) defects.push('reloading awarded a second Cir holocard');
  await page.goto(base + '/idle.html?fresh&seed=42', { waitUntil: 'networkidle' });
  await page.keyboard.press('ControlLeft');
  await page.getByText('1 / 22 receipts').waitFor();
  await browser.close();
  console.log(defects.length ? defects.join('\n') : 'idle layout: no defects');
  process.exit(defects.length ? 1 : 0);
})();
