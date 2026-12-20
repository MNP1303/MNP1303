// Real activity data: fetches the GitHub contribution calendar and turns it
// into the passing-network model. Nothing in this file is decorative.

export interface Day {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface Snapshot {
  login: string;
  fetchedAt: string; // ISO timestamp
  source: string;
  days: Day[];
}

export interface MonthNode {
  key: string; // YYYY-MM
  label: string; // JAN
  year: number;
  total: number;
  activeDays: number;
  /** Contributions per weekday, Monday first. */
  weekdays: number[];
  /** Activity-weighted mean weekday, 0 = Monday … 6 = Sunday. Null for an empty month. */
  meanWeekday: number | null;
  /** True when the calendar does not cover the whole month (the current month). */
  partial: boolean;
}

export interface Pass {
  from: number;
  to: number;
  /** The smaller of the two months' totals. A sequence pass joins an active month to the next active month. */
  weight: number;
  kind: 'sequence' | 'rhythm';
  similarity: number | null;
}

export interface Stats {
  total: number;
  activeDays: number;
  busiestMonth: MonthNode | null;
  topWeekday: string | null;
  longestStreak: number;
  from: string;
  to: string;
}

export interface NetworkModel {
  login: string;
  fetchedAt: string;
  months: MonthNode[];
  /** Days with at least one contribution inside the window. */
  activeDays: Day[];
  passes: Pass[];
  stats: Stats;
}

export interface ModelOptions {
  months: number;
  similarityThreshold: number;
  maxSimilarityLinks: number;
}

export const MONTH_LABELS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const WEEKDAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

function parseDay(date: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date in snapshot: ${date}`);
  return new Date(`${date}T00:00:00Z`);
}

function mondayIndex(d: Date): number {
  return (d.getUTCDay() + 6) % 7;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export function deriveModel(snapshot: Snapshot, options: ModelOptions): NetworkModel {
  const days = [...snapshot.days]
    .filter((d) => Number.isInteger(d.count) && d.count >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) throw new Error('The snapshot has no days.');

  const firstDate = parseDay(days[0].date);
  const lastDate = parseDay(days[days.length - 1].date);
  const endY = lastDate.getUTCFullYear();
  const endM = lastDate.getUTCMonth();

  // The last N calendar months, ending with the month of the latest day.
  const months: MonthNode[] = [];
  for (let i = options.months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(endY, endM - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const monthStart = d;
    const monthEnd = new Date(Date.UTC(y, m + 1, 0));
    months.push({
      key: `${y}-${String(m + 1).padStart(2, '0')}`,
      label: MONTH_LABELS[m],
      year: y,
      total: 0,
      activeDays: 0,
      weekdays: [0, 0, 0, 0, 0, 0, 0],
      meanWeekday: null,
      partial: monthStart < firstDate || monthEnd > lastDate,
    });
  }
  const byKey = new Map(months.map((m, i) => [m.key, i]));
  const windowStart = `${months[0].key}-01`;
  const inWindow = days.filter((d) => d.date >= windowStart);

  for (const day of inWindow) {
    const idx = byKey.get(day.date.slice(0, 7));
    if (idx === undefined) continue;
    const node = months[idx];
    node.total += day.count;
    if (day.count > 0) node.activeDays += 1;
    node.weekdays[mondayIndex(parseDay(day.date))] += day.count;
  }
  for (const m of months) {
    if (m.total > 0) m.meanWeekday = m.weekdays.reduce((acc, c, i) => acc + c * i, 0) / m.total;
  }

  // Passes: each active month plays the ball on to the next active month.
  const passes: Pass[] = [];
  const activeIdx = months.map((m, i) => (m.total > 0 ? i : -1)).filter((i) => i >= 0);
  const linked = new Set<string>();
  for (let k = 1; k < activeIdx.length; k++) {
    const a = activeIdx[k - 1];
    const b = activeIdx[k];
    passes.push({ from: a, to: b, weight: Math.min(months[a].total, months[b].total), kind: 'sequence', similarity: null });
    linked.add(`${a}-${b}`);
  }

  // Long balls between other pairs of months with a similar weekly rhythm.
  const candidates: Pass[] = [];
  for (let i = 0; i < months.length; i++) {
    for (let j = i + 1; j < months.length; j++) {
      if (months[i].total === 0 || months[j].total === 0 || linked.has(`${i}-${j}`)) continue;
      const sim = cosine(months[i].weekdays, months[j].weekdays);
      if (sim >= options.similarityThreshold) {
        candidates.push({ from: i, to: j, weight: Math.min(months[i].total, months[j].total), kind: 'rhythm', similarity: sim });
      }
    }
  }
  candidates.sort((x, y) => (y.similarity ?? 0) - (x.similarity ?? 0) || y.weight - x.weight || x.from - y.from);
  passes.push(...candidates.slice(0, options.maxSimilarityLinks));

  // Summary statistics over the same window.
  const total = months.reduce((a, m) => a + m.total, 0);
  const activeDays = months.reduce((a, m) => a + m.activeDays, 0);
  const busiest = months.reduce<MonthNode | null>((best, m) => (m.total > 0 && (!best || m.total > best.total) ? m : best), null);
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  months.forEach((m) => m.weekdays.forEach((c, i) => (weekdayTotals[i] += c)));
  const maxWd = Math.max(...weekdayTotals);
  let streak = 0;
  let longest = 0;
  let prev: Date | null = null;
  for (const day of inWindow) {
    const d = parseDay(day.date);
    const consecutive = prev !== null && d.getTime() - prev.getTime() === 86_400_000;
    if (day.count > 0) {
      streak = consecutive && streak > 0 ? streak + 1 : 1;
      longest = Math.max(longest, streak);
    } else {
      streak = 0;
    }
    prev = d;
  }

  return {
    login: snapshot.login,
    fetchedAt: snapshot.fetchedAt,
    months,
    activeDays: inWindow.filter((d) => d.count > 0),
    passes,
    stats: {
      total,
      activeDays,
      busiestMonth: busiest,
      topWeekday: maxWd > 0 ? WEEKDAY_LABELS[weekdayTotals.indexOf(maxWd)] : null,
      longestStreak: longest,
      from: inWindow[0]?.date ?? windowStart,
      to: days[days.length - 1].date,
    },
  };
}

const QUERY = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;

/** Reads the public contribution calendar (the last year) through the GraphQL API. */
export async function fetchSnapshot(login: string, token: string, now = new Date()): Promise<Snapshot> {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'profile-passing-network',
    },
    body: JSON.stringify({ query: QUERY, variables: { login } }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL request failed with HTTP ${res.status}`);
  const body = (await res.json()) as any;
  if (body.errors?.length) throw new Error(`GitHub GraphQL error: ${body.errors.map((e: any) => e.message).join('; ')}`);
  const weeks = body.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!Array.isArray(weeks)) throw new Error(`No contribution calendar returned for ${login}`);
  const days: Day[] = weeks
    .flatMap((w: any) => w.contributionDays)
    .map((d: any) => ({ date: String(d.date), count: Number(d.contributionCount) }));
  return {
    login,
    fetchedAt: now.toISOString(),
    source: 'GitHub GraphQL API: user.contributionsCollection.contributionCalendar',
    days,
  };
}

// ── Season calendar ────────────────────────────────────────────────────────

export interface Streak {
  start: string;
  end: string;
  length: number;
}

export interface CalendarModel {
  login: string;
  fetchedAt: string;
  /** The Monday that starts the first column. */
  firstMonday: string;
  /** Every day in the snapshot, oldest first. */
  days: Day[];
  /** Number of Monday-first week columns. */
  weeks: number;
  weeklyTotals: number[];
  total: number;
  activeDays: number;
  max: number;
  /** The single busiest day (the earliest one on a tie). */
  peak: Day | null;
  /** The longest run of consecutive active days (the earliest one on a tie). */
  streak: Streak | null;
}

const DAY_MS = 86_400_000;

/** Column and row of a day in a Monday-first calendar that starts on `firstMonday`. */
export function cellOf(date: string, firstMonday: string): { col: number; row: number } {
  const d = parseDay(date);
  const col = Math.floor((d.getTime() - parseDay(firstMonday).getTime()) / (7 * DAY_MS));
  return { col, row: mondayIndex(d) };
}

export function deriveCalendar(snapshot: Snapshot): CalendarModel {
  const days = [...snapshot.days]
    .filter((d) => Number.isInteger(d.count) && d.count >= 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (days.length === 0) throw new Error('The snapshot has no days.');

  const first = parseDay(days[0].date);
  const firstMonday = new Date(first.getTime() - mondayIndex(first) * DAY_MS).toISOString().slice(0, 10);
  const weeks = cellOf(days[days.length - 1].date, firstMonday).col + 1;
  const weeklyTotals = new Array<number>(weeks).fill(0);

  let peak: Day | null = null;
  let best: Streak | null = null;
  let runStart: string | null = null;
  let runLength = 0;
  let prev: Date | null = null;
  for (const day of days) {
    weeklyTotals[cellOf(day.date, firstMonday).col] += day.count;
    if (day.count > 0 && (!peak || day.count > peak.count)) peak = day;
    const d = parseDay(day.date);
    const consecutive = prev !== null && d.getTime() - prev.getTime() === DAY_MS;
    if (day.count > 0) {
      if (consecutive && runLength > 0) runLength += 1;
      else {
        runStart = day.date;
        runLength = 1;
      }
      if (!best || runLength > best.length) best = { start: runStart!, end: day.date, length: runLength };
    } else {
      runLength = 0;
    }
    prev = d;
  }

  return {
    login: snapshot.login,
    fetchedAt: snapshot.fetchedAt,
    firstMonday,
    days,
    weeks,
    weeklyTotals,
    total: days.reduce((a, d) => a + d.count, 0),
    activeDays: days.filter((d) => d.count > 0).length,
    max: Math.max(0, ...days.map((d) => d.count)),
    peak,
    streak: best,
  };
}
