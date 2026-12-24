// Placeholder tools, animals and finds, drawn as SVG and rasterized once by tools/furrow-art/props.cjs.
//   node tools/furrow-art/props.cjs
// Replace any of these by dropping a painted file of the same name into public/assets/runtime/furrow/v1/.
const fs = require('fs'), path = require('path');
const OUT = path.resolve(__dirname, '../../public/assets/runtime/furrow/v1');
const PAINT = `<filter id="p" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="3" seed="4" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feTurbulence type="fractalNoise" baseFrequency=".014 .022" numOctaves="4" seed="9" result="w"/>
  <feColorMatrix in="w" type="matrix" values="0 0 0 0 1  0 0 0 0 .96  0 0 0 0 .84  1.3 0 0 0 -.74" result="wash"/><feComposite in="wash" in2="d" operator="in" result="light"/>
  <feColorMatrix in="w" type="matrix" values="0 0 0 0 .16  0 0 0 0 .1  0 0 0 0 .2  0 1.3 0 0 -.7" result="wash2"/><feComposite in="wash2" in2="d" operator="in" result="dark"/>
  <feMerge><feMergeNode in="d"/><feMergeNode in="light"/><feMergeNode in="dark"/></feMerge></filter>`;
const svg = (w, h, body) => ({ w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${PAINT}</defs><g filter="url(#p)" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>` });
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join('');
const shaft = (x0, y0, x1, y1, w = 14) => `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#5e3a22" stroke-width="${w + 5}"/><path d="M${x0} ${y0}L${x1} ${y1}" stroke="#b9824d" stroke-width="${w}"/>`;
const steel = 'fill="#aab7c4" stroke="#4d5a6b" stroke-width="5"';
const fishy = (body, fin, belly, w = 200, h = 110) => svg(w, h, `<path d="M${w * .74} ${h * .5}L${w * .97} ${h * .16}Q${w * .9} ${h * .5} ${w * .97} ${h * .84}Z" fill="${fin}" stroke="#26364a" stroke-width="4"/><path d="M${w * .36} ${h * .22}Q${w * .5} ${h * .0} ${w * .62} ${h * .26}Z" fill="${fin}" stroke="#26364a" stroke-width="4"/>
  <path d="M${w * .04} ${h * .54}Q${w * .3} ${h * .04} ${w * .78} ${h * .5}Q${w * .34} ${h * 1.06} ${w * .04} ${h * .54}Z" fill="${body}" stroke="#26364a" stroke-width="5"/><path d="M${w * .1} ${h * .62}Q${w * .34} ${h * .98} ${w * .7} ${h * .56}Q${w * .36} ${h * .7} ${w * .1} ${h * .62}Z" fill="${belly}"/>
  <circle cx="${w * .19}" cy="${h * .46}" r="${h * .07}" fill="#fff8e0"/><circle cx="${w * .185}" cy="${h * .46}" r="${h * .038}" fill="#1c2230"/><path d="M${w * .3} ${h * .34}Q${w * .36} ${h * .52} ${w * .3} ${h * .7}" stroke="#26364a" stroke-width="4" fill="none" opacity=".6"/>`);
const hen = peck => svg(170, 160, `<path d="M66 122L62 150M92 122L94 150M54 152L70 150M86 152L102 150" stroke="#d9862c" stroke-width="6" fill="none"/>
  <path d="M20 46Q4 34 14 22Q34 24 44 52Q62 72 88 62Q112 52 118 ${peck ? 78 : 40}L140 ${peck ? 92 : 44}Q148 104 122 118Q84 136 48 118Q16 98 20 46Z" fill="#f4e7cf" stroke="#7b5b42" stroke-width="5"/><path d="M52 78Q82 70 104 88Q84 112 56 102Z" fill="#d9b98c"/>
  <g transform="translate(${peck ? 134 : 122} ${peck ? 104 : 34}) rotate(${peck ? 62 : 0})"><circle r="23" fill="#f4e7cf" stroke="#7b5b42" stroke-width="5"/><path d="M-14 -18Q-10 -36 0 -24Q6 -38 12 -20Q4 -14 -14 -18Z" fill="#cf4333"/><path d="M20 -4L38 4L20 9Z" fill="#eda235"/><path d="M14 12Q18 26 10 26Q6 20 8 12Z" fill="#cf4333"/><circle cx="7" cy="-4" r="4" fill="#2a1d1a"/></g>`);

const PROPS = {
  hoe: svg(170, 170, shaft(28, 146, 128, 40) + `<path d="M108 22L150 60L124 78L92 44Z" ${steel}/>`),
  axe: svg(170, 170, shaft(36, 150, 112, 38) + `<path d="M84 34Q116 4 150 22Q156 60 124 84Q112 60 84 34Z" ${steel}/><path d="M150 22Q156 60 124 84" stroke="#eef4f8" stroke-width="6" fill="none"/>`),
  pickaxe: svg(170, 170, shaft(34, 150, 112, 48) + `<path d="M40 40Q98 4 142 92Q120 58 100 50Q74 32 40 40Z" ${steel}/>`),
  hammer: svg(170, 170, shaft(36, 148, 104, 64) + `<path d="M68 38L104 14L150 66L118 92Z" ${steel}/>`),
  can: svg(180, 160, `<path d="M116 66Q176 40 166 108" stroke="#3c5f7a" stroke-width="12" fill="none"/><path d="M58 92L16 52L30 40L70 72Z" fill="#6c9ab8" stroke="#34526a" stroke-width="5"/><path d="M4 50L32 26L38 44L18 62Z" fill="#86b1cc" stroke="#34526a" stroke-width="5"/><path d="M52 58H134L142 146H50Z" fill="#6c9ab8" stroke="#34526a" stroke-width="6"/><ellipse cx="93" cy="58" rx="41" ry="12" fill="#3a5c74"/><path d="M66 84V134" stroke="#c3def0" stroke-width="7" opacity=".8"/>`),
  rod: svg(180, 180, `<path d="M22 164L60 118L160 14" stroke="#5e3a22" stroke-width="13" fill="none"/><path d="M22 164L60 118L160 14" stroke="#c08a50" stroke-width="7" fill="none"/><circle cx="62" cy="124" r="13" fill="#8d9aab" stroke="#3d4858" stroke-width="5"/><path d="M160 14Q172 66 150 104" stroke="#eef4f8" stroke-width="3" fill="none"/><circle cx="150" cy="112" r="11" fill="#d94a36" stroke="#7a2116" stroke-width="4"/>`),
  basket: svg(180, 160, `<path d="M36 74Q90 -34 144 74" stroke="#7d5230" stroke-width="12" fill="none"/><path d="M18 72H162L144 146H36Z" fill="#c99455" stroke="#6b4424" stroke-width="6"/>${many(3, i => `<path d="M${24 + i * 4} ${90 + i * 18}H${156 - i * 4}" stroke="#8a5a30" stroke-width="5"/>`)}${many(5, i => `<path d="M${46 + i * 22} 76L${50 + i * 20} 144" stroke="#8a5a30" stroke-width="4"/>`)}`),
  packet: svg(140, 170, `<path d="M20 22H120L126 156H14Z" fill="#f1e3c0" stroke="#7a5c38" stroke-width="6"/><path d="M20 22H120L121 50H19Z" fill="#7fae49"/><path d="M70 136Q68 104 70 88M70 104Q46 96 42 74Q66 74 70 104M70 96Q92 90 98 66Q74 68 70 96" stroke="#4b7a2c" stroke-width="6" fill="#8cc152"/>`),
  boots: svg(170, 160, `<path d="M26 20H72L76 84Q112 92 116 122H28Z" fill="#a4683c" stroke="#58331b" stroke-width="6"/><path d="M24 122H118V138H24Z" fill="#58331b"/><path d="M24 38H74" stroke="#e0b07c" stroke-width="8"/><path d="M128 60l22 -4M132 86l26 0M130 110l22 6" stroke="#fff3cf" stroke-width="7"/>`),
  coin: svg(130, 130, `<circle cx="65" cy="65" r="54" fill="#f0b832" stroke="#93610f" stroke-width="7"/><circle cx="65" cy="65" r="38" fill="none" stroke="#c98a1c" stroke-width="5"/><path d="M65 40C80 58 88 66 78 80Q66 92 52 80C42 66 50 58 65 40Z" fill="#c98a1c"/>`),
  heart: svg(130, 120, `<path d="M65 110C14 74 6 46 20 26C34 8 58 14 65 34C72 14 96 8 110 26C124 46 116 74 65 110Z" fill="#dd5574" stroke="#8b2442" stroke-width="6"/>`),
  moon: svg(130, 130, `<path d="M92 110A54 54 0 1 1 74 12A44 44 0 0 0 92 110Z" fill="#f6e7a6" stroke="#8f7a3a" stroke-width="6"/>`),
  ribbon: svg(150, 180, `<path d="M52 96L34 172L62 156L76 176L82 104M98 96L116 172L88 156L74 176L68 104" fill="#c94c3c" stroke="#7a2116" stroke-width="5"/><circle cx="75" cy="64" r="52" fill="#e9a92f" stroke="#8a5a10" stroke-width="7"/><path d="M75 30l10 22 24 3-18 16 5 24-21-12-21 12 5-24-18-16 24-3Z" fill="#fff3cf"/>`),
  egg: svg(110, 130, `<path d="M55 10C86 10 102 62 98 86Q90 120 55 120Q20 120 12 86C8 62 24 10 55 10Z" fill="#f7ead2" stroke="#a5835a" stroke-width="6"/><path d="M36 44Q28 62 30 78" stroke="#fffdf4" stroke-width="8" fill="none"/>`),
  flower: svg(130, 150, `<path d="M65 142Q58 104 66 72" stroke="#5c8f38" stroke-width="8" fill="none"/><path d="M62 118Q32 112 26 90Q54 88 62 118Z" fill="#7cb04a"/>${many(6, i => `<ellipse cx="65" cy="26" rx="15" ry="23" transform="rotate(${i * 60} 65 52)" fill="${i % 2 ? '#9d86d8' : '#b7a2e6'}" stroke="#5e4a96" stroke-width="3"/>`)}<circle cx="65" cy="52" r="13" fill="#f3c644" stroke="#9c6c12" stroke-width="4"/>`),
  gem: svg(140, 130, `<path d="M30 40L52 14H92L112 40L70 118Z" fill="#7fd0c4" stroke="#20655f" stroke-width="6"/><path d="M30 40H112M52 14L58 40L70 118L86 40L92 14" stroke="#d9fff6" stroke-width="5" fill="none"/>`),
  minnow: fishy('#8fb7c4', '#5f8ea0', '#e6f1ee', 170, 90), perch: fishy('#93a94b', '#d97f34', '#f1e7b6'), moonfish: fishy('#7b6fc4', '#c9b8f2', '#f4eec2', 210, 130),
  hen: hen(false), 'hen-peck': hen(true),
  weeds: svg(200, 120, many(9, i => `<path d="M${28 + i * 18} 112Q${22 + i * 18 + (i % 3 - 1) * 14} ${66 - (i % 2) * 20} ${26 + i * 18 + (i % 3 - 1) * 26} ${40 - (i % 2) * 24}" stroke="${i % 2 ? '#6b9440' : '#86ad4d'}" stroke-width="11" fill="none"/>`) + `<circle cx="66" cy="34" r="10" fill="#f0d877"/><circle cx="140" cy="28" r="9" fill="#e9e3f4"/>`),
  site: svg(300, 220, `<path d="M34 200V48M266 200V48M34 60H266M34 128H266" stroke="#5e3a22" stroke-width="18" fill="none"/><path d="M34 200V48M266 200V48M34 60H266M34 128H266M40 194L258 66" stroke="#c9935a" stroke-width="11" fill="none"/><path d="M84 204H216L204 172H98Z" fill="#a96f3e" stroke="#5e3a22" stroke-width="6"/><path d="M92 188H210" stroke="#5e3a22" stroke-width="4"/>`),
  bobber: svg(80, 90, `<path d="M40 34V6" stroke="#5e3a22" stroke-width="6"/><circle cx="40" cy="54" r="27" fill="#f7efe0" stroke="#7a2116" stroke-width="5"/><path d="M13 54A27 27 0 0 1 67 54Z" fill="#d94a36"/>`),
  coop: svg(320, 270, `<path d="M58 112H262V252H58Z" fill="#c98a55" stroke="#5e3420" stroke-width="7"/>${many(5, i => `<path d="M${92 + i * 34} 114V250" stroke="#94592f" stroke-width="5"/>`)}<path d="M28 122L160 20L292 122Z" fill="#b84f3c" stroke="#5e2018" stroke-width="8"/>${many(3, i => `<path d="M${76 + i * -14} ${88 + i * 11}H${244 + i * 14}" stroke="#8b3428" stroke-width="5"/>`)}<path d="M126 252V186Q160 150 194 186V252Z" fill="#3d2620" stroke="#5e3420" stroke-width="7"/><circle cx="160" cy="86" r="16" fill="#f7e6b8" stroke="#5e2018" stroke-width="6"/>`),
  reeds: svg(170, 190, many(6, i => `<path d="M${34 + i * 21} 186Q${30 + i * 21} 110 ${20 + i * 26} ${50 + (i % 3) * 22}" stroke="${i % 2 ? '#5f8a3e' : '#7ba74c'}" stroke-width="8" fill="none"/>`) + many(3, i => `<ellipse cx="${30 + i * 50}" cy="${46 + (i % 2) * 26}" rx="9" ry="25" fill="#8a5630"/>`)),
  lily: svg(170, 80, `<ellipse cx="62" cy="48" rx="54" ry="24" fill="#5f9a4a"/><path d="M62 48L118 34L116 60Z" fill="#3f7f96"/><ellipse cx="130" cy="30" rx="30" ry="13" fill="#7cb458"/><path d="M44 40q10 -26 20 0q12 -20 14 4q-16 12 -34 -4Z" fill="#f6d9e6"/>`),
};

(async () => {
  const { chromium } = require('playwright');
  const executablePath = process.env.PW_CHROMIUM || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  const page = await browser.newPage();
  for (const [name, prop] of Object.entries(PROPS)) {
    const url = await page.evaluate(async ([src, w, h]) => {
      const img = new Image(); img.src = src; await img.decode();
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      out.getContext('2d').drawImage(img, 0, 0, w, h);
      return out.toDataURL('image/webp', 0.88);
    }, [`data:image/svg+xml;base64,${Buffer.from(prop.svg).toString('base64')}`, prop.w, prop.h]);
    fs.writeFileSync(path.join(OUT, `${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close();
  console.log(Object.keys(PROPS).length, 'props');
})();
