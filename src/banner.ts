// Hero banner: identity on the left, a diagram on the right that reads both
// as a software architecture and as a football passing network (an XI in a
// 4-3-3, attacking left to right). Everything here is decorative; it does
// not encode any data.

import type { City, ProfileConfig } from './config.ts';
import { monogramGroup } from './monogram.ts';
import { PALETTES, type Mode } from './theme.ts';
import { baseStyle, line, n, passMotion, polyline, svgOpen, text, type Point } from './svg.ts';

export const HERO = { width: 1200, height: 500 };

interface XiNode {
  u: number;
  v: number;
  label: string;
  shape?: 'square' | 'core';
}

// Positions on a unit pitch, goalkeeper on the left.
const XI: XiNode[] = [
  { u: 0.05, v: 0.5, label: 'CLIENT' },
  { u: 0.26, v: 0.12, label: 'CDN' },
  { u: 0.26, v: 0.37, label: 'AUTH' },
  { u: 0.26, v: 0.63, label: 'API' },
  { u: 0.26, v: 0.88, label: 'CACHE' },
  { u: 0.52, v: 0.24, label: 'QUEUE' },
  { u: 0.52, v: 0.5, label: 'CORE', shape: 'core' },
  { u: 0.52, v: 0.76, label: 'STORE', shape: 'square' },
  { u: 0.79, v: 0.16, label: 'WORKER' },
  { u: 0.79, v: 0.5, label: 'SEARCH' },
  { u: 0.79, v: 0.84, label: 'EVENTS' },
];

// The move the ball follows: build-up, switch of play, recycle to the keeper.
const ROUTE = [0, 2, 3, 6, 5, 8, 9, 6, 7, 10, 4, 0];
const EXTRA_LINKS: [number, number][] = [
  [0, 3], [1, 2], [1, 5], [2, 6], [3, 7], [5, 6], [6, 9], [7, 6], [8, 9], [9, 10], [4, 7],
];

function formatCoord(c: City): string {
  const lat = `${Math.abs(c.lat).toFixed(2)}°${c.lat >= 0 ? 'N' : 'S'}`;
  const lon = `${Math.abs(c.lon).toFixed(2)}°${c.lon >= 0 ? 'E' : 'W'}`;
  return `${c.code} ${lat} ${lon}`;
}

export function heroAlt(cfg: ProfileConfig): string {
  const id = cfg.identity;
  return (
    `${id.displayName}, ${id.role}. ${id.taglineLines.join(' ')} ` +
    `${id.cities.map((c) => c.name).join(' / ')}. ` +
    `The ${id.monogramLabel} monogram beside a diagram of eleven connected nodes, ` +
    `drawn as both a software architecture and a football passing network.`
  );
}

export function heroSvg(cfg: ProfileConfig, mode: Mode, animated: boolean): string {
  const p = PALETTES[mode];
  const { width: W, height: H } = HERO;
  const id = cfg.identity;
  // Content runs to the edges so it lines up with the README text column.
  const M = 1;
  const TOP = 34;
  const col = (W - M * 2) / 12;
  const top = 76;
  const bottom = 432;

  const out: string[] = [];
  out.push(svgOpen(W, H, `${id.displayName} — ${id.concept}`, heroAlt(cfg), `hero-${mode}`, TOP));
  out.push(
    baseStyle(
      p,
      `.flow{stroke:${p.ink};stroke-opacity:.5;stroke-width:1.5;fill:none;stroke-dasharray:2 10;animation:flow 9s linear infinite}
@keyframes flow{to{stroke-dashoffset:-48}}`,
    ),
  );
  out.push(`<rect y="${TOP}" width="${W}" height="${H - TOP}" fill="${p.canvas}"/>`);

  // 12-column grid and the two horizontal rules.
  const grid: string[] = [];
  for (let k = 0; k <= 12; k++) grid.push(line(M + k * col, top, M + k * col, bottom));
  out.push(`<g class="hair" stroke-opacity=".07">${grid.join('')}</g>`);
  out.push(`<g class="hair" stroke-opacity=".28">${line(M, top, W - M, top)}${line(M, bottom, W - M, bottom)}</g>`);

  // Header labels.
  out.push(`<g class="mono" font-size="12">`);
  out.push(text(M, 56, id.concept, { class: 'ink' }));
  out.push(text(M + col * 6, 56, id.cities.map((c) => c.name.toUpperCase()).join(' / '), { class: 'muted' }));
  out.push(text(W - M, 56, `GITHUB.COM/${id.githubLogin.toUpperCase()}`, { class: 'muted', 'text-anchor': 'end' }));
  out.push(`</g>`);

  // Identity block.
  out.push(monogramGroup(p, M, 108, 64, id.monogramLabel));
  out.push(text(M - 4, 300, id.displayName, { class: 'sans ink', 'font-size': 104, 'font-weight': 700, 'letter-spacing': -4 }));
  out.push(text(M, 346, id.role, { class: 'sans ink', 'font-size': 26, 'font-weight': 500 }));
  id.taglineLines.forEach((l, i) => out.push(text(M, 386 + i * 26, l, { class: 'sans muted', 'font-size': 19 })));

  // The cities as ticks on a longitude scale that spans them, with 15° to spare
  // on each side (one city sits in the middle of a 30° scale).
  const lons = id.cities.map((c) => c.lon);
  const lonMin = Math.floor((Math.min(...lons) - 15) / 5) * 5;
  const lonMax = Math.ceil((Math.max(...lons) + 15) / 5) * 5;
  const lonStep = lonMax - lonMin > 60 ? 15 : 5;
  const sx0 = M;
  const sx1 = M + col * 6 - 16;
  const sy = 458;
  const lx = (lon: number) => sx0 + ((lon - lonMin) / (lonMax - lonMin)) * (sx1 - sx0);
  const scale: string[] = [line(sx0, sy, sx1, sy)];
  for (let lon = lonMin; lon <= lonMax; lon += lonStep) scale.push(line(lx(lon), sy - 3, lx(lon), sy));
  out.push(`<g class="hair" stroke-opacity=".35">${scale.join('')}</g>`);
  const cities = [...id.cities].sort((a, b) => a.lon - b.lon);
  cities.forEach((c, i) => {
    const x = lx(c.lon);
    const last = i === cities.length - 1 && cities.length > 1;
    out.push(line(x, sy - 9, x, sy + 4, { stroke: p.ink, 'stroke-width': 1.5 }));
    out.push(text(last ? x - 8 : x + 8, sy + 20, formatCoord(c), { class: 'mono muted', 'font-size': 11, 'text-anchor': last ? 'end' : 'start' }));
  });
  out.push(text(W - M, sy + 20, 'FIG. 01 — ARCHITECTURE AS A PASSING NETWORK', { class: 'mono muted', 'font-size': 11, 'text-anchor': 'end' }));

  // The diagram, inside a pitch.
  const bx = M + col * 6 + 24;
  const by = 112;
  const bw = W - M - bx;
  const bh = 288;
  const at = (k: number): Point => ({ x: bx + XI[k].u * bw, y: by + XI[k].v * bh });

  const pitch: string[] = [
    `<rect x="${n(bx)}" y="${n(by)}" width="${n(bw)}" height="${n(bh)}"/>`,
    line(bx + bw / 2, by, bx + bw / 2, by + bh),
    `<circle cx="${n(bx + bw / 2)}" cy="${n(by + bh / 2)}" r="${n(bh * 0.15)}"/>`,
    `<rect x="${n(bx)}" y="${n(by + bh * 0.22)}" width="${n(bw * 0.13)}" height="${n(bh * 0.56)}"/>`,
    `<rect x="${n(bx + bw * 0.87)}" y="${n(by + bh * 0.22)}" width="${n(bw * 0.13)}" height="${n(bh * 0.56)}"/>`,
  ];
  out.push(`<g class="hair" stroke-opacity=".14">${pitch.join('')}</g>`);
  // Registration marks on the pitch corners.
  const reg = [
    [bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh],
  ].map(([x, y]) => `${line(x - 6, y, x + 6, y)}${line(x, y - 6, x, y + 6)}`);
  out.push(`<g class="hair" stroke-opacity=".5">${reg.join('')}</g>`);

  const links = new Set<string>();
  const addLink = (a: number, b: number) => links.add(a < b ? `${a}-${b}` : `${b}-${a}`);
  for (let i = 1; i < ROUTE.length; i++) addLink(ROUTE[i - 1], ROUTE[i]);
  EXTRA_LINKS.forEach(([a, b]) => addLink(a, b));
  const linkLines = [...links].map((key) => {
    const [a, b] = key.split('-').map(Number);
    const pa = at(a);
    const pb = at(b);
    return line(pa.x, pa.y, pb.x, pb.y);
  });
  out.push(`<g stroke="${p.ink}" stroke-opacity=".22" stroke-width="1">${linkLines.join('')}</g>`);

  const routePoints = ROUTE.map(at);
  if (animated) out.push(`<path class="flow" d="${polyline(routePoints)}"/>`);

  // Nodes and labels.
  const nodes = XI.map((node, k) => {
    const { x, y } = at(k);
    let mark: string;
    if (node.shape === 'square') {
      mark = `<rect x="${n(x - 6)}" y="${n(y - 6)}" width="12" height="12" fill="${p.canvas}" stroke="${p.ink}" stroke-width="1.5"/>`;
    } else if (node.shape === 'core') {
      mark = `<circle cx="${n(x)}" cy="${n(y)}" r="9" fill="${p.canvas}" stroke="${p.ink}" stroke-width="1.5"/><circle cx="${n(x)}" cy="${n(y)}" r="3" fill="${p.ink}"/>`;
    } else {
      mark = `<circle cx="${n(x)}" cy="${n(y)}" r="6" fill="${p.canvas}" stroke="${p.ink}" stroke-width="1.5"/>`;
    }
    const label = `${String(k + 1).padStart(2, '0')} ${node.label}`;
    return mark + text(x + 12, y - 11, label, { class: 'mono muted', 'font-size': 11 });
  });
  out.push(nodes.join(''));

  // The ball: decorative only.
  if (animated) {
    out.push(
      `<g class="motion"><circle r="11" fill="${p.accent}" fill-opacity=".18"/><circle r="5" fill="${p.accent}"/>` +
        `<animateMotion${passMotion(routePoints, 1.5, 1.1)}/></g>`,
    );
  } else {
    const rest = at(6);
    out.push(`<circle cx="${n(rest.x)}" cy="${n(rest.y)}" r="5" fill="${p.accent}"/>`);
  }

  out.push(`</svg>\n`);
  return out.join('');
}

