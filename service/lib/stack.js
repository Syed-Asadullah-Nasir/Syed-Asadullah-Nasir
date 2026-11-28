// Renders the Tech Stack panel from the resolved stack.json data (see scripts/build.mjs).
import { COLOR, FONT, esc, svgDocument, textWidth } from './svg.js';

const W = 896;
const PAD_X = 24;
const PAD_Y = 16;
const LABEL_W = 200;
const CHIP_H = 26;
const GAP = 8;
const CHIPS_X = PAD_X + LABEL_W;
const CHIPS_RIGHT = W - PAD_X;

const STYLE = [
  `.st-label{font:600 15px ${FONT.sans};fill:${COLOR.text}}`,
  `.st-name{font:400 13px ${FONT.sans};fill:${COLOR.body}}`,
  `.st-chip{fill:${COLOR.page};stroke:${COLOR.borderStrong}}`,
].join('\n');

/** Places chips left to right, wrapping to a new line when the next chip would not fit. */
function layout(items) {
  const lines = [[]];
  let x = CHIPS_X;
  for (const item of items) {
    const w = Math.ceil(10 + 12 + 6 + textWidth(item.name, 13) + 12);
    if (x + w > CHIPS_RIGHT && lines.at(-1).length) {
      lines.push([]);
      x = CHIPS_X;
    }
    lines.at(-1).push({ item, x, w });
    x += w + GAP;
  }
  return lines;
}

function chip({ item, x, w }, y) {
  // simple-icons paths use a 24px box; scale .5 gives a 12px logo. Items without a logo get a dot.
  const mark = item.path
    ? `<path transform="translate(${x + 10} ${y + 7}) scale(.5)" fill="${item.color}" d="${item.path}"/>`
    : `<circle cx="${x + 16}" cy="${y + 13}" r="4" fill="${item.color}"/>`;
  return `<rect class="st-chip" x="${x + 0.5}" y="${y + 0.5}" width="${w - 1}" height="${CHIP_H - 1}" rx="${(CHIP_H - 1) / 2}"/>${mark}<text class="st-name" x="${x + 28}" y="${y + 17.5}">${esc(item.name)}</text>`;
}

export function renderStack(stack) {
  let y = 0;
  const rows = stack.map(({ category, emoji, items }, i) => {
    const lines = layout(items);
    const top = y;
    const chips = lines.flatMap((line, li) => line.map((c) => chip(c, top + PAD_Y + li * (CHIP_H + GAP)))).join('');
    y += PAD_Y * 2 + lines.length * CHIP_H + (lines.length - 1) * GAP;
    const rule = i ? `<path d="M1 ${top + 0.5}H${W - 1}" stroke="${COLOR.border}"/>` : '';
    const label = `<text class="st-label" x="${PAD_X}" y="${top + PAD_Y + 18}">${emoji ? `${esc(emoji)}<tspan dx="8">${esc(category)}</tspan>` : esc(category)}</text>`;
    return rule + label + chips;
  });
  const height = y;
  const body = `<rect x=".5" y=".5" width="${W - 1}" height="${height - 1}" rx="11.5" fill="${COLOR.surface}" stroke="${COLOR.borderStrong}"/>\n${rows.join('\n')}`;
  const summary = stack.map(({ category, items }) => `${category}: ${items.map((i) => i.name).join(', ')}`).join('. ');
  return svgDocument({ prefix: 'st', width: W, height, title: 'Tech stack', desc: `${summary}.`, style: STYLE, body });
}
