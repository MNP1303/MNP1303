// Renders the contribution passing network.
//
//   DATA        node = one month, area ∝ contributions
//               x = month (left → right), y = activity-weighted average weekday
//               tick = one active day, height ∝ its contributions
//               solid pass = to the next active month, width ∝ the smaller total
//               dashed long ball = other months with a similar weekly rhythm
//   DECORATIVE  the moving ball. It follows the active months in order and back,
//               and encodes nothing. The static variant leaves it out.

import type { NetworkModel } from './contributions.ts';
import { WEEKDAY_LABELS } from './contributions.ts';
import { PALETTES, type Mode } from './theme.ts';
import { baseStyle, line, n, passMotion, svgOpen, text, type Point } from './svg.ts';

export const NETWORK = { width: 1200, height: 648 };

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY_NAMES: Record<string, string> = {
  MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday',
};

function longDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function monthName(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** Plain-language summary of the real data, used as alt text and in the README. */
export function networkSummary(model: NetworkModel): string {
  const s = model.stats;
  const parts = [`${s.total} contributions on ${s.activeDays} active days between ${longDate(s.from)} and ${longDate(s.to)}`];
  if (s.busiestMonth) parts.push(`busiest month ${monthName(s.busiestMonth.key)} (${s.busiestMonth.total})`);
  if (s.topWeekday) parts.push(`most active weekday ${WEEKDAY_NAMES[s.topWeekday]}`);
  parts.push(`longest streak ${s.longestStreak} ${s.longestStreak === 1 ? 'day' : 'days'}`);
  return parts.join('; ') + '.';
}

export function networkAlt(model: NetworkModel): string {
  return (
    `Passing network of ${model.login}'s GitHub contributions over the last ${model.months.length} months: ` +
    `${networkSummary(model)} Each month is a node sized by its contributions, placed left to right by month ` +
    `and top to bottom by its average weekday; ticks along the bottom of the pitch mark each active day; lines join each active month to the next and months with a similar weekly rhythm. ` +
    `A moving ball in the animated version is decorative and encodes no data.`
  );
}

export function networkSvg(model: NetworkModel, mode: Mode, animated: boolean, threshold: number): string {
  const p = PALETTES[mode];
  const { width: W, height: H } = NETWORK;
  const M = 1;
  const TOP = 34;
  const months = model.months;
  const count = months.length;

  const x0 = 48;
  const y0 = 108;
  const pw = W - M - x0;
  const ph = 300;
  const padX = 44;
  const padY = 30;
  const xAt = (i: number) => x0 + padX + (count === 1 ? 0 : (i * (pw - padX * 2)) / (count - 1));
  const yAt = (wd: number) => y0 + padY + (wd / 6) * (ph - padY * 2);
  const maxTotal = Math.max(1, ...months.map((m) => m.total));
  const radius = (total: number) => (total === 0 ? 3 : 5 + 19 * Math.sqrt(total / maxTotal));
  const pos = (i: number): Point => ({ x: xAt(i), y: yAt(months[i].meanWeekday ?? 3) });

  const out: string[] = [];
  out.push(svgOpen(W, H, `Passing network of ${model.login}'s GitHub contributions`, networkAlt(model), `net-${mode}`, TOP));
  out.push(baseStyle(p));
  out.push(`<rect y="${TOP}" width="${W}" height="${H - TOP}" fill="${p.canvas}"/>`);

  // Header.
  const updated = model.fetchedAt.slice(0, 10);
  out.push(`<g class="mono" font-size="12">`);
  out.push(text(M, 56, 'FIG. 03 — PASSING NETWORK', { class: 'ink' }));
  out.push(text(M + 552, 56, `CONTRIBUTIONS · ${model.stats.from} → ${model.stats.to}`, { class: 'muted' }));
  out.push(text(W - M, 56, `UPDATED ${updated} UTC`, { class: 'muted', 'text-anchor': 'end' }));
  out.push(`</g>`);
  out.push(`<g class="hair" stroke-opacity=".28">${line(M, 76, W - M, 76)}${line(M, 472, W - M, 472)}</g>`);

  // Pitch markings and weekday guides.
  const pitch = [
    `<rect x="${n(x0)}" y="${n(y0)}" width="${n(pw)}" height="${n(ph)}"/>`,
    line(x0 + pw / 2, y0, x0 + pw / 2, y0 + ph),
    `<circle cx="${n(x0 + pw / 2)}" cy="${n(y0 + ph / 2)}" r="${n(ph * 0.16)}"/>`,
    `<rect x="${n(x0)}" y="${n(y0 + ph * 0.2)}" width="${n(pw * 0.09)}" height="${n(ph * 0.6)}"/>`,
    `<rect x="${n(x0 + pw * 0.91)}" y="${n(y0 + ph * 0.2)}" width="${n(pw * 0.09)}" height="${n(ph * 0.6)}"/>`,
  ];
  out.push(`<g class="hair" stroke-opacity=".13">${pitch.join('')}</g>`);
  const guides = WEEKDAY_LABELS.map((_, i) => line(x0, yAt(i), x0 + pw, yAt(i)));
  out.push(`<g class="hair" stroke-opacity=".05">${guides.join('')}</g>`);
  out.push(
    `<g class="mono muted" font-size="11" text-anchor="end">` +
      WEEKDAY_LABELS.map((d, i) => text(x0 - 14, yAt(i) + 4, d)).join('') +
      `</g>`,
  );

  // Month axis.
  const axis = months.map((m, i) => {
    const showYear = i === 0 || m.label === 'JAN';
    return (
      text(xAt(i), 434, m.label, { 'text-anchor': 'middle', 'fill-opacity': m.total === 0 ? 0.45 : 1 }) +
      (showYear ? text(xAt(i), 452, String(m.year), { 'text-anchor': 'middle', 'fill-opacity': 0.7 }) : '')
    );
  });
  out.push(`<g class="mono muted" font-size="11">${axis.join('')}</g>`);

  // Active days (real data): ticks rising from the bottom of the pitch.
  const step = count === 1 ? pw - padX * 2 : (pw - padX * 2) / (count - 1);
  const monthIndex = new Map(months.map((m, i) => [m.key, i]));
  const maxDay = Math.max(1, ...model.activeDays.map((d) => d.count));
  const ticks = model.activeDays.flatMap((d) => {
    const i = monthIndex.get(d.date.slice(0, 7));
    if (i === undefined) return [];
    const [y, mo, day] = d.date.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    const x = xAt(i) - step / 2 + ((day - 0.5) / daysInMonth) * step;
    const h = 3 + 13 * Math.sqrt(d.count / maxDay);
    return [line(x, y0 + ph, x, y0 + ph - h)];
  });
  out.push(`<g stroke="${p.ink}" stroke-opacity=".6" stroke-width="1.5">${ticks.join('')}</g>`);

  // Passes (real data).
  const maxWeight = Math.max(1, ...model.passes.map((ps) => ps.weight));
  const passMarks = model.passes.map((ps) => {
    const a = pos(ps.from);
    const b = pos(ps.to);
    if (ps.kind === 'sequence') {
      return line(a.x, a.y, b.x, b.y, {
        stroke: p.ink,
        'stroke-opacity': 0.55,
        'stroke-width': 1 + 6 * (ps.weight / maxWeight),
        'stroke-linecap': 'round',
      });
    }
    const mx = (a.x + b.x) / 2;
    const my = Math.min(a.y, b.y) - Math.abs(b.x - a.x) * 0.18;
    return `<path d="M${n(a.x)} ${n(a.y)} Q${n(mx)} ${n(Math.max(y0 + 6, my))} ${n(b.x)} ${n(b.y)}" fill="none" stroke="${p.muted}" stroke-width="1.25" stroke-dasharray="3 5"/>`;
  });
  out.push(passMarks.join(''));

  // Nodes (real data).
  const nodes = months.map((m, i) => {
    const { x, y } = pos(i);
    const r = radius(m.total);
    // A month with no activity has no position on the pitch, so it gets no node.
    if (m.total === 0) return '';
    return (
      `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${p.surface}" stroke="${p.ink}" stroke-width="1.5"/>` +
      text(x, y - r - 8, String(m.total), { class: 'mono ink', 'font-size': 11, 'text-anchor': 'middle' })
    );
  });
  out.push(nodes.join(''));

  // The ball (decorative): along the active months and back again.
  const active = months.map((m, i) => (m.total > 0 ? i : -1)).filter((i) => i >= 0);
  if (animated && active.length > 1) {
    const route = [...active, ...active.slice(0, -1).reverse()].map(pos);
    out.push(
      `<g class="motion"><circle r="11" fill="${p.accent}" fill-opacity=".2"/><circle r="5" fill="${p.accent}"/>` +
        `<animateMotion${passMotion(route, 1.4, 0.8)}/></g>`,
    );
  }

  // Statistics (real data).
  const s = model.stats;
  const cells: [string, string][] = [
    [String(s.total), 'CONTRIBUTIONS'],
    [String(s.activeDays), 'ACTIVE DAYS'],
    [s.busiestMonth ? s.busiestMonth.label : '—', 'BUSIEST MONTH'],
    [s.topWeekday ?? '—', 'TOP WEEKDAY'],
    [String(s.longestStreak), 'LONGEST STREAK'],
  ];
  out.push(
    cells
      .map(
        ([value, label], i) =>
          text(M + i * 118, 530, value, { class: 'sans ink', 'font-size': 32, 'font-weight': 700, 'letter-spacing': -1 }) +
          text(M + i * 118, 554, label, { class: 'mono muted', 'font-size': 10 }),
      )
      .join(''),
  );
  out.push(text(M, 596, 'TOTALS FOR THE WINDOW ABOVE · STREAK IN DAYS', { class: 'mono muted', 'font-size': 10, 'fill-opacity': 0.75 }));

  // Legend: real data versus decoration.
  const lx = 672;
  const tx = 712;
  const fs = 10.5;
  const row = (k: number) => 522 + k * 20;
  const label = (k: number, content: string, cls = 'mono muted') => text(tx, row(k) + 4, content, { class: cls, 'font-size': fs });
  const legend: string[] = [];
  legend.push(text(lx, 500, 'DATA · GITHUB CONTRIBUTION CALENDAR', { class: 'mono ink', 'font-size': 11 }));
  legend.push(
    `<circle cx="${lx + 6}" cy="${row(0)}" r="4" fill="${p.surface}" stroke="${p.ink}" stroke-width="1.25"/>` +
      `<circle cx="${lx + 22}" cy="${row(0)}" r="7" fill="${p.surface}" stroke="${p.ink}" stroke-width="1.25"/>` +
      label(0, 'NODE = ONE ACTIVE MONTH · AREA = CONTRIBUTIONS'),
  );
  legend.push(text(lx, row(1) + 4, '→ ↓', { class: 'mono ink', 'font-size': 12 }) + label(1, 'ACROSS = MONTH · DOWN = AVERAGE WEEKDAY'));
  legend.push(
    `<g stroke="${p.ink}" stroke-opacity=".6" stroke-width="1.5">${line(lx + 4, row(2) + 6, lx + 4, row(2) - 1)}${line(lx + 10, row(2) + 6, lx + 10, row(2) - 7)}${line(lx + 16, row(2) + 6, lx + 16, row(2) + 2)}</g>` +
      label(2, 'TICK = ONE ACTIVE DAY · HEIGHT = CONTRIBUTIONS'),
  );
  legend.push(
    line(lx, row(3), lx + 28, row(3), { stroke: p.ink, 'stroke-opacity': 0.55, 'stroke-width': 4, 'stroke-linecap': 'round' }) +
      label(3, 'PASS = TO THE NEXT ACTIVE MONTH · WIDTH = SMALLER TOTAL'),
  );
  legend.push(
    line(lx, row(4), lx + 28, row(4), { stroke: p.muted, 'stroke-width': 1.25, 'stroke-dasharray': '3 5' }) +
      label(4, `LONG BALL = SIMILAR WEEKLY RHYTHM (COSINE ≥ ${threshold.toFixed(2)})`),
  );
  legend.push(
    `<circle cx="${lx + 14}" cy="${row(5) + 6}" r="4.5" fill="${p.accent}"/>` +
      text(tx, row(5) + 10, animated ? 'DECORATIVE · MOVING BALL, ENCODES NOTHING' : 'DECORATIVE · BALL OMITTED IN STATIC VERSION', { class: 'mono ink', 'font-size': fs }),
  );
  out.push(legend.join(''));

  out.push(`</svg>\n`);
  return out.join('');
}
