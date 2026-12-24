// Builds the small image set for hollow.html: trimmed, downsized copies of approved art, plus drawn placeholder props.
//   node tools/hollow-art.cjs
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const PROPS = require('./hollow-art/props.cjs');
const RT = path.resolve(__dirname, '../public/assets/runtime');
const OUT = path.join(RT, 'hollow/v1');
// name: [source, longest side in px, crop as fractions of the trimmed art (x, y, size) for round portraits]
const COPIES = {
  'hero-stand': ['kin/hero/portraits/organic-bobtail/hero-watercolor-v6-organic-bobtail.png', 420],
  'mochi-stand': ['kin/mochi/portraits/light-wash/mochi-watercolor-v3-light-washes.png', 420],
  'banks-stand': ['kin/banks/portraits/keru-card/banks-keru-subject-watercolor-v3.png', 420],
  'dem-stand': ['kin/dem/portraits/dem-partycomp.png', 420],
  'riv-stand': ['keru/riv/riv-watercolor-v2.png', 420],
  'cir-stand': ['keru/cir/cir-phoenix-storybook-v3.png', 420],
  'hero-face': ['kin/hero/expressions/emojis/open-eyed/hero_emoji_happy.png', 200],
  'mochi-face': ['village/kin/v1/kin-mochi-portrait-v1.png', 200],
  'banks-face': ['village/kin/v1/kin-banks-portrait-v1.png', 200],
  'cir-face': ['village/kin/v1/kin-cir-portrait-v1.png', 200],
  'dem-face': ['kin/dem/portraits/dem-partycomp.png', 200, [0.2, 0, 0.66]],
  'riv-face': ['keru/riv/riv-watercolor-v2.png', 200, [0.56, 0, 0.44]],
  slime: ['labs/forest-props/slime-view-0.png', 340],
  haven: ['environment/watercolor/v1/curious-sapling-sprite-v1.png', 620],
  pine: ['environment/watercolor/v1/pine-sprite-v1.png', 420],
  woods: ['environment/watercolor/v1/woods-cluster-sprite-v1.png', 520],
  cave: ['environment/watercolor/v1/hero-den-front-quarter-v1.png', 560],
  bush: ['environment/watercolor/v1/berry-patch-sprite-empty-v1.png', 300],
  'bush-ripe': ['environment/watercolor/v1/berry-patch-sprite-v2.png', 300],
  ridge: ['environment/watercolor/v1/mountain-ridge-sprite-v1.png', 1100],
  deep: ['environment/watercolor/v1/den-interior-backdrop-v1.png', 1536],
  soil: ['environment/watercolor/v1/dirt-ground-v1.png', 512],
  gate: ['village/buildings/v1/gate-v1@2x.png', 320],
  quarry: ['village/features/v1/feature-quarry-v1-deep.png', 420],
  berry: ['village/cards/v1/card-glyph-berry-v1.png', 96],
  wood: ['village/cards/v1/card-glyph-lumber-v1.png', 96],
  stone: ['village/cards/v1/card-glyph-stone-v1.png', 96],
  starbloom: ['village/hud/v1/hud-icon-appeal-v1.png', 96],
};
for (const id of ['bench', 'burrow', 'campfire', 'lantern-lit', 'leanto', 'rack', 'stall', 'well', 'woodshed']) COPIES[`b-${id.replace('-lit', '')}`] = [`village/buildings/v1/building-${id}-v1@2x.png`, 300];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  const page = await browser.newPage();
  const bake = (src, longest, crop, trim) => page.evaluate(async ([src, longest, crop, trim]) => {
    const img = new Image(); img.src = src; await img.decode();
    const work = document.createElement('canvas'); work.width = img.width; work.height = img.height;
    const ctx = work.getContext('2d', { willReadFrequently: true }); ctx.drawImage(img, 0, 0);
    let box = [0, 0, img.width, img.height];
    if (trim) {
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      let [l, t, r, b] = [img.width, img.height, 0, 0];
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (data[(y * img.width + x) * 4 + 3] > 12) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
      box = [l, t, r - l + 1, b - t + 1];
    }
    if (crop) { const side = Math.min(box[2], box[3]) * crop[2] * (Math.max(box[2], box[3]) / Math.min(box[2], box[3])); box = [box[0] + box[2] * crop[0], box[1] + box[3] * crop[1], side, side]; }
    const scale = Math.min(1, longest / Math.max(box[2], box[3]));
    const out = document.createElement('canvas'); out.width = Math.round(box[2] * scale); out.height = Math.round(box[3] * scale);
    const to = out.getContext('2d'); to.imageSmoothingQuality = 'high'; to.drawImage(work, ...box, 0, 0, out.width, out.height);
    return { url: out.toDataURL('image/webp', 0.86), w: out.width, h: out.height };
  }, [src, longest, crop, trim]);
  const manifest = {};
  const save = (name, baked, from) => { fs.writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(baked.url.split(',')[1], 'base64')); manifest[name] = { from, w: baked.w, h: baked.h }; };
  for (const [name, [from, longest, crop]] of Object.entries(COPIES)) {
    if (only.length && !only.includes(name)) continue;
    const data = `data:image/png;base64,${fs.readFileSync(path.join(RT, from)).toString('base64')}`;
    save(name, await bake(data, longest, crop, !['deep', 'soil'].includes(name)), from);
  }
  for (const [name, prop] of Object.entries(PROPS)) {
    if (only.length && !only.includes(name)) continue;
    save(name, await bake(`data:image/svg+xml;base64,${Buffer.from(prop.svg).toString('base64')}`, Math.max(prop.w, prop.h), undefined, false), 'drawn placeholder (tools/hollow-art/props.cjs)');
  }
  const file = path.join(OUT, 'manifest.json');
  const before = only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  fs.writeFileSync(file, `${JSON.stringify({ ...before, ...manifest }, null, 1)}\n`);
  await browser.close();
  console.log(Object.keys(manifest).length, 'images');
})();
