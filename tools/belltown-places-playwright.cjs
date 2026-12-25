// Takes the picture of each place beyond the town for the setting-out sheet: node tools/belltown-places-playwright.cjs [sheet.png] (the dev server must be running on 5178).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '../public/assets/runtime/belltown/v1');
const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
(async () => {
  const browser = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pictures = await Promise.all(['whisper', 'hill', 'moon', 'works', 'root'].map(async place => {
    const page = await browser.newPage({ viewport: { width: 720, height: 480 } });
    await page.clock.install();
    await page.goto('http://127.0.0.1:5178/belltown.html?hold&state=late&fx=low');
    // The game's own clock stands still, so the party stays where it is put.
    for (let i = 0; i < 300 && !(await page.evaluate(() => !!window.__town)); i++) { await page.clock.runFor(50); await page.waitForTimeout(50); }
    await page.evaluate(async place => {
      const { depart } = await import('/src/belltown/rules/game.ts'), { setOut, volunteers } = await import('/src/belltown/rules/trip.ts'), { WILDS } = await import('/src/belltown/rules/wilds.ts');
      window.__belltown.act(game => { const who = volunteers(game.town); return { ...depart(game, 'whisper', who), trip: { ...setOut(game.town, place, who, 41), room: WILDS[place].rooms.length - 1 } }; });
    }, place);
    for (let i = 0; i < 40 && !(await page.evaluate(() => window.__town.road().on)); i++) { await page.clock.runFor(20); await page.waitForTimeout(50); }
    const url = await page.evaluate(() => {
      const town = window.__town; for (let i = 0; i < 60; i++) town.update(0.05);
      // The place alone: no party, no foes.
      const { scene } = town.road(); for (const one of [...scene.children]) if (!['land', 'room'].includes(one.name) && !one.getObjectByProperty('isLight', true)) scene.remove(one);
      for (let i = 0; i < 4; i++) town.step(0.0001);
      const from = document.querySelector('canvas'), to = document.createElement('canvas'), tall = from.height * 0.58, wide = tall * 1.5; to.width = 300; to.height = 200;
      to.getContext('2d').drawImage(from, (from.width - wide) * 0.62, from.height * 0.06, wide, tall, 0, 0, 300, 200); return to.toDataURL('image/webp', 0.86);
    });
    await page.close(); return [place, url];
  }));
  for (const [place, url] of pictures) fs.writeFileSync(path.join(out, `place-${place}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  if (process.argv[2]) { const page = await browser.newPage({ viewport: { width: 920, height: 420 } }); await page.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${pictures.map(([, url]) => `<img src="${url}">`).join('')}</body>`); await page.screenshot({ path: process.argv[2] }); }
  await browser.close(); console.log(pictures.map(([place, url]) => `${place} ${url.length}`).join(' '));
})();
