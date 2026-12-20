// Loads and checks profile.config.json. Every personal detail, project
// description and link in the README and the banners comes from that file.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export interface Link {
  label: string;
  url: string;
}

export interface City {
  name: string;
  code: string;
  lat: number;
  lon: number;
}

export interface Project {
  name: string;
  kind: string;
  context: string;
  recognition: string | null;
  summary: string;
  contribution: string | null;
  stack: string[];
  visibility: 'public' | 'private';
  privateNote: string | null;
  links: Link[];
}

export interface ToolkitGroup {
  title: string;
  items: string[];
  evidence: Link[];
}

export interface Interest {
  label: string;
  note: string | null;
}

export interface ProfileConfig {
  identity: {
    displayName: string;
    githubLogin: string;
    monogramLabel: string;
    concept: string;
    role: string;
    taglineLines: string[];
    cities: City[];
  };
  contact: {
    github: string;
    linkedin: string | null;
    cv: string | null;
    email: string | null;
    website: string | null;
  };
  projects: Project[];
  moreProjects: (Link & { note: string })[];
  toolkit: ToolkitGroup[];
  interests: Interest[];
  network: {
    months: number;
    similarityThreshold: number;
    maxSimilarityLinks: number;
  };
}

export class ConfigError extends Error {}

function fail(where: string, message: string): never {
  throw new ConfigError(`profile.config.json → ${where}: ${message}`);
}

function text(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(where, 'expected a non-empty string');
  return value;
}

function optionalText(value: unknown, where: string): string | null {
  return value === null || value === undefined ? null : text(value, where);
}

/** Only https links (and mailto: for email) are allowed, so nothing in the README can point at an insecure or script URL. */
export function checkUrl(value: unknown, where: string, allowMailto = false): string {
  const url = text(value, where);
  if (url.startsWith('https://')) return url;
  if (allowMailto && /^mailto:[^\s@]+@[^\s@]+$/.test(url)) return url;
  // A repository-relative path, such as assets/cv.pdf.
  if (/^[\w./-]+$/.test(url) && !url.startsWith('/') && !url.includes('..')) return url;
  fail(where, `"${url}" must be an https:// URL${allowMailto ? ' or mailto:' : ''} or a path inside this repository`);
}

function optionalUrl(value: unknown, where: string, allowMailto = false): string | null {
  return value === null || value === undefined ? null : checkUrl(value, where, allowMailto);
}

function list<T>(value: unknown, where: string, each: (item: unknown, where: string) => T): T[] {
  if (!Array.isArray(value)) fail(where, 'expected a list');
  return value.map((item, i) => each(item, `${where}[${i}]`));
}

function link(value: unknown, where: string): Link {
  const v = value as Record<string, unknown>;
  return { label: text(v?.label, `${where}.label`), url: checkUrl(v?.url, `${where}.url`) };
}

function num(value: unknown, where: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(where, `expected a number from ${min} to ${max}`);
  }
  return value;
}

export function parseConfig(raw: unknown): ProfileConfig {
  const c = raw as Record<string, any>;
  if (!c || typeof c !== 'object') fail('(root)', 'expected an object');

  const id = c.identity ?? fail('identity', 'missing');
  const identity = {
    displayName: text(id.displayName, 'identity.displayName'),
    githubLogin: text(id.githubLogin, 'identity.githubLogin'),
    monogramLabel: text(id.monogramLabel, 'identity.monogramLabel'),
    concept: text(id.concept, 'identity.concept'),
    role: text(id.role, 'identity.role'),
    taglineLines: list(id.taglineLines, 'identity.taglineLines', text),
    cities: list(id.cities, 'identity.cities', (v, w) => {
      const city = v as Record<string, unknown>;
      return {
        name: text(city.name, `${w}.name`),
        code: text(city.code, `${w}.code`),
        lat: num(city.lat, `${w}.lat`, -90, 90),
        lon: num(city.lon, `${w}.lon`, -180, 180),
      };
    }),
  };
  if (!/^[A-Za-z0-9-]{1,39}$/.test(identity.githubLogin)) fail('identity.githubLogin', 'not a valid GitHub login');

  const ct = c.contact ?? fail('contact', 'missing');
  const contact = {
    github: checkUrl(ct.github, 'contact.github'),
    linkedin: optionalUrl(ct.linkedin, 'contact.linkedin'),
    cv: optionalUrl(ct.cv, 'contact.cv'),
    email: optionalUrl(ct.email, 'contact.email', true),
    website: optionalUrl(ct.website, 'contact.website'),
  };

  const projects = list(c.projects, 'projects', (v, w): Project => {
    const p = v as Record<string, unknown>;
    const visibility = p.visibility;
    if (visibility !== 'public' && visibility !== 'private') fail(`${w}.visibility`, 'expected "public" or "private"');
    const links = list(p.links, `${w}.links`, link);
    if (visibility === 'private' && links.some((l) => l.url.includes('github.com'))) {
      fail(`${w}.links`, 'a private project must not link to its repository');
    }
    return {
      name: text(p.name, `${w}.name`),
      kind: text(p.kind, `${w}.kind`),
      context: text(p.context, `${w}.context`),
      recognition: optionalText(p.recognition, `${w}.recognition`),
      summary: text(p.summary, `${w}.summary`),
      contribution: optionalText(p.contribution, `${w}.contribution`),
      stack: list(p.stack, `${w}.stack`, text),
      visibility,
      privateNote: optionalText(p.privateNote, `${w}.privateNote`),
      links,
    };
  });

  const net = c.network ?? fail('network', 'missing');
  return {
    identity,
    contact,
    projects,
    moreProjects: list(c.moreProjects, 'moreProjects', (v, w) => ({
      ...link(v, w),
      note: text((v as Record<string, unknown>).note, `${w}.note`),
    })),
    toolkit: list(c.toolkit, 'toolkit', (v, w) => {
      const g = v as Record<string, unknown>;
      return {
        title: text(g.title, `${w}.title`),
        items: list(g.items, `${w}.items`, text),
        evidence: list(g.evidence, `${w}.evidence`, link),
      };
    }),
    interests: list(c.interests, 'interests', (v, w) => ({
      label: text((v as Record<string, unknown>).label, `${w}.label`),
      note: optionalText((v as Record<string, unknown>).note, `${w}.note`),
    })),
    network: {
      months: num(net.months, 'network.months', 3, 24),
      similarityThreshold: num(net.similarityThreshold, 'network.similarityThreshold', 0, 1),
      maxSimilarityLinks: num(net.maxSimilarityLinks, 'network.maxSimilarityLinks', 0, 12),
    },
  };
}

export function loadConfig(file = path.join(ROOT, 'profile.config.json')): ProfileConfig {
  return parseConfig(JSON.parse(readFileSync(file, 'utf8')));
}
