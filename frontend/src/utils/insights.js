export const PERIOD_DAYS = 84; // 12 full weeks

const DAY_MS = 24 * 60 * 60 * 1000;

// LeetCode's calendar uses UTC days, so the period is built in UTC as well.
export function getPeriod(days = PERIOD_DAYS) {
  const now = new Date();
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const start = new Date(end.getTime() - (days - 1) * DAY_MS);
  return { start, end, days };
}

function formatDate(date, withYear) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

export function formatRange({ start, end }) {
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  return `${formatDate(start, !sameYear)} – ${formatDate(end, true)}`;
}

export const STREAK_TARGET = 14; // a streak this long earns full streak points
export const STEADY_WEEK_DAYS = 3; // active days a 7-day block needs to count as steady

export function summarize(days, previousTotal) {
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const activeDays = days.filter((day) => day.count > 0).length;

  let longestStreak = 0;
  let run = 0;
  for (const day of days) {
    run = day.count > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }

  const blocks = [];
  for (let i = 0; i < days.length; i += 7) blocks.push(days.slice(i, i + 7));
  const steadyBlocks = blocks.filter(
    (block) => block.filter((day) => day.count > 0).length >= STEADY_WEEK_DAYS
  ).length;

  const coverage = days.length ? activeDays / days.length : 0;
  const streakScore = Math.min(longestStreak / STREAK_TARGET, 1);
  const spreadScore = blocks.length ? steadyBlocks / blocks.length : 0;
  const score = Math.round(
    100 * (0.6 * coverage + 0.25 * streakScore + 0.15 * spreadScore)
  );

  const change =
    previousTotal > 0
      ? Math.round(((total - previousTotal) / previousTotal) * 100)
      : null;

  return {
    total,
    activeDays,
    totalDays: days.length,
    coveragePercent: Math.round(coverage * 100),
    longestStreak,
    score,
    change,
    previousTotal,
    steadyBlocks,
    blockCount: blocks.length,
  };
}

export const parseDay = (iso) => new Date(`${iso}T00:00:00Z`);
