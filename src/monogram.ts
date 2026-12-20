// The MCL monogram, drawn on a 100 × 100 grid with a 10-unit stroke.
//
//   ┃╲  ╱┃━━━━      The M's right stem is also the spine of a bracket.
//   ┃ ╲╱ ┃  ┃       Its short top and bottom arms make the C.
//   ┃    ┃  ┃       The L sits inside the C's mouth and its foot
//   ┃    ┃  ┗━━━━   runs out through the opening.
//   ┃    ┃━━━━      The accent dot is the ball.

import { PALETTES, type Mode, type Palette } from './theme.ts';
import { esc, n, svgOpen } from './svg.ts';

const SHAPES: string[] = [
  // M: left stem, V, right stem (shared spine)
  'M0 0H10V100H0Z',
  'M10 0H20L27 34L34 0H44L32 58H22Z',
  'M44 0H54V100H44Z',
  // C: top and bottom arms off the spine
  'M54 0H84V10H54Z',
  'M54 90H84V100H54Z',
  // L: stem and foot, nested in the C
  'M66 24H76V76H66Z',
  'M76 66H100V76H76Z',
];

/** The monogram as a group placed at (x, y) and scaled to `size` px square. */
export function monogramGroup(p: Palette, x: number, y: number, size: number, label = 'MCL'): string {
  const s = size / 100;
  return (
    `<g transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" aria-label="${esc(label)} monogram">` +
    SHAPES.map((d) => `<path d="${d}" fill="${p.ink}"/>`).join('') +
    `<circle cx="91" cy="17" r="6" fill="${p.accent}"/>` +
    `</g>`
  );
}

/** A standalone monogram with registration marks, for use outside the banner. */
export function monogramSvg(mode: Mode, label = 'MCL'): string {
  const p = PALETTES[mode];
  const size = 160;
  const pad = 40;
  const tick = (x: number, y: number, dx: number, dy: number) =>
    `<path d="M${x} ${y + dy * 10}V${y}H${x + dx * 10}" stroke="${p.line}" stroke-opacity=".35" fill="none"/>`;
  const a = pad / 2;
  const b = size + pad * 1.5;
  return (
    svgOpen(size + pad * 2, size + pad * 2, `${label} monogram`, `An ${label} monogram: an M whose right stem is the spine of a C, with an L nested inside the C and a small blue dot like a ball.`, `mono-${mode}`) +
    `<rect width="100%" height="100%" fill="${p.canvas}"/>` +
    tick(a, a, 1, 1) + tick(b, a, -1, 1) + tick(a, b, 1, -1) + tick(b, b, -1, -1) +
    monogramGroup(p, pad, pad, size, label) +
    `</svg>\n`
  );
}
