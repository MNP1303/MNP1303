// FIG. 02 — the season calendar: every day of the last year as a technical
// drawing.
//
//   DATA        one mark per day in Monday-first weeks
//               active day = square, side ∝ √contributions; empty day = dot
//               bars underneath = weekly totals
//               framed cells = the longest streak; ringed cell = the peak day
//   DECORATIVE  the scan line that sweeps across the season. It encodes
//               nothing, and the static variant leaves it out.

import { cellOf, MONTH_LABELS, WEEKDAY_LABELS, type CalendarModel } from './contributions.ts';
import { PALETTES, type Mode } from './theme.ts';
import { baseStyle, line, n, svgOpen, text } from './svg.ts';

export const CALENDAR = { width: 1200, height: 420 };

function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTH_LABELS[m - 1]}`;
}

function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${d} ${names[m - 1]} ${y}`;
}

export function calendarSummary(c: CalendarModel): string {
  const parts = [`${c.total} contributions on ${c.activeDays} of ${c.days.length} days`];
  if (c.peak) parts.push(`peak ${longDate(c.peak.date)} with ${c.peak.count}`);
  if (c.streak) parts.push(`longest streak ${c.streak.length} ${c.streak.length === 1 ? 'day' : 'days'}, ${longDate(c.streak.start)} to ${longDate(c.streak.end)}`);
  return parts.join('; ') + '.';
}

export function calendarAlt(c: CalendarModel): string {
  return (
    `Season calendar of ${c.login}'s GitHub contributions from ${longDate(c.days[0].date)} to ${longDate(c.days[c.days.length - 1].date)}: ` +
    `${calendarSummary(c)} Each day is a mark in Monday-first weeks, a square sized by contributions or a dot for none, ` +
    `with weekly totals as bars underneath. A line sweeping across the animated version is decorative and encodes no data.`
  );
}

export function calendarSvg(c: CalendarModel, mode: Mode, animated: boolean): string {
  const p = PALETTES[mode];
  const { width: W, height: H } = CALENDAR;
  const M = 1;
  const TOP = 34;
  const x0 = 48;
  const pitch = (W - M - x0) / c.weeks;
  const rowPitch = 22;
  const y0 = 82;
  const gridBottom = y0 + rowPitch * 7;
  const barBase = gridBottom + 72;
  const barMax = 56;
  const cx = (col: number) => x0 + col * pitch + pitch / 2;
  const cy = (row: number) => y0 + row * rowPitch + rowPitch / 2;
  const side = (count: number) => (count === 0 ? 0 : 5 + 11 * Math.sqrt(count / Math.max(1, c.max)));

  const out: string[] = [];
  out.push(svgOpen(W, H, `Season calendar of ${c.login}'s GitHub contributions`, calendarAlt(c), `cal-${mode}`, TOP));
  out.push(baseStyle(p));
  out.push(`<rect y="${TOP}" width="${W}" height="${H - TOP}" fill="${p.canvas}"/>`);

  // Header.
  const first = c.days[0].date;
  const last = c.days[c.days.length - 1].date;
  out.push(`<g class="mono" font-size="12">`);
  out.push(text(M, 56, 'FIG. 02 — SEASON CALENDAR', { class: 'ink' }));
  out.push(text(M + 552, 56, `DAILY CONTRIBUTIONS · ${first} → ${last}`, { class: 'muted' }));
  out.push(text(W - M, 56, `${c.weeks} WEEKS · MON FIRST`, { class: 'muted', 'text-anchor': 'end' }));
  out.push(`</g>`);
  out.push(`<g class="hair" stroke-opacity=".28">${line(M, 70, W - M, 70)}</g>`);

  // Month ticks along the top of the grid.
  const months: string[] = [];
  let lastCol = -10;
  for (const day of c.days) {
    if (!day.date.endsWith('-01')) continue;
    const { col } = cellOf(day.date, c.firstMonday);
    if (col - lastCol < 3) continue;
    lastCol = col;
    const x = x0 + col * pitch;
    months.push(line(x, y0 - 6, x, y0) + text(x + 3, y0 - 9, MONTH_LABELS[Number(day.date.slice(5, 7)) - 1]));
  }
  out.push(`<g class="mono muted" font-size="10" stroke="${p.line}" stroke-opacity=".4">${months.join('')}</g>`);

  // Weekday labels.
  out.push(
    `<g class="mono muted" font-size="10" text-anchor="end">` +
      [0, 2, 4, 6].map((r) => text(x0 - 12, cy(r) + 3.5, WEEKDAY_LABELS[r])).join('') +
      `</g>`,
  );

  // Days (real data).
  const dots: string[] = [];
  const squares: string[] = [];
  for (const day of c.days) {
    const { col, row } = cellOf(day.date, c.firstMonday);
    const x = cx(col);
    const y = cy(row);
    // Each set of marks is one path, which keeps the file small.
    if (day.count === 0) dots.push(`M${n(x)} ${n(y)}h0`);
    else {
      const s = side(day.count);
      squares.push(`M${n(x - s / 2)} ${n(y - s / 2)}h${n(s)}v${n(s)}h${n(-s)}z`);
    }
  }
  out.push(`<path d="${dots.join('')}" stroke="${p.muted}" stroke-opacity=".45" stroke-width="2.6" stroke-linecap="round"/>`);
  out.push(`<path d="${squares.join('')}" fill="${p.ink}"/>`);

  // Weekly totals (real data).
  const maxWeek = Math.max(1, ...c.weeklyTotals);
  const bars = c.weeklyTotals.map((t, col) => {
    if (t === 0) return '';
    const h = Math.max(1.5, (barMax * t) / maxWeek);
    return `<rect x="${n(cx(col) - pitch * 0.22)}" y="${n(barBase - h)}" width="${n(pitch * 0.44)}" height="${n(h)}"/>`;
  });
  out.push(`<g fill="${p.ink}" fill-opacity=".8">${bars.join('')}</g>`);
  out.push(`<g class="hair" stroke-opacity=".35">${line(x0, barBase, W - M, barBase)}</g>`);
  out.push(text(x0 - 12, barBase - 2, 'WEEK', { class: 'mono muted', 'font-size': 10, 'text-anchor': 'end' }));
  out.push(text(x0 - 12, barBase - barMax + 6, String(maxWeek), { class: 'mono muted', 'font-size': 10, 'text-anchor': 'end' }));

  // Annotations (real data): frames on the longest streak, a ring on the peak day.
  const notes: { x: number; fromY: number; label: string }[] = [];
  if (c.streak) {
    const frames: string[] = [];
    let lastX = 0;
    let lastY = 0;
    for (let t = Date.parse(`${c.streak.start}T00:00:00Z`); t <= Date.parse(`${c.streak.end}T00:00:00Z`); t += 86_400_000) {
      const { col, row } = cellOf(new Date(t).toISOString().slice(0, 10), c.firstMonday);
      lastX = cx(col);
      lastY = cy(row);
      frames.push(`<rect x="${n(lastX - 10)}" y="${n(lastY - 10)}" width="20" height="20"/>`);
    }
    out.push(`<g fill="none" stroke="${p.ink}" stroke-opacity=".55" stroke-width="1">${frames.join('')}</g>`);
    notes.push({ x: lastX, fromY: lastY + 10, label: `LONGEST STREAK · ${c.streak.length} ${c.streak.length === 1 ? 'DAY' : 'DAYS'} · ${shortDate(c.streak.start)} → ${shortDate(c.streak.end)}` });
  }
  if (c.peak) {
    const { col, row } = cellOf(c.peak.date, c.firstMonday);
    out.push(`<circle cx="${n(cx(col))}" cy="${n(cy(row))}" r="13" fill="none" stroke="${p.ink}" stroke-width="1.25"/>`);
    notes.push({ x: cx(col), fromY: cy(row) + 13, label: `PEAK · ${shortDate(c.peak.date)} · ${c.peak.count}` });
  }
  // Leader lines drop to a label band below the bars. Labels run away from
  // the other leader lines: right-hand notes read leftwards with the leftmost
  // on top, left-hand notes read rightwards with the rightmost on top.
  const runsLeft = (x: number) => x > W - 320;
  notes.sort((a, b) => (runsLeft(a.x) ? a.x : -a.x) - (runsLeft(b.x) ? b.x : -b.x));
  notes.forEach((note, i) => {
    const ly = barBase + 24 + i * 20;
    const right = runsLeft(note.x);
    out.push(line(note.x, note.fromY, note.x, ly - 4, { stroke: p.muted, 'stroke-width': 1, 'stroke-dasharray': '2 3' }));
    out.push(line(note.x, ly - 4, right ? note.x - 8 : note.x + 8, ly - 4, { stroke: p.muted, 'stroke-width': 1 }));
    out.push(text(right ? note.x - 12 : note.x + 12, ly, note.label, { class: 'mono ink', 'font-size': 10.5, 'text-anchor': right ? 'end' : 'start' }));
  });

  // Legend.
  const ly = H - 14;
  const legend: string[] = [];
  legend.push(text(M, ly, 'DATA', { class: 'mono ink', 'font-size': 10.5 }));
  legend.push(`<rect x="${M + 46}" y="${ly - 9}" width="9" height="9" fill="${p.ink}"/>` + text(M + 62, ly, 'DAY · SIZE = CONTRIBUTIONS', { class: 'mono muted', 'font-size': 10.5 }));
  legend.push(`<circle cx="${M + 270}" cy="${ly - 4}" r="1.6" fill="${p.muted}"/>` + text(M + 280, ly, 'NONE', { class: 'mono muted', 'font-size': 10.5 }));
  legend.push(`<rect x="${M + 330}" y="${ly - 10}" width="5" height="10" fill="${p.ink}" fill-opacity=".8"/>` + text(M + 342, ly, 'WEEKLY TOTAL', { class: 'mono muted', 'font-size': 10.5 }));
  legend.push(`<rect x="${M + 446}" y="${ly - 9}" width="9" height="9" fill="none" stroke="${p.ink}" stroke-opacity=".55"/>` + text(M + 462, ly, 'STREAK', { class: 'mono muted', 'font-size': 10.5 }));
  legend.push(`<circle cx="${M + 528}" cy="${ly - 4.5}" r="5" fill="none" stroke="${p.ink}"/>` + text(M + 540, ly, 'PEAK', { class: 'mono muted', 'font-size': 10.5 }));
  legend.push(
    line(W - M - 312, ly - 10, W - M - 312, ly + 1, { stroke: p.accent, 'stroke-width': 1.5 }) +
      text(W - M, ly, animated ? 'DECORATIVE · SCAN LINE, ENCODES NOTHING' : 'DECORATIVE · SCAN LINE OMITTED HERE', { class: 'mono ink', 'font-size': 10.5, 'text-anchor': 'end' }),
  );
  out.push(legend.join(''));

  // The scan line (decorative).
  if (animated) {
    out.push(
      `<g class="motion">` +
        line(x0, y0 - 4, x0, barBase, { stroke: p.accent, 'stroke-width': 1.5, 'stroke-opacity': 0.7 }) +
        `<circle cx="${n(x0)}" cy="${n(y0 - 4)}" r="3" fill="${p.accent}"/>` +
        `<animateTransform attributeName="transform" type="translate" values="0 0;${n(W - M - x0)} 0" dur="36s" repeatCount="indefinite"/>` +
        `</g>`,
    );
  }

  out.push(`</svg>\n`);
  return out.join('');
}
