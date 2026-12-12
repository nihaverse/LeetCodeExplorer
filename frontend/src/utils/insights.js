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
