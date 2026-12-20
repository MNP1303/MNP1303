// Small helpers for writing SVG by hand, plus the shared motion helpers.

import { MONO, SANS, type Palette } from './theme.ts';

export function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Rounds to two decimals so the files stay small and diffs stay stable. */
export function n(value: number): string {
  const r = Math.round(value * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
}

export interface Point {
  x: number;
  y: number;
}

export function attrs(map: Record<string, string | number | null | undefined | false>): string {
  return Object.entries(map)
    .flatMap(([k, v]) => (v === null || v === undefined || v === false ? [] : [` ${k}="${esc(typeof v === 'number' ? n(v) : v)}"`]))
    .join('');
}

export function text(x: number, y: number, content: string, a: Record<string, string | number | null | undefined> = {}): string {
  return `<text${attrs({ x, y, ...a })}>${esc(content)}</text>`;
}

export function line(x1: number, y1: number, x2: number, y2: number, a: Record<string, string | number | null | undefined> = {}): string {
  return `<line${attrs({ x1, y1, x2, y2, ...a })}/>`;
}

/**
 * Shared stylesheet. Motion is CSS or SMIL inside the SVG; when the reader
 * asks for reduced motion the moving parts are hidden and nothing animates.
 */
export function baseStyle(p: Palette, extra = ''): string {
  return `<style>
.sans{font-family:${SANS}}
.mono{font-family:${MONO};letter-spacing:.08em}
.ink{fill:${p.ink}}
.muted{fill:${p.muted}}
.hair{stroke:${p.line};stroke-width:1;fill:none;vector-effect:non-scaling-stroke}
${extra}
@media (prefers-reduced-motion: reduce){.motion{display:none}.flow{animation:none!important}}
</style>`;
}

/** Opens an SVG. `top` crops that many units off the top of the drawing. */
export function svgOpen(width: number, height: number, title: string, desc: string, idPrefix: string, top = 0): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height - top}" viewBox="0 ${top} ${width} ${height - top}" role="img" aria-labelledby="${idPrefix}-title ${idPrefix}-desc">` +
    `<title id="${idPrefix}-title">${esc(title)}</title><desc id="${idPrefix}-desc">${esc(desc)}</desc>`
  );
}

/** Path through the points as straight passes. */
export function polyline(points: Point[]): string {
  return points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${n(pt.x)} ${n(pt.y)}`).join(' ');
}

/**
 * SMIL motion that travels each pass with an ease and pauses on every node,
 * like a ball being received and played on. Returns attributes for
 * <animateMotion>. The route should start and end on the same point so the
 * loop is seamless.
 */
export function passMotion(points: Point[], travelSeconds = 1.6, holdSeconds = 0.9): string {
  if (points.length < 2) return '';
  const lengths = points.slice(1).map((pt, i) => Math.hypot(pt.x - points[i].x, pt.y - points[i].y));
  const total = lengths.reduce((a, b) => a + b, 0) || 1;
  const legs = lengths.length;
  const duration = legs * (travelSeconds + holdSeconds);
  const keyTimes: number[] = [0];
  const keyPoints: number[] = [0];
  const splines: string[] = [];
  let t = 0;
  let d = 0;
  for (let i = 0; i < legs; i++) {
    t += travelSeconds;
    d += lengths[i];
    keyTimes.push(t / duration);
    keyPoints.push(d / total);
    splines.push('0.45 0 0.55 1');
    t += holdSeconds;
    keyTimes.push(Math.min(1, t / duration));
    keyPoints.push(d / total);
    splines.push('0 0 1 1');
  }
  keyTimes[keyTimes.length - 1] = 1;
  keyPoints[keyPoints.length - 1] = 1;
  const fmt = (v: number) => (Math.round(v * 10000) / 10000).toString();
  return attrs({
    dur: `${n(duration)}s`,
    repeatCount: 'indefinite',
    calcMode: 'spline',
    keyTimes: keyTimes.map(fmt).join(';'),
    keyPoints: keyPoints.map(fmt).join(';'),
    keySplines: splines.join(';'),
    path: polyline(points),
  });
}
