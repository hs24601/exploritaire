// Layout and input check for belltown.html: every screen at two desktop sizes and on a Fold 7 closed, open and turned, then real mouse, touch and keys.
//   node tools/belltown-layout-playwright.cjs   (dev server on :5178; BASE, PW_CHROMIUM, OUT and SIZES=412x915,... override; SIZES=none runs only the input checks, INPUT=none only the layouts)
const fs = require('fs');
const { chromium } = require('playwright');
const { findLayoutDefects } = require('./lib/layout-check.cjs');
const BASE = process.env.BASE || 'http://localhost:5178', OUT = process.env.OUT || 'artifacts/belltown';
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const ALL = [[1280, 720], [1912, 914], [412, 915], [412, 640], [884, 1000], [884, 797]], SIZES = process.env.SIZES === 'none' ? [] : process.env.SIZES ? process.env.SIZES.split(',').map(size => size.split('x').map(Number)) : ALL;
const problems = [];
const expect = (ok, what) => { if (!ok) problems.push(what); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const PARTS = '.fw-day, .fw-purse, .fw-tool, .fw-slate, .fw-say, .fw-column, .fw-streak, .fw-now, .fw-stock, .fw-seat, .bt-hand, .bt-plan, .bt-dream, .bt-slate, .bt-road, .bt-way, .bt-trick, .bt-over > div, .bt-holding .bt-hp';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (query, size, touch) => {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, hasTouch: !!touch, reducedMotion: 'reduce' });
    page.on('pageerror', error => problems.push(`${query}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource|GPU stall/.test(message.text())) problems.push(`${query}: ${message.text()}`); });
    // Drawn one frame at a time here; without a graphics card it could not keep up on its own.
    await page.goto(`${BASE}/belltown.html?${query}&hold&fx=low`, { waitUntil: 'load' });
    // A line that slides in is measured where it comes to rest.
    await page.addStyleTag({ content: '@keyframes fw-sign { from, to { transform: none; opacity: 1; } }' });
    await page.waitForFunction(() => window.__town && [...document.images].every(img => img.complete && img.naturalWidth), null, { timeout: 60000 });
    return page;
  };
  const settle = (page, frames = 40) => page.evaluate(n => { for (let i = 0; i < n; i++) window.__town.update(.05); window.__town.step(.01); }, frames);
  const audit = async (page, name, root = '.fw-app', parts = PARTS) => {
    await settle(page); await page.waitForTimeout(200);
    const defects = await findLayoutDefects(page, root, { parts, forbidScroll: true });
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 84 });
    expect(!defects.length, `${name}${defects.length ? `: ${[...new Set(defects)].slice(0, 8).join('; ')}` : ''}`);
  };
  const state = page => page.evaluate(() => window.__belltown.live());
  const middle = async locator => { const box = await locator.boundingBox(); return [box.x + box.width / 2, box.y + box.height / 2]; };
  const drag = async (page, from, to) => { await page.mouse.move(...await middle(from)); await page.mouse.down(); await page.mouse.move(...to, { steps: 6 }); await page.waitForTimeout(40); await page.mouse.up(); await page.waitForTimeout(60); };
  const next = page => page.evaluate(() => import('/src/belltown/rules/game.ts').then(G => G.plays(window.__belltown.live())[0]));
  const card = (page, column) => page.locator('.fw-column').nth(column).locator('.fw-card').last();
  const patch = (page, code) => page.evaluate(code => window.__belltown.act(g => new Function('g', `return ${code}`)(g)), code);
  const free = page => page.evaluate(() => import('/src/belltown/rules/town.ts').then(T => T.freeLots(window.__belltown.live().town)));
  const where = (page, lot) => page.evaluate(lot => window.__town.where(lot), lot);
  const sitesOf = async page => (await state(page)).town.places.filter(p => !p.done).map(p => p.lot);

  const play = (page, code) => page.evaluate(code => Promise.all([import('/src/belltown/rules/game.ts'), import('/src/belltown/rules/town.ts')]).then(([G, T]) => window.__belltown.act(g => new Function('g', 'G', 'T', code)(g, G, T))), code);
  /** A seasoned town with everything to pick from, and its party lined up in front of what is in a room. */
  const road = (page, place, rooms, rounds = '') => page.evaluate(async ([place, path, rounds]) => {
    const [G, T, W] = await Promise.all(['game', 'trip', 'wilds'].map(name => import(`/src/belltown/rules/${name}.ts`))), charms = Object.keys(W.CHARMS);
    window.__belltown.act(old => {
      const g = G.newGame(3), town = { ...old.town, cleared: { whisper: 2, hill: 2, moon: 1, works: 1 }, relics: ['whisper', 'hill', 'moon', 'works'], trips: 6, folk: old.town.folk.map((p, i) => ({ ...p, calling: W.CALLINGS[i % 4], level: 24, worn: false, away: i < 4, gear: { arm: 8, coat: 8, charm: charms[i % charms.length] } })) };
      const trip = { ...T.setOut(town, place, [1, 0, 3, 2], 9), path, room: path.length - 2, haul: { food: 120, wood: 140, stone: 96 } }, met = T.march(trip, town);
      let n = { ...g, town, trip: met.trip, beats: met.beats, beaten: old.beaten + 1, queue: [], wilds: 3 }; if (rounds === 'met') return n;
      n = G.ringOut(n); return { ...n, run: 128, shift: { ...n.shift, pulls: 0, breaks: 2, got: { ...n.shift.got, sword: 2888, shield: 888, heart: 288, flame: 188 } } };
    });
  }, [place, rooms, rounds]);
  await Promise.all(SIZES.map(async size => {
    const tag = size[0] > 1000 ? `${size[0]}` : size.join('x');
    const [first, night, tower] = await Promise.all(['seed=42', 'state=night', 'state=tower'].map(query => open(query, size)));
    await audit(first, `${tag}-morning`);
    // With a plan in hand the view lifts over the whole town.
    const plan = first.locator('.bt-plan').first();
    await first.mouse.move(...await middle(plan)); await first.mouse.down(); await first.mouse.move(size[0] / 2, size[1] * 0.4, { steps: 4 }); await first.waitForTimeout(60); await settle(first);
    const lots = await free(first), spots = await Promise.all(lots.map(lot => where(first, lot))), foot = (await first.locator('.fw-tray').boundingBox()).y;
    const [x, y] = spots.reduce((a, b) => b[0] > a[0] ? b : a); await first.mouse.move(x, y, { steps: 3 }); await first.waitForTimeout(80);
    expect(spots.every(([x, y]) => x > 4 && x < size[0] - 4 && y > 60 && y < foot), `${tag}: every free lot is in view while a plan is in hand`);
    await audit(first, `${tag}-planning`, '.f3-view', '.bt-told, .bt-tip');
    await first.mouse.up();
    // The opening: the bell has brought two, one has joined, and all five have a roof.
    await play(first, "let n = { ...g, town: { ...g.town, places: [], offer: ['cottage'] } }; n = G.ringOut(G.build({ ...n, shift: { ...n.shift, heard: true } }, 'cottage', 4)); return n;"); await audit(first, `${tag}-called`);
    await play(first, 'return G.welcome(g, 4);'); await audit(first, `${tag}-joined`);
    await play(first, "while (!g.town.begun) { while (g.town.calls) g = G.welcome(g, g.town.road[0]); for (let i = 0; i < 9; i++) g = G.play({ ...g, seats: [0, g.seats[1]] }, i % 7, 0); g = G.settle(G.ringOut(g)); } return { ...g, town: { ...g.town, paces: [1, 2, 3, 5, 5].map((hands, i) => ({ hands, got: 180 * (i + 1) })) } };");
    await first.waitForSelector('.bt-begun', { timeout: 9000 }); await audit(first, `${tag}-begun`); await first.keyboard.press('Escape');
    await audit(night, `${tag}-night`);
    await audit(tower, `${tag}-tower`);
    // The widest numbers and longest words the head and the tray have to hold.
    await patch(tower, "({ ...g, run: 128, wilds: 3, shift: { ...g.shift, pulls: 0, got: { food: 888, wood: 888, stone: 888, build: 888 }, loads: ['food', 'wood', 'stone', 'build'].map(trade => ({ trade, share: .25, n: 24, feats: .7 })) }, town: { ...g.town, day: 28, minute: 1250, night: false, bell: 2, store: { food: 180, wood: 180, stone: 180 }, places: g.town.places.slice(0, 6), offer: ['tower', 'yard', 'lanterns'] } })");
    await audit(tower, `${tag}-widest`);
    await patch(tower, "({ ...g, town: { ...g.town, offer: ['drill', 'workshop', 'guild'] } })");
    await audit(tower, `${tag}-houses`);
    // The town's book, at its fullest.
    await tower.locator('.bt-open').click(); await tower.locator('.bt-people button').nth(4).click();
    await audit(tower, `${tag}-book`, '.bt-book', '.bt-book h2, .bt-book header p, .bt-houses li, .bt-people li, .bt-about, .bt-pages, .fw-close');
    await tower.keyboard.press('Escape');
    await patch(tower, "({ ...g, town: { ...g.town, offer: ['yard'] } })");
    await audit(tower, `${tag}-goal`);
    await patch(tower, "({ ...g, town: { ...g.town, bell: 3, sung: 28, offer: [], places: g.town.places.filter(p => p.kind !== 'tower') } })");
    await tower.waitForSelector('.fw-sheet', { timeout: 12000 });
    await audit(tower, `${tag}-great`, '.fw-sheet', '.fw-sheet h2, .fw-sheet p, .fw-sums li, .fw-button');
    // Out on the road: a full row of foes, every boss with what it does to the deal, a fork, and a kin chosen to go.
    const out = await open('state=late', size);
    await road(out, 'root', ['fight', 'fight', 'fight']); await out.waitForTimeout(300); await settle(out); await audit(out, `${tag}-road`);
    for (const place of ['whisper', 'hill', 'moon', 'works', 'root']) { await road(out, place, ['boss']); await out.waitForTimeout(300); await settle(out); await audit(out, `${tag}-boss-${place}`); }
    await patch(out, "({ ...g, shift: { ...g.shift, party: undefined }, trip: { ...g.trip, stage: 'fork', foes: [], path: ['fight'], room: 0, ahead: ['shrine', 'brute'] } })"); await audit(out, `${tag}-fork`);
    await patch(out, "({ ...g, trip: null, run: 1, shift: { ...g.shift, party: undefined, got: { ...g.shift.got, sword: 0, shield: 0, heart: 0, flame: 0 } }, town: { ...g.town, folk: g.town.folk.map(p => ({ ...p, away: false })) } })");
    await out.keyboard.press('d'); await out.locator('.bt-setout .bt-people button').nth(2).click();
    await audit(out, `${tag}-setout`, '.bt-setout', '.bt-setout h2, .bt-places li, .bt-people li, .bt-about, .bt-pages, .fw-close, .bt-setout > .fw-button'); await out.keyboard.press('Escape');
    await patch(out, "({ ...g, tales: g.tales + 1, tale: { place: 'works', stars: 1, won: true, fell: false, party: [1, 0, 3, 2], haul: { food: 288, wood: 288, stone: 188 }, found: [11, 12], gear: [{ who: 1, slot: 'arm', tier: 8, charm: '' }, { who: 2, slot: 'charm', tier: 0, charm: 'heartstone' }], learned: [1, 0, 3, 2].map(who => ({ who, level: 24, art: 'Stand Fast' })), relic: true, loves: [] } })");
    await out.waitForSelector('.bt-home', { timeout: 9000 }); await out.waitForTimeout(900); await audit(out, `${tag}-home`); await out.close();
    await first.locator('.fw-tool').last().click();
    await audit(first, `${tag}-menu`, '.fw-sheet', '.fw-sheet h2, .fw-sums li, .fw-button, .fw-close');
    await Promise.all([first, night, tower].map(page => page.close()));
  }));

  if (process.env.INPUT !== 'none') {
    // The opening, by hand: a traveller waits for the bell, then is dragged, tapped or called in with a key.
    const camp = await open('seed=42', ALL[0]), here = async () => (await state(camp)).town.folk.length;
    expect(await here() === 1 && await camp.locator('.bt-comer:disabled').count() === 2, 'Hero starts alone, and nobody can join before the bell');
    await camp.keyboard.press('q'); expect((await sitesOf(camp)).length === 1, 'a key marks out the first roof');
    await play(camp, 'return G.ringOut({ ...g, shift: { ...g.shift, heard: true } });'); await camp.waitForTimeout(80);
    const held = await camp.evaluate(() => window.__belltown.live().shift.loads[0].n);
    await drag(camp, camp.locator('.bt-comer').nth(1), [640, 300]); expect(await here() === 2 && (await state(camp)).town.folk[1].name === 'Fern', 'someone dragged onto the town joins');
    expect((await state(camp)).shift.loads.some(l => l.n > held + 0.9), 'and every card holds more at once');
    await camp.keyboard.press('q'); expect(await here() === 3, 'a key takes in another'); await camp.keyboard.press('q'); expect(await here() === 3 && await camp.locator('.bt-comer:disabled').count() === 2, 'the rest wait for the next bell');
    await play(camp, 'return G.ringOut(g);'); await camp.waitForTimeout(80); await camp.locator('.bt-comer').first().click(); expect(await here() === 4, 'a tap takes them in too'); await camp.close();
    // A save from before the opening asks once.
    const elder = await open('state=hamlet', ALL[0]), old = await elder.evaluate(() => { const g = JSON.parse(JSON.stringify(window.__belltown.live())); g.version = 6; for (const key of ['road', 'calls', 'paces', 'begun']) delete g.town[key]; return JSON.stringify(g); });
    const back = async () => { await elder.evaluate(raw => localStorage.setItem('exploritaire.belltown.v1', raw), old); await elder.goto(`${BASE}/belltown.html?hold&fx=low`); await elder.waitForSelector('.bt-elder'); };
    for (const size of ALL) { await elder.setViewportSize({ width: size[0], height: size[1] }); await back(); await audit(elder, `${size.join('x')}-elder`, '.bt-elder', '.bt-elder h2, .bt-elder p, .bt-elder .fw-button'); }
    await elder.locator('.bt-elder .fw-button').last().click(); await elder.waitForTimeout(80); expect((await state(elder)).town.folk.length > 5 && await elder.locator('.bt-elder').count() === 0, 'an old town can be kept');
    await elder.reload(); await elder.waitForFunction(() => window.__belltown); expect(await elder.locator('.bt-elder').count() === 0 && (await state(elder)).town.folk.length > 5, 'and is not asked about again');
    await back(); await elder.locator('.bt-elder .fw-button').first().click(); await elder.waitForTimeout(80); expect((await state(elder)).town.folk.length === 1, 'or left for the new beginning'); await elder.close();

    const page = await open('seed=42&state=crew', ALL[0]);
    await play(page, "const town = { ...T.founded(42), store: { food: 100, wood: 100, stone: 0 } }; return G.newGame(42, town);"); await page.waitForTimeout(80);
    let move = await next(page);
    await drag(page, card(page, move.column), await middle(page.locator('.fw-seat').nth(move.seat)));
    expect((await state(page)).run === 1 && Object.values((await state(page)).shift.got).some(n => n > 0), 'a card dragged onto the foundation is played, and its token collected');
    move = await next(page);
    if (move) { const { cards } = (await state(page)).shift; await drag(page, card(page, move.column), [640, 300]); expect((await state(page)).shift.cards === cards + 1, 'a card dropped on the town is played too'); }
    expect(await page.locator('.vg-ghost').count() === 0, 'nothing is left behind by the drag');
    // A plan goes where it is dropped, and nowhere when it is let go off the land.
    const plan = page.locator('.bt-plan').first();
    await page.mouse.move(...await middle(plan)); await page.mouse.down(); await page.mouse.move(640, 300, { steps: 4 }); await page.waitForTimeout(60); await settle(page);
    const lot = (await free(page))[3], [x, y] = await where(page, lot);
    await page.mouse.move(x, y, { steps: 3 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(80);
    expect((await sitesOf(page)).join() === `${lot}`, 'a plan dropped on a lot is built there');
    await drag(page, page.locator('.bt-plan').first(), [120, 640]);
    expect((await sitesOf(page)).length === 1, 'a plan let go over the cards is not built');
    await page.keyboard.press('w');
    expect((await sitesOf(page)).length === 2, 'a key lets the town place a plan itself');
    await page.locator('.bt-plan').first().click();
    expect((await sitesOf(page)).length === 3 && await page.locator('.bt-plan:disabled').count() > 0, 'a tap does too, and three sites are the most');
    await page.keyboard.press('Space');
    const turned0 = await state(page);
    expect(turned0.run === 0 && turned0.shift.pulls === turned0.shift.whole - 1 && !turned0.struck, 'Space turns up a stock card of this shift');
    for (let i = 0; i < turned0.shift.whole; i++) await page.keyboard.press('Space');
    const rung = await state(page);
    expect(rung.struck === 1 && rung.shift.no === 1 && rung.queue.some(r => r.no === 0), 'after the last one the bell rings, and the next shift lines up');
    await page.waitForFunction(from => window.__belltown.live().steps > from + 1, rung.steps, { timeout: 9000 });
    expect(true, 'the shift is worked off by itself');
    await patch(page, "({ ...g, wilds: 2 })"); await page.waitForTimeout(60);
    await drag(page, page.locator('.bt-wild').last(), await middle(page.locator('.fw-seat').nth(1)));
    expect((await state(page)).seats[1] === 0 && (await state(page)).wilds === 1, 'a wild card dragged onto a foundation stays there');
    await page.keyboard.press('r');
    expect((await state(page)).seats[0] === 0 && (await state(page)).wilds === 0, 'R lays one where it helps');
    await page.keyboard.press('Space');
    move = await next(page);
    await page.keyboard.press(String(move.column + 1));
    expect((await state(page)).run === 1, 'a number key plays that column');
    // A table with a long run in it, so Auto has something to play.
    await page.evaluate(async () => { const G = await import('/src/belltown/rules/game.ts'), { plan } = await import('/src/furrow/rules/solver.ts'), T = await import('/src/belltown/rules/town.ts'); for (let seed = 1; seed < 400; seed++) { let g = G.newGame(seed, T.founded(seed)), n = 0; for (let m; (m = plan(g)) && n < 6; n++) g = G.play(g, m.column, m.seat); if (n > 5) { window.__belltown.act(() => G.newGame(seed, T.founded(seed))); return; } } });
    const { cards } = (await state(page)).shift, minute = (await state(page)).turned;
    await page.keyboard.down('Control'); await page.waitForTimeout(2000); await page.keyboard.up('Control');
    const after = await state(page);
    expect(after.shift.cards > cards + 3 && after.turned === minute, `holding Ctrl plays on without drawing (${after.shift.cards - cards} cards)`);
    const look = () => page.evaluate(() => { const V = window.__town; for (let i = 0; i < 6; i++) V.update(.02); return { turn: V.view.turn, far: V.view.camera.position.distanceTo(V.view.focus) }; });
    await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__town.update(.05); });
    const total = (await state(page)).shift.cards, was = await look();
    await page.mouse.move(640, 250); await page.mouse.down(); await page.mouse.move(840, 260, { steps: 5 }); await page.mouse.up();
    const turned = await look();
    await page.mouse.wheel(0, -400); await page.mouse.wheel(0, -400);
    const near = await look();
    expect(Math.abs(turned.turn - was.turn) > 0.4 && (await state(page)).shift.cards === total, 'dragging the town looks around and plays nothing');
    expect(near.far < turned.far * 0.95, 'the wheel moves closer');
    await page.locator('.bt-open').click(); await page.locator('.bt-people button').nth(2).click();
    expect(/Fern/.test(await page.locator('.bt-about').textContent()), 'the town book opens from the head count and tells about whoever is tapped');
    await page.keyboard.press('Escape'); expect(await page.locator('.bt-book').count() === 0, 'Escape closes it');
    // Out of the gate and back again.
    await page.keyboard.press('d'); expect(await page.locator('.bt-setout').count() === 0 && await page.locator('.bt-road').count() === 0, 'while the town is too small to spare anyone there is no way out');
    await patch(page, "({ ...g, queue: [], town: { ...g.town, night: false, folk: [...g.town.folk, ...g.town.folk.slice(0, 3).map((p, i) => ({ ...p, id: g.town.folk.length + i }))].map(p => ({ ...p, worn: false })) } })");
    await page.keyboard.press('d'); await page.locator('.bt-setout > .fw-button').click(); await page.waitForTimeout(80);
    expect((await state(page)).trip?.place === 'whisper' && (await state(page)).town.folk.some(p => p.away), 'D opens the way out, and a party sets out from there');
    await page.waitForFunction(() => window.__belltown.live().trip?.stage === 'face', null, { timeout: 9000 });
    await page.evaluate(() => import('/src/belltown/rules/game.ts').then(G => window.__belltown.act(G.ringOut))); await page.waitForTimeout(60); expect((await state(page)).shift.party === true, 'after the town has had its shift the party has one, once it has met something');
    await road(page, 'root', ['boss']); await page.waitForTimeout(80);
    const shut = (await state(page)).table.bound.indexOf(true), had = (await state(page)).shift.cards; await page.keyboard.press(String(shut + 1)); expect(shut >= 0 && (await state(page)).shift.cards === had, 'a column held by roots does not play');
    await page.locator('.bt-back').click(); await page.waitForTimeout(80); expect(!(await state(page)).trip && !(await state(page)).shift.party, 'the way home is always open between fights');
    await page.close();

    const touch = await open('state=hamlet', ALL[2], true), before = (await state(touch)).shift.cards;
    move = await next(touch);
    await touch.touchscreen.tap(...await middle(card(touch, move.column))); await touch.waitForTimeout(80);
    expect((await state(touch)).shift.cards === before + 1, 'a tap plays a card on touch');
    // Real fingers: one drags a plan onto the land, two pinch closer.
    const fingers = await touch.context().newCDPSession(touch), press = (type, ...points) => fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    await patch(touch, "({ ...g, town: { ...g.town, places: g.town.places.filter(p => p.done), offer: ['cottage', 'garden', 'woodlot'] } })"); await touch.waitForTimeout(80);
    const from = await middle(touch.locator('.bt-plan').first());
    await press('touchStart', from); await press('touchMove', [from[0], from[1] - 60]); await press('touchMove', [206, 400]); await touch.waitForTimeout(80); await settle(touch);
    const there = (await free(touch))[1], at = await where(touch, there);
    await press('touchMove', at); await touch.waitForTimeout(80); await press('touchEnd'); await touch.waitForTimeout(80);
    expect((await sitesOf(touch)).join() === `${there}`, 'a finger drags a plan onto a lot');
    const far = () => touch.evaluate(() => { const V = window.__town; for (let i = 0; i < 4; i++) V.update(.02); return V.view.camera.position.distanceTo(V.view.focus); });
    await settle(touch, 80);
    const wide = await far();
    await press('touchStart', [150, 300], [250, 300]); for (let i = 1; i < 6; i++) await press('touchMove', [150 - i * 16, 300], [250 + i * 16, 300]); await press('touchEnd');
    expect(await far() < wide * 0.8, 'two fingers pinch the town closer');
  }
  await browser.close();
  console.log(problems.length ? `\n${problems.length} problem(s):\n${problems.join('\n')}` : '\nAll clear');
  process.exit(problems.length ? 1 : 0);
})();
