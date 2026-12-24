// Layout and input check for hollow.html: every screen at two desktop sizes, then one day played with real mouse, touch and keys.
//   node tools/hollow-layout-playwright.cjs   (dev server on :5178; BASE, PW_CHROMIUM and OUT override)
const fs = require('fs');
const { chromium } = require('playwright');
const { findLayoutDefects } = require('./lib/layout-check.cjs');
const BASE = process.env.BASE || 'http://localhost:5178';
const OUT = process.env.OUT || 'artifacts/hollow';
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const SIZES = [[1280, 720], [1912, 914]];
const problems = [];
const expect = (ok, what) => { if (!ok) problems.push(what); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };

const TABLE_PARTS = '.hl-top h1, .hl-run, .hl-tool, .hl-tableau, .hl-column, .hl-seat, .hl-base, .hl-stock, .hl-knack, .hl-side, .hl-leave .hl-button, .hl-chip, .hl-intent, .hl-foe-life, .hl-middle, .hl-room, .hl-spoil, .hl-fallen';
const TOWN_PARTS = '.hl-top h1, .hl-goods, .hl-tool, button.hl-site, section.hl-site, .hl-plot, .hl-seed, .hl-building, .hl-lot, .hl-guest, .hl-token, .hl-plan, .is-night';
const SHEET_PARTS = '.hl-sheet h2, .hl-sheet .hl-token, .hl-sheet .hl-food, .hl-sheet .hl-button, .hl-close, .hl-fact, .hl-switch, .hl-news, .hl-opens, .hl-haul, .hl-sheet .hl-bar';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath });
  const open = async (query, size, touch) => {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, hasTouch: !!touch, reducedMotion: 'reduce' });
    page.on('pageerror', error => problems.push(`${query}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) problems.push(`${query}: ${message.text()}`); });
    await page.goto(`${BASE}/hollow.html?${query}`, { waitUntil: 'load' });
    await page.waitForSelector('.hl-app');
    await page.waitForFunction(() => [...document.images].every(img => img.complete));
    return page;
  };
  const audit = async (page, name, root, parts) => {
    await page.waitForTimeout(150);
    const defects = await findLayoutDefects(page, root, { parts, forbidScroll: true });
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84 });
    expect(!defects.length, `${name}${defects.length ? `: ${[...new Set(defects)].slice(0, 8).join('; ')}` : ''}`);
  };
  const state = page => page.evaluate(() => window.__hollow.live());
  const move = (page, code) => page.evaluate(code => { const { act } = window.__hollow; return import('/src/hollow/rules/game.ts').then(G => act(g => new Function('G', 'g', `return ${code}`)(G, g))); }, code);
  const middle = async locator => { const box = await locator.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const drag = async (page, from, stops) => { await page.mouse.move(...await middle(from)); await page.mouse.down(); for (const to of stops) await page.mouse.move(...await middle(to), { steps: 5 }); await page.waitForTimeout(40); await page.mouse.up(); await page.waitForTimeout(60); };

  // ---------- Every screen at both sizes ----------
  await Promise.all(SIZES.map(async size => {
    const tag = `${size[0]}`;
    const sheet = async (page, name, click) => { await click(); await page.waitForSelector('.hl-sheet'); await audit(page, `${tag}-${name}`, '.hl-sheet', SHEET_PARTS); await page.keyboard.press('Escape'); };
    const [town, boss, field, delve] = await Promise.all(['state=village', 'state=boss', 'state=field', 'state=delve'].map(q => open(q, size)));
    await audit(town, `${tag}-town`, '.hl-app', TOWN_PARTS);
    for (const [name, selector] of [['field-sheet', 'section.hl-site .hl-sign'], ['cave-sheet', '.hl-site.is-cave'], ['guest-sheet', '.hl-guest'], ['tree-sheet', '.hl-haven'], ['lot-sheet', '.hl-building'], ['kin-sheet', '.hl-roster .hl-token']]) await sheet(town, name, () => town.locator(selector).first().click());
    await audit(boss, `${tag}-boss`, '.hl-table', TABLE_PARTS);
    await audit(field, `${tag}-field`, '.hl-table', TABLE_PARTS);
    await audit(delve, `${tag}-fight`, '.hl-table', TABLE_PARTS);
    await delve.evaluate(() => { const { act } = window.__hollow; act(g => ({ ...g, delve: { ...g.delve, stage: 'route' } })); });
    await audit(delve, `${tag}-route`, '.hl-table', TABLE_PARTS);
    for (const site of ['grove', 'quarry']) {
      await town.evaluate(() => { const { act } = window.__hollow; act(g => ({ ...g, bout: null, shift: null })); });
      await move(town, `G.startShift(g, '${site}', [g.town.kin[${site === 'grove' ? 0 : 2}].id, g.town.kin[${site === 'grove' ? 1 : 3}].id])`);
      await audit(town, `${tag}-${site}`, '.hl-table', TABLE_PARTS);
    }
    await boss.evaluate(() => { const { act } = window.__hollow; act(g => ({ ...g, delve: { ...g.delve, stage: 'fallen', fell: true } })); });
    await audit(boss, `${tag}-fallen`, '.hl-table', TABLE_PARTS);
    await boss.locator('.hl-fallen .hl-button').click();
    await boss.waitForSelector('.hl-sheet.is-morning');
    await audit(boss, `${tag}-morning`, '.hl-sheet', SHEET_PARTS);
    await Promise.all([town, boss, field, delve].map(page => page.close()));
  }));

  // ---------- One day with real input ----------
  const page = await open('seed=42', SIZES[0]);
  await drag(page, page.locator('.hl-seed').first(), [page.locator('.hl-plot').nth(5), page.locator('.hl-plot').nth(6)]);
  let game = await state(page);
  expect(game.town.plots[5].crop === 'turnip' && game.town.plots[6].crop === 'turnip', 'sweeping a seed plants both bare plots');
  await drag(page, page.locator('.hl-roster .hl-token').first(), [page.locator('.hl-site.is-grove')]);
  await page.locator('.hl-sheet .is-main').click();
  game = await state(page);
  expect(game.shift?.site === 'grove' && game.shift.crew[0] === 'hero', 'dragging Hero onto the grove starts a shift there');
  const seat = await page.evaluate(() => import('/src/hollow/rules/game.ts').then(G => G.plays(window.__hollow.live())[0]));
  await drag(page, page.locator('.hl-column').nth(seat.column).locator('.hl-card').last(), [page.locator('.hl-base').nth(seat.seat)]);
  expect((await state(page)).bout.receipts === 1, 'a card dragged onto a foundation is played');
  expect(await page.locator('.vg-ghost').count() === 0, 'nothing is left behind by the drag');
  await page.keyboard.down('Control'); await page.waitForTimeout(2200); await page.keyboard.up('Control');
  const auto = await state(page);
  expect(auto.bout.receipts > 1 && auto.bout.draws === 0, `holding Ctrl plays on without drawing (${auto.bout.receipts} cards)`);
  const before = auto.bout.seats[0].stamina;
  await drag(page, page.locator('.hl-stock').first(), [page.locator('.hl-seat.is-land .hl-base')]);
  game = await state(page);
  expect(game.bout.draws === 1 && game.bout.seats[0].stamina === before - 1, "Hero's stamina can turn the land's foundation");
  await page.locator('.hl-leave .hl-button').click();
  await page.locator('.is-night').click();
  await page.waitForSelector('.hl-sheet.is-morning');
  await page.locator('.hl-sheet .is-main').click();
  game = await state(page);
  expect(game.town.day === 2 && game.town.guests[0]?.id === 'banks', 'day 2 dawns with Banks at the gate');
  await drag(page, page.locator('.hl-plan').nth(1), [page.locator('.hl-lot').nth(1)]);
  game = await state(page);
  expect(game.town.lots.filter(Boolean).length === (game.town.goods.wood === undefined ? -1 : 1), `a plan dragged onto a lot is built (${game.town.lots.filter(Boolean).join() || 'none'})`);
  await page.close();

  const touch = await open('state=field', SIZES[0], true);
  const first = await touch.evaluate(() => import('/src/hollow/rules/game.ts').then(G => G.plays(window.__hollow.live())[0]));
  await touch.touchscreen.tap(...await middle(touch.locator('.hl-column').nth(first.column).locator('.hl-card').last()));
  await touch.waitForTimeout(80);
  expect((await state(touch)).bout.receipts === 1, 'a tap plays a card on touch');
  await browser.close();
  console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.join('\n')}` : '\nAll clear');
  process.exit(problems.length ? 1 : 0);
})();
