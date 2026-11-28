// Shared helpers for building self-contained SVG documents.
// GitHub shows these SVGs through <img>, which blocks scripts, web fonts and remote
// resources, so nothing generated here may reference anything outside the file.

export const FONT = {
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace",
  serif: "Georgia, 'Times New Roman', serif",
};

export const COLOR = {
  page: '#0d1117',
  surface: '#161b22',
  border: '#21262d',
  borderStrong: '#30363d',
  text: '#e6edf3',
  body: '#c9d1d9',
  muted: '#8b949e',
  sky: '#38bdf8',
  skyLight: '#7dd3fc',
  indigo: '#818cf8',
};

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for use in SVG element content and attribute values. */
export const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

/** Rounds to one decimal place to keep generated markup short. */
export const r1 = (n) => Math.round(n * 10) / 10;

/** Wraps markup in an accessible root <svg>. `prefix` namespaces ids so files never collide. */
export function svgDocument({ prefix, width, height, title, desc, style = '', defs = '', body }) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-labelledby="${prefix}-title ${prefix}-desc">`,
    `<title id="${prefix}-title">${esc(title)}</title>`,
    `<desc id="${prefix}-desc">${esc(desc)}</desc>`,
    style && `<style>${style}</style>`,
    defs && `<defs>${defs}</defs>`,
    body,
    '</svg>',
    '',
  ]
    .filter((part) => part !== false && part !== null)
    .join('\n');
}

// Advance widths in em for the sans stack, based on Helvetica/Arial metrics.
// Used to size chips and legends, since an <img> SVG cannot measure its own text.
const SANS_WIDTHS = [
  [0.222, 'ijl|'],
  [0.278, " ft./,:;!I[]'"],
  [0.333, 'r()-'],
  [0.5, 'cksvxyzJ'],
  [0.556, 'abdeghnopqu0123456789#$_L?%'],
  [0.584, '+=<>~'],
  [0.611, 'FTZ'],
  [0.667, 'ABEKPSVXY&'],
  [0.722, 'CDHNRUw'],
  [0.778, 'GOQ'],
  [0.833, 'mM'],
  [0.944, 'W'],
];
const SANS_EM = new Map(SANS_WIDTHS.flatMap(([em, chars]) => [...chars].map((ch) => [ch, em])));

/** Estimates rendered text width in px. A 6% margin covers Segoe UI and SF being wider than Arial. */
export function textWidth(text, size, { mono = false, bold = false } = {}) {
  if (mono) return [...text].length * size * 0.6;
  let em = 0;
  for (const ch of text) em += SANS_EM.get(ch) ?? (ch.codePointAt(0) > 0x2000 ? 1.25 : 0.6);
  return em * size * 1.06 * (bold ? 1.07 : 1);
}

/** Builds an @keyframes rule from [seconds, declarations] pairs inside a loop of `loop` seconds. */
export function keyframes(name, loop, frames) {
  const byPercent = new Map();
  for (const [seconds, decl] of [...frames].sort((a, b) => a[0] - b[0])) {
    const pct = Math.min(100, Math.max(0, (seconds / loop) * 100));
    byPercent.set(`${Number(pct.toFixed(3))}%`, decl); // equal stops collapse; the later one wins
  }
  return `@keyframes ${name}{${[...byPercent].map(([pct, decl]) => `${pct}{${decl}}`).join('')}}`;
}

/** Deterministic pseudo-random generator (mulberry32), so generated art is stable between builds. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
