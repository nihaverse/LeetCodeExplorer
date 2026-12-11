/**
 * Finds the profile with the highest value for a metric.
 * `entries` are the ready profiles: { username, data }.
 * `getValue(data)` returns a number, or null when the metric is not available.
 */
export function leaderOf(entries, getValue) {
  const scored = entries
    .map((entry) => ({ entry, value: getValue(entry.data) }))
    .filter((item) => typeof item.value === "number" && Number.isFinite(item.value))
    .sort((a, b) => b.value - a.value);

  if (scored.length === 0) return null;

  const best = scored[0];
  const leaders = scored
    .filter((item) => item.value === best.value)
    .map((item) => item.entry);
  const next = scored.find((item) => item.value !== best.value);

  return {
    entry: best.entry,
    leaders,
    value: best.value,
    lead: next ? best.value - next.value : null,
    tied: leaders.length > 1,
  };
}

export const formatNumber = (value) => Number(value).toLocaleString();

export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Colours follow the roster order, so a profile keeps its colour in every chart.
export const PROFILE_COLORS = [
  "var(--primary)",
  "var(--secondary)",
  "var(--gold)",
  "var(--coral)",
];
