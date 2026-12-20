import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadCalendar, loadModel, renderAll } from '../src/build.ts';
import { ConfigError, loadConfig, parseConfig, ROOT } from '../src/config.ts';

const cfg = loadConfig();
const model = loadModel(cfg);
const calendar = loadCalendar();
const files = renderAll(cfg, model, calendar);
const readme = files.get('README.md')!;

/** Minimal well-formedness check: every tag closes in order. */
function assertBalanced(svg: string, name: string) {
  const stack: string[] = [];
  const body = svg.replace(/<style>[\s\S]*?<\/style>/g, '');
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w:-]*)[^>]*?(\/?)>/g)) {
    const [, closing, tag, selfClosing] = m;
    if (selfClosing) continue;
    if (closing) assert.equal(stack.pop(), tag, `${name}: unexpected </${tag}>`);
    else stack.push(tag);
  }
  assert.deepEqual(stack, [], `${name}: unclosed tags`);
}

test('README.md on disk matches what the config produces', () => {
  const onDisk = readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  assert.equal(onDisk, readme, 'README.md is stale: run `npm run build`');
});

test('README uses no script, style, iframe or javascript: links', () => {
  assert.doesNotMatch(readme, /<script|<style|<iframe|<object|<embed|javascript:|style=/i);
});

test('every image has alt text and every referenced asset is generated', () => {
  const imgs = [...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(imgs.length >= 3);
  for (const img of imgs) assert.match(img, /alt="[^"]{8,}"/, img);
  const refs = [...readme.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    assert.ok(!/^https?:/.test(ref), `asset must be local: ${ref}`);
    assert.ok(files.has(ref), `missing asset: ${ref}`);
  }
});

test('assets are local, script-free, well-formed and small', () => {
  for (const [name, content] of files) {
    if (!name.endsWith('.svg')) continue;
    assert.doesNotMatch(content, /<script|<foreignObject|href=|url\(|@import/i, name);
    assertBalanced(content, name);
    assert.ok(Buffer.byteLength(content) < 20_000, `${name} is over 20 KB`);
    assert.match(content, /<title id=/, `${name} needs a title`);
  }
});

test('static variants do not move; animated ones honour reduced motion', () => {
  for (const [name, content] of files) {
    if (!name.endsWith('.svg') || name.includes('monogram')) continue;
    if (name.includes('-static')) {
      assert.doesNotMatch(content, /<animate|class="flow"|class="motion"/, name);
    } else {
      assert.match(content, /<animateMotion|<animateTransform/, name);
      assert.match(content, /prefers-reduced-motion: reduce/, name);
    }
  }
});

test('the network graphic and README describe the same real numbers', () => {
  const total = String(model.stats.total);
  assert.ok(readme.includes(`${total} contributions`));
  assert.ok(files.get('assets/network-dark.svg')!.includes(`>${total}<`));
  assert.ok(files.get('assets/calendar-dark.svg')!.includes(`${calendar.total} contributions`));
  assert.match(readme, /\*\*Decorative:\*\* the moving ball/);
  assert.match(readme, /\*\*Decorative:\*\* the scan line/);
});

test('unset contact details are left out', () => {
  const raw = JSON.parse(readFileSync(path.join(ROOT, 'profile.config.json'), 'utf8'));
  for (const key of ['linkedin', 'cv', 'email', 'website'] as const) {
    const label = { linkedin: 'LinkedIn', cv: 'CV', email: 'Email', website: 'Website' }[key];
    const contactLine = readme.split('## 06 — Contact')[1].split('\n\n')[1];
    if (raw.contact[key] === null) assert.ok(!contactLine.includes(`[${label}]`), `${label} should be hidden`);
  }
});

test('private projects never link to a repository', () => {
  for (const p of cfg.projects.filter((x) => x.visibility === 'private')) {
    const block = readme.split(`### ${p.name}`)[1].split('\n### ')[0];
    assert.doesNotMatch(block, /github\.com/, p.name);
  }
});

test('config rejects insecure links and linked private repositories', () => {
  const raw = JSON.parse(readFileSync(path.join(ROOT, 'profile.config.json'), 'utf8'));
  const insecure = structuredClone(raw);
  insecure.contact.linkedin = 'http://example.com';
  assert.throws(() => parseConfig(insecure), ConfigError);
  const leaky = structuredClone(raw);
  const priv = leaky.projects.find((p: any) => p.visibility === 'private');
  priv.links = [{ label: 'Repository', url: 'https://github.com/example/private' }];
  assert.throws(() => parseConfig(leaky), ConfigError);
  const script = structuredClone(raw);
  script.contact.website = 'javascript:alert(1)';
  assert.throws(() => parseConfig(script), ConfigError);
});
