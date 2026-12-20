import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cellOf, deriveCalendar, deriveModel, type Day, type Snapshot } from '../src/contributions.ts';

const OPTIONS = { months: 12, similarityThreshold: 0.9, maxSimilarityLinks: 4 };

/** A year of days in 2025 with counts given by `count(date)`. */
function year(count: (d: Date) => number): Snapshot {
  const days: Day[] = [];
  for (let t = Date.UTC(2025, 0, 1); t <= Date.UTC(2025, 11, 31); t += 86_400_000) {
    const d = new Date(t);
    days.push({ date: d.toISOString().slice(0, 10), count: count(d) });
  }
  return { login: 'someone', fetchedAt: '2026-01-01T00:00:00Z', source: 'test', days };
}

test('one node per month, totals add up', () => {
  const snap = year((d) => (d.getUTCDate() === 1 ? 2 : 0));
  const model = deriveModel(snap, OPTIONS);
  assert.equal(model.months.length, 12);
  assert.deepEqual(model.months.map((m) => m.key), Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`));
  assert.equal(model.stats.total, 24);
  assert.equal(model.stats.activeDays, 12);
  assert.equal(model.activeDays.length, 12);
});

test('average weekday follows when the work happens', () => {
  // Mondays only in March, Sundays only in May.
  const model = deriveModel(
    year((d) => {
      const wd = (d.getUTCDay() + 6) % 7;
      if (d.getUTCMonth() === 2 && wd === 0) return 1;
      if (d.getUTCMonth() === 4 && wd === 6) return 3;
      return 0;
    }),
    OPTIONS,
  );
  assert.equal(model.months[2].meanWeekday, 0);
  assert.equal(model.months[4].meanWeekday, 6);
  assert.equal(model.months[0].meanWeekday, null);
  assert.equal(model.stats.topWeekday, 'SUN');
});

test('passes join each active month to the next, across gaps', () => {
  const active = new Set([1, 2, 6, 11]);
  const model = deriveModel(year((d) => (active.has(d.getUTCMonth()) && d.getUTCDate() < 4 ? 1 : 0)), OPTIONS);
  const seq = model.passes.filter((p) => p.kind === 'sequence').map((p) => [p.from, p.to]);
  assert.deepEqual(seq, [[1, 2], [2, 6], [6, 11]]);
  for (const p of model.passes) {
    assert.ok(model.months[p.from].total > 0 && model.months[p.to].total > 0);
    assert.equal(p.weight, Math.min(model.months[p.from].total, model.months[p.to].total));
  }
});

test('long balls only join similar, not already linked months, and respect the limit', () => {
  // Every month has the same weekly rhythm, so all pairs are similar.
  const model = deriveModel(year((d) => (d.getUTCDay() === 3 ? 1 : 0)), OPTIONS);
  const rhythm = model.passes.filter((p) => p.kind === 'rhythm');
  assert.equal(rhythm.length, OPTIONS.maxSimilarityLinks);
  for (const p of rhythm) {
    assert.ok(p.to - p.from >= 2, 'consecutive active months are already joined by a pass');
    assert.ok((p.similarity ?? 0) >= OPTIONS.similarityThreshold);
  }
  const none = deriveModel(year((d) => (d.getUTCDay() === 3 ? 1 : 0)), { ...OPTIONS, maxSimilarityLinks: 0 });
  assert.equal(none.passes.filter((p) => p.kind === 'rhythm').length, 0);
});

test('longest streak counts consecutive active days', () => {
  const model = deriveModel(
    year((d) => {
      const m = d.getUTCMonth();
      const day = d.getUTCDate();
      if (m === 3 && day >= 10 && day <= 16) return 1; // 7 days
      if (m === 8 && day >= 1 && day <= 3) return 5; // 3 days
      return 0;
    }),
    OPTIONS,
  );
  assert.equal(model.stats.longestStreak, 7);
  assert.equal(model.stats.busiestMonth?.key, '2025-09');
});

test('the window ends with the latest month in the snapshot', () => {
  const snap = year(() => 1);
  snap.days.push({ date: '2026-01-05', count: 4 });
  const model = deriveModel(snap, OPTIONS);
  assert.equal(model.months[0].key, '2025-02');
  assert.equal(model.months[11].key, '2026-01');
  assert.equal(model.months[11].partial, true);
  assert.equal(model.months[5].partial, false);
});

test('an empty calendar is an error, not a blank chart', () => {
  assert.throws(() => deriveModel({ login: 'x', fetchedAt: '', source: '', days: [] }, OPTIONS));
});

test('calendar: Monday-first columns, weekly totals, peak and streak', () => {
  // 2025-01-01 is a Wednesday, so the first column starts on Monday 30 December 2024.
  const cal = deriveCalendar(
    year((d) => {
      const m = d.getUTCMonth();
      const day = d.getUTCDate();
      if (m === 1 && day >= 3 && day <= 9) return 2; // 7-day streak, 3–9 Feb
      if (m === 5 && day === 20) return 9; // peak
      if (m === 5 && day === 21) return 9; // tie: the earlier day wins
      return 0;
    }),
  );
  assert.equal(cal.firstMonday, '2024-12-30');
  assert.deepEqual(cellOf('2025-01-01', cal.firstMonday), { col: 0, row: 2 });
  assert.deepEqual(cellOf('2025-01-06', cal.firstMonday), { col: 1, row: 0 });
  assert.equal(cal.weeks, cellOf('2025-12-31', cal.firstMonday).col + 1);
  assert.equal(cal.weeklyTotals.reduce((a, b) => a + b, 0), cal.total);
  assert.equal(cal.total, 7 * 2 + 18);
  assert.equal(cal.activeDays, 9);
  assert.deepEqual(cal.peak, { date: '2025-06-20', count: 9 });
  assert.deepEqual(cal.streak, { start: '2025-02-03', end: '2025-02-09', length: 7 });
});

test('calendar: a year with no activity has no peak or streak', () => {
  const cal = deriveCalendar(year(() => 0));
  assert.equal(cal.peak, null);
  assert.equal(cal.streak, null);
  assert.equal(cal.total, 0);
});
