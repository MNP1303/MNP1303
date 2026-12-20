// node src/build.ts
// Renders every SVG in assets/ and README.md from profile.config.json and
// data/contributions.json. Needs no network access and no token.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { heroSvg } from './banner.ts';
import { loadConfig, ROOT, type ProfileConfig } from './config.ts';
import { deriveModel, type NetworkModel, type Snapshot } from './contributions.ts';
import { monogramSvg } from './monogram.ts';
import { networkSvg } from './network.ts';
import { renderReadme } from './readme.ts';
import type { Mode } from './theme.ts';

export const SNAPSHOT_PATH = path.join(ROOT, 'data', 'contributions.json');

export function loadModel(cfg: ProfileConfig, file = SNAPSHOT_PATH): NetworkModel {
  const snapshot = JSON.parse(readFileSync(file, 'utf8')) as Snapshot;
  return deriveModel(snapshot, cfg.network);
}

/** Every generated file, keyed by its path relative to the repository root. */
export function renderAll(cfg: ProfileConfig, model: NetworkModel): Map<string, string> {
  const files = new Map<string, string>();
  for (const mode of ['dark', 'light'] as Mode[]) {
    files.set(`assets/hero-${mode}.svg`, heroSvg(cfg, mode, true));
    files.set(`assets/hero-${mode}-static.svg`, heroSvg(cfg, mode, false));
    files.set(`assets/network-${mode}.svg`, networkSvg(model, mode, true, cfg.network.similarityThreshold));
    files.set(`assets/network-${mode}-static.svg`, networkSvg(model, mode, false, cfg.network.similarityThreshold));
    files.set(`assets/monogram-${mode}.svg`, monogramSvg(mode, cfg.identity.monogramLabel));
  }
  files.set('README.md', renderReadme(cfg, model));
  return files;
}

if (import.meta.main) {
  const cfg = loadConfig();
  const model = loadModel(cfg);
  for (const [rel, content] of renderAll(cfg, model)) {
    const file = path.join(ROOT, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
    console.log(`wrote ${rel} (${(Buffer.byteLength(content) / 1024).toFixed(1)} KB)`);
  }
}
