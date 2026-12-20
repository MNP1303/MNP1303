// node src/build.ts
// Renders every SVG in assets/ and README.md from profile.config.json and
// data/contributions.json. Needs no network access and no token.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { heroSvg } from './banner.ts';
import { loadConfig, ROOT, type ProfileConfig } from './config.ts';
import { calendarSvg } from './calendar.ts';
import { deriveCalendar, deriveModel, type CalendarModel, type NetworkModel, type Snapshot } from './contributions.ts';
import { monogramSvg } from './monogram.ts';
import { networkSvg } from './network.ts';
import { renderReadme } from './readme.ts';
import type { Mode } from './theme.ts';

export const SNAPSHOT_PATH = path.join(ROOT, 'data', 'contributions.json');

export function loadSnapshot(file = SNAPSHOT_PATH): Snapshot {
  return JSON.parse(readFileSync(file, 'utf8')) as Snapshot;
}

export function loadModel(cfg: ProfileConfig, file = SNAPSHOT_PATH): NetworkModel {
  return deriveModel(loadSnapshot(file), cfg.network);
}

export function loadCalendar(file = SNAPSHOT_PATH): CalendarModel {
  return deriveCalendar(loadSnapshot(file));
}

/** Every generated file, keyed by its path relative to the repository root. */
export function renderAll(cfg: ProfileConfig, model: NetworkModel, calendar: CalendarModel): Map<string, string> {
  const files = new Map<string, string>();
  for (const mode of ['dark', 'light'] as Mode[]) {
    files.set(`assets/hero-${mode}.svg`, heroSvg(cfg, mode, true));
    files.set(`assets/hero-${mode}-static.svg`, heroSvg(cfg, mode, false));
    files.set(`assets/network-${mode}.svg`, networkSvg(model, mode, true, cfg.network.similarityThreshold));
    files.set(`assets/network-${mode}-static.svg`, networkSvg(model, mode, false, cfg.network.similarityThreshold));
    files.set(`assets/calendar-${mode}.svg`, calendarSvg(calendar, mode, true));
    files.set(`assets/calendar-${mode}-static.svg`, calendarSvg(calendar, mode, false));
    files.set(`assets/monogram-${mode}.svg`, monogramSvg(mode, cfg.identity.monogramLabel));
  }
  files.set('README.md', renderReadme(cfg, model, calendar));
  return files;
}

if (import.meta.main) {
  const cfg = loadConfig();
  const model = loadModel(cfg);
  const calendar = loadCalendar();
  for (const [rel, content] of renderAll(cfg, model, calendar)) {
    const file = path.join(ROOT, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
    console.log(`wrote ${rel} (${(Buffer.byteLength(content) / 1024).toFixed(1)} KB)`);
  }
}
