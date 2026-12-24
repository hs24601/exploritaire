// Placeholder props drawn as SVG and rasterized once, so the page never pays for the paint filter.
// Replace any of these by dropping a painted file of the same name into public/assets/runtime/hollow/v1/.
const FILTER = `<filter id="p" x="-10%" y="-10%" width="120%" height="120%">
  <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>
  <feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="4" seed="9" result="w"/>
  <feColorMatrix in="w" type="matrix" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .8  1.3 0 0 0 -.72" result="wash"/>
  <feComposite in="wash" in2="d" operator="in" result="light"/>
  <feColorMatrix in="w" type="matrix" values="0 0 0 0 .12  0 0 0 0 .08  0 0 0 0 .18  0 1.3 0 0 -.68" result="wash2"/>
  <feComposite in="wash2" in2="d" operator="in" result="dark"/>
  <feMerge><feMergeNode in="d"/><feMergeNode in="light"/><feMergeNode in="dark"/></feMerge></filter>`;
const svg = (w, h, body, defs = '') => ({ w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${FILTER}${defs}</defs><g filter="url(#p)">${body}</g></svg>` });
const leaf = (x, y, len, angle, fill, wide = .34) => `<path transform="translate(${x} ${y}) rotate(${angle})" d="M0 0C${len * wide} ${-len * .3} ${len * wide} ${-len * .75} 0 ${-len}C${-len * wide} ${-len * .75} ${-len * wide} ${-len * .3} 0 0Z" fill="${fill}"/><path transform="translate(${x} ${y}) rotate(${angle})" d="M0 0L0 ${-len * .8}" stroke="#e9f0a8" stroke-opacity=".5" stroke-width="2.5" fill="none"/>`;
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join('');

const mound = (tone, wet) => svg(260, 120, `<ellipse cx="130" cy="78" rx="118" ry="34" fill="${tone}"/>
  ${many(4, i => `<path d="M${30 + i * 8} ${62 + i * 11}Q130 ${44 + i * 12} ${230 - i * 8} ${62 + i * 11}" stroke="${wet ? '#2b1a14' : '#6d4426'}" stroke-width="7" fill="none" stroke-linecap="round" opacity=".75"/>`)}
  ${wet ? many(6, i => `<ellipse cx="${50 + i * 32}" cy="${70 + (i % 3) * 10}" rx="9" ry="3" fill="#9cc7e6" opacity=".8"/>`) : ''}`);

const root = (d, w, tone = '#5a2a33') => `<path d="${d}" stroke="#24121f" stroke-width="${w + 7}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${tone}" stroke-width="${w}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="#b0525a" stroke-width="${w * .22}" fill="none" stroke-linecap="round" opacity=".7" transform="translate(${-w * .18} ${-w * .14})"/>`;
const eye = (x, y, r, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt})"><ellipse rx="${r * 1.9}" ry="${r * 1.5}" fill="#ff7a3c" opacity=".28"/><ellipse rx="${r}" ry="${r * .62}" fill="#ffd27a"/><ellipse rx="${r * .3}" ry="${r * .55}" fill="#5b1420"/></g>`;

module.exports = {
  'plot-dry': mound('#8f5e38', false),
  'plot-wet': mound('#54331f', true),
  sprout: svg(120, 110, leaf(60, 104, 62, -28, '#8fbf4d') + leaf(60, 104, 66, 26, '#74ab3f') + leaf(60, 104, 44, 2, '#a9d267')),
  'turnip-leaves': svg(150, 150, many(7, i => leaf(75, 142, 108 - Math.abs(i - 3) * 12, (i - 3) * 19, i % 2 ? '#5f9a3a' : '#7cb548', .22))),
  turnip: svg(170, 200, many(5, i => leaf(85, 92, 82 - Math.abs(i - 2) * 9, (i - 2) * 23, i % 2 ? '#5f9a3a' : '#7cb548', .24))
    + '<path d="M85 78C142 76 158 112 140 146C126 172 98 178 86 198C76 178 44 172 30 146C12 112 28 76 85 78Z" fill="#f6ead9"/><path d="M85 78C142 76 156 104 150 120C120 134 50 134 20 120C14 104 28 76 85 78Z" fill="#b65a93"/><path d="M42 96C34 104 34 114 38 122" stroke="#f2b8d8" stroke-width="7" fill="none" stroke-linecap="round"/>'),
  'pumpkin-leaves': svg(170, 130, many(5, i => leaf(85, 122, 88 - Math.abs(i - 2) * 6, (i - 2) * 32, i % 2 ? '#4f8a3f' : '#68a04a', .48)) + '<circle cx="62" cy="54" r="11" fill="#f0b33c"/><circle cx="118" cy="70" r="9" fill="#f0b33c"/>'),
  pumpkin: svg(200, 170, '<ellipse cx="60" cy="102" rx="46" ry="54" fill="#d9691f"/><ellipse cx="140" cy="102" rx="46" ry="54" fill="#cf5f1a"/><ellipse cx="100" cy="100" rx="42" ry="60" fill="#ee8a2f"/><path d="M78 56Q66 100 78 148M122 56Q134 100 122 148" stroke="#a74412" stroke-width="5" fill="none" opacity=".6"/><path d="M100 46Q96 22 116 12" stroke="#6b7a34" stroke-width="14" fill="none" stroke-linecap="round"/>' + leaf(112, 40, 52, 78, '#6da045', .4)),
  'starbloom-bud': svg(130, 150, '<path d="M65 144Q60 96 66 54" stroke="#6da045" stroke-width="8" fill="none"/>' + leaf(63, 116, 48, -62, '#74ab3f') + leaf(64, 104, 44, 60, '#8fbf4d') + '<path d="M66 60C46 48 50 24 66 12C82 24 86 48 66 60Z" fill="#f4d26a"/>'),
  stump: svg(170, 110, '<path d="M34 34L28 92Q84 110 142 92L136 34Z" fill="#8a5a37"/><path d="M28 92Q10 100 6 108M142 92Q160 98 166 106" stroke="#8a5a37" stroke-width="13" fill="none" stroke-linecap="round"/><ellipse cx="85" cy="34" rx="51" ry="19" fill="#e6b97c"/><ellipse cx="85" cy="34" rx="31" ry="11" fill="none" stroke="#b07a45" stroke-width="4"/><ellipse cx="85" cy="34" rx="13" ry="5" fill="none" stroke="#b07a45" stroke-width="4"/>'),
  boulder: svg(220, 190, '<path d="M20 170L10 112L46 54L104 20L168 40L208 98L204 168Q110 192 20 170Z" fill="#8f94a6"/><path d="M46 54L104 20L168 40L132 84L70 92Z" fill="#c3c6d0"/><path d="M168 40L208 98L204 168L150 160L132 84Z" fill="#6e7389"/><path d="M70 92L60 166M132 84L70 92" stroke="#555a70" stroke-width="4" fill="none"/>'),
  rubble: svg(200, 90, '<path d="M10 82L24 48L56 40L78 80Z" fill="#9a9fb0"/><path d="M72 82L92 34L130 30L146 82Z" fill="#7d8297"/><path d="M138 82L152 54L180 56L192 82Z" fill="#a9adbb"/>'),
  pot: svg(170, 190, '<path d="M50 38C6 70 8 150 48 178Q86 190 122 178C162 150 164 70 120 38Z" fill="#a9623c"/><path d="M22 104Q86 128 148 104" stroke="#f0c98a" stroke-width="9" fill="none"/><path d="M26 126l14 12 14-10 14 14 16-12 16 12 14-12 14 8 14-12" stroke="#f0c98a" stroke-width="5" fill="none"/><ellipse cx="85" cy="38" rx="42" ry="14" fill="#5a3022"/><ellipse cx="85" cy="33" rx="46" ry="13" fill="none" stroke="#c47c50" stroke-width="9"/>'),
  shards: svg(170, 80, '<path d="M8 74L30 38L62 72Z" fill="#a9623c"/><path d="M58 76L84 30L112 74Z" fill="#8c4d2e"/><path d="M108 74L138 44L164 74Z" fill="#b9714a"/>'),
  ember: svg(120, 140, '<path d="M60 8C92 44 108 66 102 96C96 124 80 134 60 134C38 134 20 122 18 94C16 72 34 60 40 40C48 52 50 58 54 62C62 46 64 28 60 8Z" fill="#e8562a"/><path d="M62 56C82 78 86 92 80 108C76 120 68 124 60 124C48 124 38 116 38 100C38 88 48 82 52 70C58 78 60 72 62 56Z" fill="#ffc24a"/><path d="M60 92C68 102 70 108 66 114C62 120 54 118 52 110C50 104 56 100 60 92Z" fill="#fff1c0"/>'),
  seed: svg(120, 130, '<path d="M60 10C96 34 104 84 78 112Q60 126 42 112C16 84 24 34 60 10Z" fill="#7d5a9c"/><path d="M60 24C80 46 86 80 70 102" stroke="#d9b8ee" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M60 44l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1Z" fill="#ffe08a"/>'),
  khadling: svg(300, 250, root('M150 170Q90 120 40 160Q16 196 30 232', 22) + root('M150 170Q210 118 262 158Q288 192 270 234', 22) + root('M150 180Q120 210 96 238', 20) + root('M150 180Q184 214 206 238', 20)
    + root('M150 150Q132 80 88 44', 16, '#74323c') + root('M156 150Q176 76 222 36', 16, '#74323c')
    + '<path d="M150 74C204 74 222 122 212 162C202 204 98 204 88 162C78 122 96 74 150 74Z" fill="#24121f"/><path d="M150 84C194 84 210 124 202 156C194 192 106 192 98 156C90 124 106 84 150 84Z" fill="#5a2a33"/>' + eye(126, 134, 15, 12) + eye(176, 134, 15, -12)),
  khadroot: svg(520, 380, root('M260 250Q150 160 70 210Q14 258 34 360', 36) + root('M260 250Q380 150 456 212Q510 258 486 362', 36) + root('M250 262Q190 300 150 366', 32) + root('M272 262Q336 306 366 366', 32) + root('M258 270Q256 320 262 368', 30)
    + root('M240 160Q190 70 110 40', 24, '#74323c') + root('M282 160Q330 62 420 30', 24, '#74323c') + root('M258 150Q250 80 280 16', 22, '#74323c') + root('M110 40Q82 34 66 56', 12, '#8a3b44') + root('M420 30Q452 26 462 52', 12, '#8a3b44')
    + '<path d="M260 104C352 104 384 180 368 246C350 316 170 316 152 246C136 180 168 104 260 104Z" fill="#24121f"/><path d="M260 118C338 118 368 184 354 238C338 298 182 298 166 238C152 184 182 118 260 118Z" fill="#5a2a33"/><path d="M206 256Q260 292 314 256" stroke="#24121f" stroke-width="11" fill="none" stroke-linecap="round"/>' + eye(214, 198, 25, 14) + eye(308, 198, 25, -14) + eye(261, 158, 15, 0)),
  oldroot: svg(1100, 420, many(7, i => root(`M${550 + (i - 3) * 60} 150Q${550 + (i - 3) * 130} ${210 + Math.abs(i - 3) * 6} ${80 + i * 157} ${404}`, 44 - Math.abs(i - 3) * 3)) + many(6, i => root(`M${550 + (i - 2.5) * 70} 130Q${550 + (i - 2.5) * 140} 60 ${550 + (i - 2.5) * 200} 6`, 30, '#74323c'))
    + '<path d="M550 30C730 30 800 110 776 200C748 296 352 296 324 200C300 110 370 30 550 30Z" fill="#24121f"/><path d="M550 48C706 48 776 116 754 190C730 270 370 270 346 190C324 116 394 48 550 48Z" fill="#5a2a33"/><path d="M430 206Q550 262 670 206" stroke="#24121f" stroke-width="16" fill="none" stroke-linecap="round"/><ellipse cx="550" cy="104" rx="34" ry="26" fill="#ffb347" opacity=".45"/>' + eye(452, 144, 36, 12) + eye(648, 144, 36, -12) + eye(550, 104, 20)),
  bind: svg(130, 170, root('M18 -10Q40 60 100 74Q132 86 96 112Q30 130 28 180', 15) + root('M112 -10Q92 40 34 62Q0 80 34 104Q104 124 104 180', 13, '#74323c')),
};
