// Generates the static, self-animating SVGs in ../../assets: hero, quote and connect cards.
// Run with `npm run assets` after changing this file. Output is deterministic.
import { mkdir, writeFile } from 'node:fs/promises';
import { siGithub } from 'simple-icons';
import { COLOR, FONT, esc, r1, seededRandom, svgDocument } from '../lib/svg.js';

const OUT = new URL('../../assets/', import.meta.url);
const MOTION = (rules) => `@media (prefers-reduced-motion:no-preference){${rules}}`;

// ---------------------------------------------------------------- hero (896 x 250)

const HERO_W = 896;
const HERO_H = 250;
const GALAXY = { x: 716, y: 116, radius: 112, tilt: -22, squash: 0.45 };

/** Background stars. Stars behind the text block stay dim and still. */
function heroStars(rand) {
  const sizes = [0.4, 0.4, 0.6, 0.6, 0.9, 0.9, 1.3, 1.7, 2.1];
  const out = [];
  for (let i = 0; i < 150 && out.length < 118; i++) {
    const x = r1(6 + rand() * (HERO_W - 12));
    const y = r1(6 + rand() * (HERO_H - 12));
    const dx = (x - GALAXY.x) / 150;
    const dy = (y - GALAXY.y) / 70;
    if (dx * dx + dy * dy < 1) continue; // keep the galaxy clean
    const behindText = x < 600 && y > 50 && y < 214;
    const r = behindText ? Math.min(sizes[Math.floor(rand() * 6)], 0.9) : sizes[Math.floor(rand() * sizes.length)];
    const fill = rand() < 0.2 ? '#bae6fd' : rand() < 0.1 ? '#fde68a' : '#f8fafc';
    const twinkle = !behindText && out.length % 3 === 0;
    const opacity = behindText ? 0.18 + rand() * 0.17 : 0.4 + rand() * 0.45;
    const cls = twinkle ? ` class="${r >= 1.3 ? 'hx-tl' : r >= 0.9 ? 'hx-tm' : 'hx-ts'} hx-d${out.length % 6}"` : '';
    out.push(`<circle${cls} cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${r1(opacity * 100) / 100}"/>`);
  }
  return out.join('');
}

/** Four-point sparkle centred on the origin. */
const sparklePath = (s) => {
  const k = r1(s * 0.2);
  return `M0 ${-s}Q${k} ${-k} ${s} 0Q${k} ${k} 0 ${s}Q${-k} ${k} ${-s} 0Q${-k} ${-k} 0 ${-s}Z`;
};

/** Spiral galaxy dots, grouped by colour and opacity so each dot is a bare <circle>. */
function galaxyDots(rand) {
  const palette = [
    [0.1, '#fef3c7'],
    [0.22, '#fcd34d'],
    [0.38, '#5eead4'],
    [0.6, '#2dd4bf'],
    [0.8, '#818cf8'],
    [Infinity, '#6366f1'],
  ];
  const groups = new Map();
  const add = (fill, opacity, dot) => {
    const key = `${fill}|${opacity}`;
    groups.set(key, (groups.get(key) ?? '') + dot);
  };
  for (let i = 0; i < 760; i++) {
    const dust = i % 7 === 0; // faint dust between the arms
    const t = Math.pow(rand(), 1.25);
    const angle = dust ? rand() * Math.PI * 2 : (i % 2) * Math.PI + 4.3 * t + (rand() - 0.5) * (0.95 - 0.6 * t);
    const radius = GALAXY.radius * t + (rand() - 0.5) * 8;
    const fill = palette.find(([limit]) => t < limit)[1];
    const raw = (dust ? 0.35 : 1) * (1 - 0.5 * t) * (0.55 + 0.45 * rand());
    const opacity = Math.max(0.2, Math.round(raw * 5) / 5);
    const r = r1((t < 0.15 ? 1.3 : 0.8) + rand() * 0.8);
    add(fill, opacity, `<circle cx="${r1(radius * Math.cos(angle))}" cy="${r1(radius * Math.sin(angle))}" r="${r}"/>`);
  }
  const haze = [];
  for (let i = 0; i < 26; i++) {
    const t = 0.18 + (i / 26) * 0.75;
    const angle = (i % 2) * Math.PI + 4.3 * t;
    const radius = GALAXY.radius * t;
    const fill = t < 0.55 ? '#2dd4bf' : '#818cf8';
    haze.push(`<circle cx="${r1(radius * Math.cos(angle))}" cy="${r1(radius * Math.sin(angle))}" r="${r1(12 + t * 10)}" fill="${fill}" opacity=".06"/>`);
  }
  const dots = [...groups].map(([key, body]) => {
    const [fill, opacity] = key.split('|');
    return `<g fill="${fill}" opacity="${opacity}">${body}</g>`;
  });
  return haze.join('') + dots.join('');
}

const HERO_STYLE = [
  `.hx-name{font:700 54px ${FONT.sans};fill:#f8fafc}`,
  `.hx-sub{font:400 19px ${FONT.sans};fill:#a5b4fc}`,
  `.hx-meta{font:400 14px ${FONT.mono};fill:${COLOR.skyLight}}`,
  '@keyframes hx-spin{from{transform:rotate(0)}to{transform:rotate(-360deg)}}',
  '@keyframes hx-breathe{0%,100%{opacity:.75}50%{opacity:1}}',
  '@keyframes hx-twinkle{0%,100%{opacity:1}50%{opacity:.35}}',
  '@keyframes hx-sparkle{0%,100%{transform:scale(.85);opacity:.6}50%{transform:scale(1.15);opacity:1}}',
  '@keyframes hx-float{0%,100%{transform:translateY(-3px)}50%{transform:translateY(3px)}}',
  '@keyframes hx-up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
  // The comet crosses in the first 2.5s of a 16s loop and is invisible for the rest.
  '@keyframes hx-comet{0%{opacity:0;transform:translate(0,0);animation-timing-function:cubic-bezier(.2,.6,.35,1)}' +
    '1.5%{opacity:1}11%{opacity:.9}15.6%,100%{opacity:0;transform:translate(-180px,51px)}}',
  MOTION(
    [
      '.hx-spin{animation:hx-spin 140s linear infinite}',
      '.hx-core{animation:hx-breathe 6s ease-in-out infinite}',
      '.hx-tl{animation:hx-twinkle 3s ease-in-out infinite}',
      '.hx-tm{animation:hx-twinkle 5s ease-in-out infinite}',
      '.hx-ts{animation:hx-twinkle 7s ease-in-out infinite}',
      ...[0, 1, 2, 3, 4, 5].map((i) => `.hx-d${i}{animation-delay:-${r1(i * 1.13)}s}`),
      '.hx-sp{animation:hx-sparkle 5s ease-in-out infinite}',
      '.hx-sp2{animation-duration:4s;animation-delay:-1.4s}',
      '.hx-sp3{animation-duration:6s;animation-delay:-3.1s}',
      '.hx-sp4{animation-duration:4.6s;animation-delay:-2.2s}',
      '.hx-f1{animation:hx-float 8s ease-in-out infinite}',
      '.hx-f2{animation:hx-float 10s ease-in-out -4s infinite}',
      '.hx-comet{animation:hx-comet 16s linear 3s infinite both}',
      '.hx-in1,.hx-in2,.hx-in3{animation:hx-up .8s ease-out both}',
      '.hx-in2{animation-delay:.3s}',
      '.hx-in3{animation-delay:.6s}',
    ].join(''),
  ),
].join('\n');

const HERO_DEFS = [
  '<linearGradient id="hx-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a1024"/><stop offset=".55" stop-color="#111a3a"/><stop offset="1" stop-color="#1e1b4b"/></linearGradient>',
  '<radialGradient id="hx-neb-a"><stop offset="0" stop-color="#6366f1" stop-opacity=".3"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="hx-neb-b"><stop offset="0" stop-color="#22d3ee" stop-opacity=".16"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="hx-halo"><stop offset="0" stop-color="#818cf8" stop-opacity=".22"/><stop offset="1" stop-color="#818cf8" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="hx-core"><stop offset="0" stop-color="#fffbeb"/><stop offset=".35" stop-color="#fcd34d" stop-opacity=".85"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient>',
  '<radialGradient id="hx-teal" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#99f6e4"/><stop offset=".5" stop-color="#14b8a6"/><stop offset="1" stop-color="#134e4a"/></radialGradient>',
  '<radialGradient id="hx-amber" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fde68a"/><stop offset=".55" stop-color="#f59e0b"/><stop offset="1" stop-color="#78350f"/></radialGradient>',
  '<linearGradient id="hx-tail" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="58" y2="-16.4"><stop offset="0" stop-color="#f8fafc"/><stop offset="1" stop-color="#7dd3fc" stop-opacity="0"/></linearGradient>',
  '<pattern id="hx-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#ffffff" opacity=".05"/></pattern>',
  `<clipPath id="hx-card"><rect width="${HERO_W}" height="${HERO_H}" rx="12"/></clipPath>`,
].join('');

function hero() {
  const rand = seededRandom(7);
  const sparkles = [
    [640, 40, 6, '#f8fafc', ''],
    [848, 134, 8.5, '#e0f2fe', ' hx-sp2'],
    [780, 216, 5.5, '#fef3c7', ' hx-sp3'],
    [606, 118, 4.5, '#bae6fd', ' hx-sp4'],
  ]
    .map(([x, y, s, fill, extra]) => `<g transform="translate(${x} ${y})"><path class="hx-sp${extra}" d="${sparklePath(s)}" fill="${fill}"/></g>`)
    .join('');
  const { x: gx, y: gy, tilt, squash } = GALAXY;
  const body = `<g clip-path="url(#hx-card)">
<rect width="${HERO_W}" height="${HERO_H}" fill="url(#hx-bg)"/>
<rect width="${HERO_W}" height="${HERO_H}" fill="url(#hx-grid)"/>
<ellipse cx="770" cy="10" rx="320" ry="170" fill="url(#hx-neb-a)"/>
<ellipse cx="840" cy="250" rx="280" ry="130" fill="url(#hx-neb-b)"/>
${heroStars(rand)}
<ellipse cx="${gx}" cy="${gy}" rx="168" ry="76" transform="rotate(${tilt} ${gx} ${gy})" fill="url(#hx-halo)"/>
<g transform="translate(${gx} ${gy}) rotate(${tilt}) scale(1 ${squash})"><g class="hx-spin">${galaxyDots(rand)}</g></g>
<ellipse class="hx-core" cx="${gx}" cy="${gy}" rx="34" ry="16" transform="rotate(${tilt} ${gx} ${gy})" fill="url(#hx-core)"/>
<circle cx="${gx}" cy="${gy}" r="2.6" fill="#fffbeb"/>
<g transform="translate(858 50)"><g class="hx-f1"><circle r="9" fill="url(#hx-teal)"/><path d="M-6.5 -3.5Q0 -6 6.5 -3.5" stroke="#ccfbf1" stroke-opacity=".35"/></g></g>
<g transform="translate(612 196)"><g class="hx-f2"><circle r="5.5" fill="url(#hx-amber)"/></g></g>
${sparkles}
<g transform="translate(664 20)"><g class="hx-comet" transform="translate(-60 17)" opacity=".9"><line x2="58" y2="-16.4" stroke="url(#hx-tail)" stroke-width="1.6" stroke-linecap="round"/><circle r="1.8" fill="#f8fafc"/></g></g>
<g class="hx-in1"><text class="hx-name" x="48" y="106">Asadullah Nasir</text><rect x="48" y="122" width="56" height="3" rx="1.5" fill="${COLOR.sky}"/></g>
<text class="hx-sub hx-in2" x="48" y="162">Software Engineer&#160;&#160;<tspan fill="${COLOR.indigo}">|</tspan>&#160;&#160;Problem Solver</text>
<text class="hx-meta hx-in3" x="48" y="196">Software Development&#160;&#160;&#183;&#160;&#160;AI/ML</text>
</g>
<rect x=".5" y=".5" width="${HERO_W - 1}" height="${HERO_H - 1}" rx="11.5" stroke="${COLOR.borderStrong}"/>`;
  return svgDocument({
    prefix: 'hx',
    width: HERO_W,
    height: HERO_H,
    title: 'Asadullah Nasir, Software Engineer and Problem Solver',
    desc: 'Software development and AI/ML. A spiral galaxy turns slowly beside the name, with two small planets, twinkling stars and an occasional comet.',
    style: HERO_STYLE,
    defs: HERO_DEFS,
    body,
  });
}

// ---------------------------------------------------------------- quote (896 x 88: a 72px card plus room to float)

function quote() {
  const W = 896;
  const H = 88;
  const style = [
    `.hq-mark{font:400 30px ${FONT.serif};fill:${COLOR.sky};fill-opacity:.75}`,
    `.hq-text{font:italic 400 18px ${FONT.serif};fill:${COLOR.text}}`,
    `.hq-bar{font:300 18px ${FONT.sans};fill:${COLOR.borderStrong}}`,
    `.hq-who{font:400 12px ${FONT.mono};fill:${COLOR.skyLight}}`,
    '.hq-sway{transform-box:fill-box;transform-origin:center}',
    '@keyframes hq-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}',
    '@keyframes hq-sway{0%,100%{transform:rotate(0)}25%{transform:rotate(.25deg)}75%{transform:rotate(-.25deg)}}',
    '@keyframes hq-glow{0%,100%{opacity:.12}50%{opacity:.22}}',
    '@keyframes hq-pulse{0%,100%{fill-opacity:.6}50%{fill-opacity:.85}}',
    MOTION(
      '.hq-float{animation:hq-float 6s ease-in-out infinite}' +
        '.hq-sway{animation:hq-sway 9s ease-in-out infinite}' +
        '.hq-glow{animation:hq-glow 6s ease-in-out infinite}' +
        '.hq-mark{animation:hq-pulse 5s ease-in-out infinite}',
    ),
  ].join('\n');
  const defs =
    '<linearGradient id="hq-tint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#38bdf8" stop-opacity=".09"/><stop offset="1" stop-color="#818cf8" stop-opacity=".09"/></linearGradient>' +
    '<radialGradient id="hq-glow"><stop offset="0" stop-color="#38bdf8"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></radialGradient>';
  // One centred <text> chunk, so the mark, quote, divider and attribution centre together.
  const body = `<g class="hq-float"><g class="hq-sway">
<rect x="1.5" y="8.5" width="${W - 3}" height="71" rx="11.5" fill="#11161f"/>
<rect x="1.5" y="8.5" width="${W - 3}" height="71" rx="11.5" fill="url(#hq-tint)"/>
<ellipse class="hq-glow" cx="${W / 2}" cy="44" rx="330" ry="34" fill="url(#hq-glow)" opacity=".16"/>
<rect x="1.5" y="8.5" width="${W - 3}" height="71" rx="11.5" stroke="${COLOR.borderStrong}"/>
<text x="${W / 2}" y="50" text-anchor="middle"><tspan class="hq-mark" dy="4">&#8220;</tspan><tspan class="hq-text" dx="10" dy="-4">What I cannot create, I do not understand.</tspan><tspan class="hq-bar" dx="18">|</tspan><tspan class="hq-who" dx="18">Richard Feynman, 1988</tspan></text>
</g></g>`;
  return svgDocument({
    prefix: 'hq',
    width: W,
    height: H,
    title: 'What I cannot create, I do not understand. Richard Feynman, 1988',
    desc: 'A quote found on Richard Feynman\u2019s blackboard at the time of his death in 1988, on a card that floats gently.',
    style,
    defs,
    body,
  });
}

// ---------------------------------------------------------------- connect cards (288 x 76)

const CONNECT = [
  {
    file: 'connect-linkedin.svg',
    title: 'LinkedIn',
    subtitle: "Let's connect",
    tile: '#0a66c2',
    glyph: `<text y="6.5" text-anchor="middle" font-family="${FONT.sans}" font-size="19" font-weight="700" fill="#ffffff">in</text>`,
  },
  {
    file: 'connect-email.svg',
    title: 'Email',
    subtitle: 'Say hello',
    tile: '#ea4335',
    glyph: '<g stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"><rect x="-9" y="-6.5" width="18" height="13" rx="2"/><path d="M-8.2 -5.2L0 1.4L8.2 -5.2"/></g>',
  },
  {
    file: 'connect-github.svg',
    title: 'GitHub',
    subtitle: 'See my work',
    tile: '#30363d',
    glyph: `<path transform="translate(-10 -10) scale(.8333)" fill="#ffffff" d="${siGithub.path}"/>`,
  },
];

function connectCard({ title, subtitle, tile, glyph }, index) {
  const id = `cc${index}`;
  const defs = `<linearGradient id="${id}-tint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${tile}" stop-opacity=".16"/><stop offset=".7" stop-color="${tile}" stop-opacity="0"/></linearGradient>`;
  const body = `<rect x=".5" y=".5" width="287" height="75" rx="11.5" fill="${COLOR.surface}"/>
<rect x=".5" y=".5" width="287" height="75" rx="11.5" fill="url(#${id}-tint)" stroke="${COLOR.borderStrong}"/>
<rect x="18" y="18" width="40" height="40" rx="10" fill="${tile}"/>
<g transform="translate(38 38)">${glyph}</g>
<text x="74" y="34" font-family="${FONT.sans}" font-size="19" font-weight="700" fill="${COLOR.text}">${esc(title)}</text>
<text x="74" y="56" font-family="${FONT.sans}" font-size="15" fill="${COLOR.muted}">${esc(subtitle)}</text>`;
  return svgDocument({ prefix: id, width: 288, height: 76, title: `${title}: ${subtitle}`, desc: `Link card for ${title}.`, defs, body });
}

// ---------------------------------------------------------------- write files

const files = [
  ['hero.svg', hero()],
  ['quote.svg', quote()],
  ...CONNECT.map((card, i) => [card.file, connectCard(card, i)]),
];
await mkdir(OUT, { recursive: true });
for (const [name, svg] of files) {
  await writeFile(new URL(name, OUT), svg);
  console.log(`assets/${name}  ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB`);
}
