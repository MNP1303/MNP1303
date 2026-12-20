// GITHUB_TOKEN=… node src/fetch.ts
// Saves the public contribution calendar to data/contributions.json.
// The token is only sent to api.github.com and is never written or logged.
// Locally: GITHUB_TOKEN=$(gh auth token) npm run fetch

import { writeFileSync } from 'node:fs';
import { loadConfig } from './config.ts';
import { fetchSnapshot } from './contributions.ts';
import { SNAPSHOT_PATH } from './build.ts';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error('Set GITHUB_TOKEN to read the contribution calendar.');
  process.exit(1);
}

const cfg = loadConfig();
const snapshot = await fetchSnapshot(cfg.identity.githubLogin, token);
// One day per line keeps the daily diff readable.
const { days, ...head } = snapshot;
const json = JSON.stringify(head, null, 2).replace(/\n}$/, `,\n  "days": [\n${days.map((d) => `    ${JSON.stringify(d)}`).join(',\n')}\n  ]\n}`);
writeFileSync(SNAPSHOT_PATH, json + '\n');
const total = snapshot.days.reduce((a, d) => a + d.count, 0);
console.log(`saved ${snapshot.days.length} days (${total} contributions) for ${snapshot.login}`);
