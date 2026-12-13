import { Flame, Lightbulb, ThumbsUp } from "lucide-react";
import { parseDay, summarize } from "../../utils/insights";

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const weekdayIndex = (iso) => (parseDay(iso).getUTCDay() + 6) % 7; // Monday = 0
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function weekdayStats(days) {
  const stats = WEEKDAYS.map(() => ({ total: 0, active: 0, count: 0 }));
  days.forEach((day) => {
    const entry = stats[weekdayIndex(day.date)];
    entry.total += day.count;
    entry.count += 1;
    if (day.count > 0) entry.active += 1;
  });
  return stats;
}

function strongestSignal(stats) {
  const top = Math.max(...stats.map((entry) => entry.total));
  const names = stats
    .map((entry, index) => (entry.total === top ? WEEKDAYS[index] : null))
    .filter(Boolean);

  if (names.length === 1) {
    return {
      icon: ThumbsUp,
      iconClass: "bg-secondary/20 text-secondary",
      title: `Protect your ${names[0]} rhythm`,
      body: `${names[0]} is your strongest day, with ${plural(top, "submission")} in this period. Keep that slot protected.`,
    };
  }

  return {
    icon: ThumbsUp,
    iconClass: "bg-secondary/20 text-secondary",
    title: "Protect your strongest days",
    body: `${names.length === 2 ? names.join(" and ") : `${names.length} weekdays`} tie at ${plural(top, "submission")} each. Keep those slots protected.`,
  };
}

function gapSignal(days, stats) {
  const candidates = stats
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => entry.count > 0 && entry.active < entry.count)
    .sort(
      (a, b) =>
        a.active / a.count - b.active / b.count ||
        a.total - b.total ||
        a.index - b.index
    );

  if (candidates.length === 0) {
    return {
      icon: Lightbulb,
      iconClass: "bg-gold/20 text-gold",
      title: "Every weekday has activity",
      body: "You submitted on every day of this period, so there is no weekday gap to close.",
    };
  }

  const weak = candidates[0];
  const name = WEEKDAYS[weak.index];

  const boosted = days.map((day) =>
    weekdayIndex(day.date) === weak.index && day.count === 0
      ? { ...day, count: 1 }
      : day
  );
  const now = summarize(days, 0).score;
  const projected = summarize(boosted, 0).score;

  return {
    icon: Lightbulb,
    iconClass: "bg-gold/20 text-gold",
    title: `Close the ${name} gap`,
    body: `You were active on ${weak.active} of ${weak.count} ${name}s. Submitting on every ${name} would lift your consistency score from ${now} to ${projected}.`,
  };
}

function trailing(days, from, active) {
  let n = 0;
  for (let i = from; i >= 0; i--) {
    if (days[i].count > 0 === active) n += 1;
    else break;
  }
  return n;
}

function runSignal(days) {
  const last = days.length - 1;
  // Today (UTC) may have just started, so an empty today does not break yesterday's run.
  const end = days[last].count > 0 ? last : last - 1;
  const run = end >= 0 ? trailing(days, end, true) : 0;

  if (run > 0) {
    const throughYesterday = end !== last;
    return {
      icon: Flame,
      iconClass: "bg-primary/20 text-primary",
      title: "Keep the run going",
      body: `You are on a ${plural(run, "day")} run${throughYesterday ? " through yesterday" : ""}. ${throughYesterday ? "A submission today extends it." : "Submit again tomorrow to extend it."}`,
    };
  }

  const idle = trailing(days, last, false);
  return {
    icon: Flame,
    iconClass: "bg-primary/20 text-primary",
    title: "Restart your run",
    body: `No submissions for ${plural(idle, "day")}. One submission today starts a new run.`,
  };
}

function weekGoal(days) {
  let best = 0;
  for (let i = 0; i + 7 <= days.length; i++) {
    const active = days.slice(i, i + 7).filter((day) => day.count > 0).length;
    best = Math.max(best, active);
  }
  const lastSeven = days.slice(-7).filter((day) => day.count > 0).length;

  if (best === 0) return "Make one submission to start a week";
  if (lastSeven >= best) {
    return `Beat your best week of ${plural(best, "active day")}`;
  }
  return `Match your best week: ${plural(best, "active day")} (last 7 days: ${lastSeven})`;
}

function InsightsCoaching({ insights }) {
  if (insights.status === "idle" || insights.status === "error") return null;

  const ready = insights.status === "ready";
  const days = ready ? insights.data.days : [];
  const total = days.reduce((sum, day) => sum + day.count, 0);

  const signals =
    ready && total > 0
      ? (() => {
          const stats = weekdayStats(days);
          return [strongestSignal(stats), gapSignal(days, stats), runSignal(days)];
        })()
      : [];

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-primary">
        COACHING SIGNALS
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold">
        Consistency coaching
      </h2>
      <p className="mt-1 text-sm text-muted">
        Activity-only tips, based on the daily submission counts above.
      </p>

      {!ready ? (
        <p className="mt-8 text-muted">Loading...</p>
      ) : total === 0 ? (
        <p className="mt-8 text-muted">
          No submissions in this period, so there is nothing to coach yet.
        </p>
      ) : (
        <>
          <div className="mt-6 space-y-4">
            {signals.map(({ icon: Icon, iconClass, title, body }) => (
              <div
                key={title}
                className="flex items-start gap-4 rounded-2xl bg-white/[0.03] p-4"
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
                >
                  <Icon size={20} />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{title}</p>
                  <p className="mt-1 text-sm text-muted">{body}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-4 text-sm">
            <span className="text-muted">Next consistency goal</span>
            <span className="font-semibold text-primary">{weekGoal(days)}</span>
          </div>
        </>
      )}
    </section>
  );
}

export default InsightsCoaching;
