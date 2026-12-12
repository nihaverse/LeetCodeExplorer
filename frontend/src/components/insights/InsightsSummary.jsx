import { Activity, CalendarCheck, Flame, Send } from "lucide-react";
import { PERIOD_DAYS, summarize } from "../../utils/insights";

function SummaryCard({ icon: Icon, iconClass, label, value, unit, note, noteClass }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-6">
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
      >
        <Icon size={20} />
      </div>

      <p className="mt-6 text-muted">{label}</p>
      <p className="mt-2 font-display text-4xl font-bold">
        {value}
        {unit && (
          <span className="ml-2 text-xl font-medium text-muted">{unit}</span>
        )}
      </p>
      <p className={`mt-2 text-sm ${noteClass ?? "text-muted"}`}>{note}</p>
    </div>
  );
}

function changeNote(stats) {
  if (stats.change === null) {
    return stats.total > 0
      ? { text: `No submissions in the previous ${PERIOD_DAYS} days`, className: "text-muted" }
      : { text: `No submissions in the last ${PERIOD_DAYS * 2} days`, className: "text-muted" };
  }
  if (stats.change === 0) {
    return { text: `Same as the previous ${PERIOD_DAYS} days`, className: "text-muted" };
  }
  const up = stats.change > 0;
  return {
    text: `${up ? "↑" : "↓"} ${Math.abs(stats.change)}% vs. previous ${PERIOD_DAYS} days`,
    className: up ? "text-secondary" : "text-coral",
  };
}

function InsightsSummary({ insights }) {
  if (insights.status === "idle") return null;

  if (insights.status === "error") {
    return (
      <p
        role="alert"
        className="rounded-2xl border border-coral/40 bg-coral/10 px-5 py-4 text-coral"
      >
        {insights.error}
      </p>
    );
  }

  const stats =
    insights.status === "ready"
      ? summarize(insights.data.days, insights.data.previousTotal)
      : null;
  const loading = !stats;
  const change = stats ? changeNote(stats) : null;

  const cards = [
    {
      icon: Send,
      iconClass: "bg-primary/15 text-primary",
      label: "Total submissions",
      value: loading ? "—" : stats.total.toLocaleString(),
      note: loading ? "Loading..." : change.text,
      noteClass: loading ? undefined : change.className,
    },
    {
      icon: CalendarCheck,
      iconClass: "bg-secondary/15 text-secondary",
      label: "Active days",
      value: loading ? "—" : stats.activeDays,
      unit: loading ? undefined : `/ ${stats.totalDays}`,
      note: loading
        ? "Loading..."
        : `${stats.coveragePercent}% of days had a submission`,
    },
    {
      icon: Flame,
      iconClass: "bg-gold/15 text-gold",
      label: "Longest streak",
      value: loading ? "—" : stats.longestStreak,
      unit: loading ? undefined : stats.longestStreak === 1 ? "day" : "days",
      note: loading ? "Loading..." : "Personal best in this period",
    },
    {
      icon: Activity,
      iconClass: "bg-coral/15 text-coral",
      label: "Consistency score",
      value: loading ? "—" : stats.score,
      unit: loading ? undefined : "/100",
      note: loading
        ? "Loading..."
        : "Active-day coverage, streak and weekly spread",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <SummaryCard key={card.label} {...card} />
      ))}
    </div>
  );
}

export default InsightsSummary;
