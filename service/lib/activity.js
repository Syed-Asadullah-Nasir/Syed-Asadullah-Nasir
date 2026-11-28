// Renders the Activity card: three stats, the "contribution defense" game and top languages.
// The game is choreographed on one 26s master loop: every moving part uses the same
// duration and is driven by keyframe percentages, so the whole loop stays in sync.
import { COLOR, FONT, esc, keyframes, r1, svgDocument, textWidth } from './svg.js';

const W = 896;
const H = 330;
const X0 = 24;
const X1 = 872;
const CELL = 12;
const GRID_TOP = 128;
const SHIP_Y = 246; // y of the ship's nose
const LOOP = 26;
const MAX_TARGETS = 36;
const DWELL = 0.24; // pause at each target, seconds
const MIN_MOVE = 0.12; // shortest move, e.g. between two targets in the same column
const MAX_MOVE = 1.8;
const EASE = 'cubic-bezier(.45,0,.25,1)';
const LEVEL_FILL = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];
const STAT_FILL = ['#f8fafc', '#67e8f9', '#fcd34d'];

function geometry(columns) {
  const pitch = columns > 1 ? Math.min(17, (X1 - X0 - CELL) / (columns - 1)) : 16;
  const rowPitch = Math.min(pitch, 16);
  return { pitch, x: (col) => X0 + col * pitch, y: (row) => GRID_TOP + row * rowPitch };
}

/** Flattens weeks into cells; the row is the UTC weekday, as on GitHub (Sunday on top). */
const toCells = (weeks) =>
  weeks.flatMap((days, col) => days.map((day) => ({ ...day, col, row: new Date(`${day.date}T00:00:00Z`).getUTCDay() })));

/** The busiest days (ties broken left to right), then ordered left to right for one sweep. */
const pickTargets = (cells) =>
  cells
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count || a.col - b.col || a.row - b.row)
    .slice(0, MAX_TARGETS)
    .sort((a, b) => a.col - b.col || a.row - b.row);

/** Schedules the patrol between 8% and 80% of the loop. Longer jumps get more time (sqrt of distance). */
function schedule(targets, geo) {
  const start = 0.08 * LOOP;
  const end = 0.8 * LOOP;
  const restX = geo.x(0) + CELL / 2;
  const xs = targets.map((t) => geo.x(t.col) + CELL / 2);
  const weights = xs.map((x, i) => Math.sqrt(Math.abs(x - (i ? xs[i - 1] : restX)) / geo.pitch));
  const spare = end - start - targets.length * (DWELL + MIN_MOVE);
  const weightSum = weights.reduce((a, b) => a + b, 0) || 1;
  let clock = start;
  const stops = targets.map((target, i) => {
    const arrive = clock + Math.min(MAX_MOVE, MIN_MOVE + (spare * weights[i]) / weightSum);
    clock = arrive + DWELL;
    const fire = arrive + 0.02;
    return { target, x: xs[i], cy: geo.y(target.row) + CELL / 2, arrive, leave: clock, fire, hit: fire + 0.07 };
  });
  return { restX, start, end, stops };
}

/** All game keyframes for one schedule: ship, beam, particle position, particle burst, and one per target cell. */
function gameStyle({ restX, start, end, stops }) {
  const at = (x) => `transform:translateX(${r1(x)}px)`;
  const ship = [[0, at(restX)], [start, `${at(restX)};animation-timing-function:${EASE}`]];
  for (const s of stops) ship.push([s.arrive, at(s.x)], [s.leave, `${at(s.x)};animation-timing-function:${EASE}`]);
  const lastX = stops.at(-1).x;
  ship.push([end, `${at(lastX)};animation-timing-function:${EASE}`], [0.92 * LOOP, at(restX)], [LOOP, at(restX)]);

  const off = 'opacity:0;transform:scaleY(0)';
  const beam = [[0, off], [LOOP, off]];
  const pos = [[0, `transform:translate(${r1(stops[0].x)}px,${r1(stops[0].cy)}px)`]];
  const burstOff = 'opacity:0;transform:scale(.35)';
  const burst = [[0, burstOff], [LOOP, burstOff]];
  const cells = stops.map((s, i) => {
    const rest = 'transform:scale(1);opacity:1';
    const dim = 'transform:scale(1);opacity:.25';
    return keyframes(`ag-c${i}`, LOOP, [
      [0, rest],
      [s.hit - 0.001, rest],
      [s.hit + 0.09, 'transform:scale(1.25);opacity:1'],
      [s.hit + 0.36, dim],
      [0.92 * LOOP, dim],
      [LOOP, rest],
    ]);
  });
  for (const s of stops) {
    beam.push(
      [s.fire - 0.001, off],
      [s.fire, 'opacity:1;transform:scaleY(0);animation-timing-function:ease-out'],
      [s.fire + 0.08, 'opacity:1;transform:scaleY(1)'],
      [s.fire + 0.2, 'opacity:0;transform:scaleY(1)'],
    );
    // Particles jump (while invisible) to the target, then burst outward and fade.
    pos.push([s.hit - 0.02, `transform:translate(${r1(s.x)}px,${r1(s.cy)}px);animation-timing-function:steps(1,end)`]);
    burst.push(
      [s.hit - 0.001, burstOff],
      [s.hit, 'opacity:1;transform:scale(.35);animation-timing-function:cubic-bezier(.2,.7,.3,1)'],
      [s.hit + 0.3, 'opacity:0;transform:scale(1.15)'],
    );
  }
  pos[0][1] += ';animation-timing-function:steps(1,end)';
  const loop = (name) => `.${name}{animation:${name} ${LOOP}s linear infinite}`;
  return [
    keyframes('ag-ship', LOOP, ship),
    keyframes('ag-beam', LOOP, beam),
    keyframes('ag-px', LOOP, pos),
    keyframes('ag-burst', LOOP, burst),
    ...cells,
    `@media (prefers-reduced-motion:no-preference){${['ag-ship', 'ag-beam', 'ag-px', 'ag-burst', ...stops.map((_, i) => `ag-c${i}`)].map(loop).join('')}}`,
  ].join('\n');
}

const BASE_STYLE = [
  `.ag-num{font:700 36px ${FONT.sans}}`,
  `.ag-cap{font:400 11px ${FONT.mono};letter-spacing:1.5px;fill:${COLOR.body}}`,
  `.ag-hint{font:400 11px ${FONT.sans};fill:${COLOR.muted}}`,
  `.ag-head{font:400 11px ${FONT.mono};letter-spacing:2px;fill:${COLOR.skyLight}}`,
  `.ag-note{font:400 11px ${FONT.mono};fill:${COLOR.muted}}`,
  `.ag-lang{font:400 12px ${FONT.sans};fill:${COLOR.body}}`,
  '.ag-beam{opacity:0;transform:scaleY(0)}.ag-burst{opacity:0}',
  // One-shot intros. Explicit `to` frames are required: inside <img>, Chromium leaves a
  // from-only animation stuck on its first frame. The grid starts at .2, not 0, so a
  // renderer that only paints the first frame still shows it.
  '@keyframes ag-fade{from{opacity:.2}to{opacity:1}}',
  '@keyframes ag-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
  '@keyframes ag-flicker{from{opacity:.45}to{opacity:1}}',
  '@keyframes ag-idle{0%,100%{transform:translateX(448px)}50%{transform:translateX(448px) translateY(-2px)}}',
  '@media (prefers-reduced-motion:no-preference){.ag-grid{animation:ag-fade 1s ease-out both}' +
    '.ag-rise{animation:ag-rise 1.2s ease-out .3s both}.ag-flame{animation:ag-flicker .5s ease-in-out infinite alternate}' +
    '.ag-idle{animation:ag-idle 4s ease-in-out infinite}}',
].join('\n');

function stats(values) {
  const items = [
    ['CONTRIBUTIONS', 'last 12 months'],
    ['CURRENT STREAK', 'days'],
    ['LONGEST STREAK', 'days'],
  ];
  return items
    .map(([label, hint], i) => {
      const x = X0 + i * 240;
      const divider = i ? `<path d="M${x - 16.5} 24V86" stroke="${COLOR.border}"/>` : '';
      return `${divider}<text class="ag-num" x="${x}" y="50" fill="${STAT_FILL[i]}">${esc(values[i])}</text>` +
        `<text class="ag-cap" x="${x}" y="68">${label}</text><text class="ag-hint" x="${x}" y="83">${hint}</text>`;
    })
    .join('');
}

function grid(cells, geo, targetIndex) {
  return cells
    .map((c) => {
      const x = r1(geo.x(c.col));
      const y = r1(geo.y(c.row));
      const fill = LEVEL_FILL[c.level];
      const i = targetIndex.get(c);
      if (i === undefined) return `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="2.5" fill="${fill}"/>`;
      // Target cells are drawn around their own centre so the pop scales in place.
      return `<g transform="translate(${r1(x + CELL / 2)} ${r1(y + CELL / 2)})"><rect class="ag-c${i}" x="-6" y="-6" width="${CELL}" height="${CELL}" rx="2.5" fill="${fill}"/></g>`;
    })
    .join('');
}

const PARTICLES = [30, 90, 150, 210, 270, 330]
  .map((deg, i) => {
    const a = (deg * Math.PI) / 180;
    return `<circle cx="${r1(12 * Math.cos(a))}" cy="${r1(12 * Math.sin(a))}" r="1.6" fill="${i % 2 ? '#39d353' : COLOR.skyLight}"/>`;
  })
  .join('');

/** Ship with its nose at the origin. The beam is a child, so it always fires from the ship. */
function ship(cls, x) {
  const beamH = SHIP_Y - GRID_TOP + 6;
  return `<g class="ag-rise"><g transform="translate(0 ${SHIP_Y})"><g class="${cls}" transform="translate(${r1(x)} 0)">
<g class="ag-beam"><rect x="-3.5" y="-${beamH}" width="7" height="${beamH}" rx="3.5" fill="${COLOR.sky}" opacity=".22"/><rect x="-1" y="-${beamH}" width="2" height="${beamH}" rx="1" fill="#a5f3fc"/></g>
<circle cy="8" r="11" fill="${COLOR.sky}" opacity=".08"/>
<ellipse class="ag-flame" cy="15.5" rx="1.8" ry="2.6" fill="${COLOR.sky}"/>
<path d="M0 0L6.5 12.5L2.4 10.4L0 12.8L-2.4 10.4L-6.5 12.5Z" fill="${COLOR.text}"/><path d="M0 3.4L1.6 7.6H-1.6Z" fill="${COLOR.sky}"/>
</g></g></g>`;
}

function languages(langs, emptyText) {
  const head = `<text class="ag-head" x="${X0}" y="282">TOP LANGUAGES</text>`;
  const track = `<rect x="${X0}" y="290" width="${X1 - X0}" height="8" rx="4" fill="${COLOR.surface}"/>`;
  if (!langs.length) return `${head}${track}<text class="ag-note" x="${X0}" y="316">${esc(emptyText)}</text>`;
  const shown = langs.reduce((sum, l) => sum + l.percent, 0);
  const parts = shown < 99 ? [...langs, { name: 'Other', color: COLOR.borderStrong, percent: 100 - shown }] : langs;
  let x = X0;
  let legendX = X0;
  const segments = [];
  const legend = [];
  for (const lang of parts) {
    const w = ((X1 - X0) * lang.percent) / 100;
    segments.push(`<rect x="${r1(x)}" y="290" width="${r1(w + 0.5)}" height="8" fill="${esc(lang.color)}"/>`);
    x += w;
    const pct = lang.percent < 1 ? '<1%' : `${Math.round(lang.percent)}%`;
    legend.push(`<circle cx="${r1(legendX + 4)}" cy="312" r="4" fill="${esc(lang.color)}"/><text class="ag-lang" x="${r1(legendX + 14)}" y="316">${esc(lang.name)} <tspan fill="${COLOR.muted}">${esc(pct)}</tspan></text>`);
    legendX += 14 + textWidth(`${lang.name} ${pct}`, 12) + 22;
  }
  return `${head}<clipPath id="ag-bar"><rect x="${X0}" y="290" width="${X1 - X0}" height="8" rx="4"/></clipPath>${track}<g clip-path="url(#ag-bar)">${segments.join('')}</g>${legend.join('')}`;
}

function card({ values, cells, columns, langs, note, emptyLangText = 'No public language data yet' }) {
  const geo = geometry(columns);
  const targets = pickTargets(cells);
  const targetIndex = new Map(targets.map((t, i) => [t, i]));
  const plan = targets.length ? schedule(targets, geo) : null;
  const legend = note ?? 'bright cells = busy days \u00b7 dimmed = cleared';
  const body = `<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="11.5" fill="url(#ag-bg)" stroke="${COLOR.borderStrong}"/>
${stats(values)}
<path d="M${X0} 98.5H${X1}" stroke="${COLOR.border}"/>
<text class="ag-head" x="${X0}" y="118">CONTRIBUTION DEFENSE</text><text class="ag-note" x="${X1}" y="118" text-anchor="end">${esc(legend)}</text>
<g class="ag-grid">${grid(cells, geo, targetIndex)}</g>
${plan ? ship('ag-ship', plan.restX) : ship('ag-idle', W / 2)}
<g class="ag-px" transform="translate(-40 -40)"><g class="ag-burst">${PARTICLES}</g></g>
${languages(langs, emptyLangText)}`;
  const defs = `<linearGradient id="ag-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#111827"/><stop offset=".6" stop-color="${COLOR.page}"/><stop offset="1" stop-color="#10132a"/></linearGradient>`;
  return { body, defs, style: plan ? `${BASE_STYLE}\n${gameStyle(plan)}` : BASE_STYLE };
}

const fmt = (n) => Number(n).toLocaleString('en-US');

/** Full card from live data. `stale` marks numbers served from the in-memory cache after an API failure. */
export function renderActivity(data, { stale = false } = {}) {
  const cells = toCells(data.weeks);
  const langText = data.languages.map((l) => `${l.name} ${Math.round(l.percent)}%`).join(', ') || 'none yet';
  const parts = card({
    values: [fmt(data.total), fmt(data.currentStreak), fmt(data.longestStreak)],
    cells,
    columns: data.weeks.length,
    langs: data.languages,
    note: stale ? 'last known numbers \u00b7 catching up' : undefined,
  });
  return svgDocument({
    prefix: 'ag',
    width: W,
    height: H,
    title: 'GitHub activity for Syed-Asadullah-Nasir',
    desc: `${fmt(data.total)} contributions in the last 12 months, current streak ${data.currentStreak} days, longest streak ${data.longestStreak} days. Top languages: ${langText}. A small ship patrols below the contribution grid and clears the busiest days.`,
    ...parts,
  });
}

/** Same frame with no data, used when GitHub cannot be reached and nothing is cached. */
export function renderActivityFallback() {
  const cells = Array.from({ length: 53 * 7 }, (_, i) => ({ col: Math.floor(i / 7), row: i % 7, level: 0, count: 0 }));
  const parts = card({
    values: ['\u2014', '\u2014', '\u2014'],
    cells,
    columns: 53,
    langs: [],
    note: 'stats are catching up \u00b7 check back in a minute',
    emptyLangText: 'Waiting for language data',
  });
  return svgDocument({
    prefix: 'ag',
    width: W,
    height: H,
    title: 'GitHub activity for Syed-Asadullah-Nasir',
    desc: 'Stats are catching up. The contribution grid and languages will appear in a minute.',
    ...parts,
  });
}
