// Layout and input check for furrow.html and furrow3d.html: every screen at two desktop sizes and on a Fold 7 closed, open and turned, then real mouse, touch and keys.
//   node tools/furrow-layout-playwright.cjs [furrow3d]   (dev server on :5178; BASE, PW_CHROMIUM, OUT and SIZES=412x915,... override; SIZES=none runs only the input checks)
const fs = require('fs');
const { chromium } = require('playwright');
const { findLayoutDefects } = require('./lib/layout-check.cjs');
const BASE = process.env.BASE || 'http://localhost:5178';
const PAGE = process.argv[2] || 'furrow', SOLID = PAGE === 'furrow3d';
const OUT = process.env.OUT || `artifacts/${PAGE}`;
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const ALL = [[1280, 720], [1912, 914], [412, 915], [412, 640], [884, 1000], [884, 797]], SIZES = process.env.SIZES === 'none' ? [] : process.env.SIZES ? process.env.SIZES.split(',').map(size => size.split('x').map(Number)) : ALL;
const problems = [];
const expect = (ok, what) => { if (!ok) problems.push(what); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const PARTS = '.fw-day, .fw-purse, .fw-tool, .fw-slate, .fw-column, .fw-streak, .fw-now, .fw-stock, .fw-seat, .fw-agenda li, .fw-project';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath, args: SOLID ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [] });
  const open = async (query, size, touch) => {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, hasTouch: !!touch, reducedMotion: 'reduce' });
    page.on('pageerror', error => problems.push(`${query}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|GPU stall/.test(message.text())) problems.push(`${query}: ${message.text()}`); });
    // The 3D valley is drawn one frame at a time here; without a graphics card it could not keep up on its own.
    await page.goto(`${BASE}/${PAGE}.html?${query}${SOLID ? '&hold&fx=low' : ''}`, { waitUntil: 'load' });
    await page.waitForSelector('.fw-app');
    await page.waitForFunction(() => [...document.images].every(img => img.complete));
    if (SOLID) await page.waitForFunction(() => window.__valley);
    return page;
  };
  const audit = async (page, name, root, parts) => {
    if (SOLID) await page.evaluate(() => { for (let i = 0; i < 40; i++) window.__valley.update(.05); window.__valley.step(.01); });
    await page.waitForTimeout(250);
    const defects = await findLayoutDefects(page, root, { parts, forbidScroll: true });
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84 });
    expect(!defects.length, `${name}${defects.length ? `: ${[...new Set(defects)].slice(0, 8).join('; ')}` : ''}`);
  };
  const state = page => page.evaluate(() => window.__furrow.live());
  const middle = async locator => { const box = await locator.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const drag = async (page, from, to) => { await page.mouse.move(...await middle(from)); await page.mouse.down(); await page.mouse.move(...to, { steps: 6 }); await page.waitForTimeout(40); await page.mouse.up(); await page.waitForTimeout(60); };
  const next = page => page.evaluate(() => import('/src/furrow/rules/game.ts').then(G => G.plays(window.__furrow.live())[0]));
  const card = (page, column) => page.locator('.fw-column').nth(column).locator('.fw-card').last();
  const patch = (page, code) => page.evaluate(code => window.__furrow.act(g => new Function('g', `return ${code}`)(g)), code);

  await Promise.all(SIZES.map(async size => {
    const tag = size[0] > 1000 ? `${size[0]}` : size.join('x');
    const [first, night, late, fair] = await Promise.all(['seed=42', 'state=night', 'state=late', 'state=fair'].map(query => open(query, size)));
    await audit(first, `${tag}-morning`, '.fw-app', PARTS);
    await audit(night, `${tag}-night`, '.fw-app', PARTS);
    await audit(late, `${tag}-late`, '.fw-app', PARTS);
    await audit(fair, `${tag}-fair`, '.fw-app', PARTS);
    // The widest numbers and longest words the head and the tray have to hold.
    await patch(late, "({ ...g, run: 128, farm: { ...g.farm, day: 28, minute: 1250, coins: 12480, wood: 240, stone: 188, energy: 14, task: { job: 'chat', ref: 0 }, at: [11, 4], bag: { turnip: [80, 40, 20, 10] } } })");
    await audit(late, `${tag}-widest`, '.fw-app', PARTS);
    await patch(fair, "({ ...g, farm: { ...g.farm, ribbon: 3, fairDay: 14, fair: { left: 0, points: 14 } } })");
    await fair.waitForSelector('.fw-sheet');
    await audit(fair, `${tag}-ribbon`, '.fw-sheet', '.fw-ribbon, .fw-sheet h2, .fw-sheet p, .fw-sums li, .fw-button');
    await first.locator('.fw-tool').last().click();
    await audit(first, `${tag}-menu`, '.fw-sheet', '.fw-sheet h2, .fw-sums li, .fw-button, .fw-close');
    await Promise.all([first, night, late, fair].map(page => page.close()));
  }));

  const page = await open('seed=42', ALL[0]);
  let move = await next(page);
  await drag(page, card(page, move.column), await middle(page.locator('.fw-seat').first()));
  expect((await state(page)).farm.today.cards === 1, 'a card dragged onto the foundation is played');
  move = await next(page) ?? null;
  if (move) { await drag(page, card(page, move.column), [640, 300]); expect((await state(page)).farm.today.cards === 2, 'a card dropped on the farm is played'); }
  expect(await page.locator('.vg-ghost').count() === 0, 'nothing is left behind by the drag');
  await page.keyboard.press('Space');
  let game = await state(page);
  expect(game.run === 0 && game.farm.energy === game.farm.full - 1, 'Space turns up a new foundation card for 1 energy');
  move = await next(page);
  await page.keyboard.press(String(move.column + 1));
  expect((await state(page)).run === 1, 'a number key plays that column');
  const draws = (await state(page)).farm.today.draws;
  await page.keyboard.down('Control'); await page.waitForTimeout(2000); await page.keyboard.up('Control');
  game = await state(page);
  expect(game.farm.today.cards > 3 && game.farm.today.draws === draws, `holding Ctrl plays on without drawing (${game.farm.today.cards} cards)`);
  await drag(page, page.locator('.fw-stock'), await middle(page.locator('.fw-seat').first()));
  expect((await state(page)).farm.today.draws === draws + 1, 'the stock can be dragged onto the foundation');
  if (SOLID) {
    const look = () => page.evaluate(() => { const V = window.__valley; for (let i = 0; i < 6; i++) V.update(.02); return { turn: V.view.turn, far: V.view.camera.position.distanceTo(V.view.focus) }; });
    const cards = (await state(page)).farm.today.cards, was = await look();
    await page.mouse.move(640, 250); await page.mouse.down(); await page.mouse.move(840, 260, { steps: 5 }); await page.mouse.up();
    const turned = await look();
    await page.mouse.wheel(0, -400); await page.mouse.wheel(0, -400);
    const near = await look();
    expect(Math.abs(turned.turn - was.turn) > 0.4 && (await state(page)).farm.today.cards === cards, 'dragging the valley looks around and plays nothing');
    expect(near.far < turned.far * 0.95, 'the wheel moves closer');
  }
  await page.close();

  const touch = await open('state=duo', ALL[2], true);
  const before = (await state(touch)).farm.total.cards;
  move = await next(touch);
  await touch.touchscreen.tap(...await middle(card(touch, move.column)));
  await touch.waitForTimeout(80);
  expect((await state(touch)).farm.total.cards === before + 1, 'a tap plays a card on touch');
  // Real fingers: one drags a card to a foundation, two pinch the valley closer.
  const fingers = await touch.context().newCDPSession(touch), press = (type, ...points) => fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  move = await next(touch);
  if (move) {
    const from = await middle(card(touch, move.column)), to = await middle(touch.locator('.fw-seat').nth(move.seat));
    await press('touchStart', from); for (let i = 1; i < 6; i++) await press('touchMove', [from[0] + (to[0] - from[0]) * i / 5, from[1] + (to[1] - from[1]) * i / 5]); await touch.waitForTimeout(40); await press('touchEnd'); await touch.waitForTimeout(80);
    expect((await state(touch)).farm.total.cards === before + 2, 'a finger drags a card onto a foundation');
  }
  if (SOLID) {
    const far = () => touch.evaluate(() => { const V = window.__valley; for (let i = 0; i < 4; i++) V.update(.02); return V.view.camera.position.distanceTo(V.view.focus); }), was = await far();
    await press('touchStart', [150, 300], [250, 300]); for (let i = 1; i < 6; i++) await press('touchMove', [150 - i * 16, 300], [250 + i * 16, 300]); await press('touchEnd');
    expect(await far() < was * 0.8, 'two fingers pinch the valley closer');
  }
  await browser.close();
  console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.join('\n')}` : '\nAll clear');
  process.exit(problems.length ? 1 : 0);
})();
