import { Fragment } from "react";
import { Info } from "lucide-react";
import {
  STEADY_WEEK_DAYS,
  STREAK_TARGET,
  formatRange,
  parseDay,
  summarize,
} from "../../utils/insights";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const LEVEL_CLASS = {
  0: "bg-white/[0.04]",
  1: "bg-primary/30",
  2: "bg-primary/60",
  3: "bg-primary",
};

const weekdayIndex = (date) => (date.getUTCDay() + 6) % 7; // Monday = 0

function levelOf(count, max) {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio <= 1 / 3) return 1;
  if (ratio <= 2 / 3) return 2;
  return 3;
}

// Week columns start on Monday, so the first and last column are usually partial.
function buildColumns(days) {
  const cells = Array(weekdayIndex(parseDay(days[0].date))).fill(null);
  cells.push(...days);
  while (cells.length % 7 !== 0) cells.push(null);

  const columns = [];
  for (let i = 0; i < cells.length; i += 7) columns.push(cells.slice(i, i + 7));
  return columns;
}

function monthLabels(columns) {
  let previous = null;
  return columns.map((column) => {
    const first = column.find(Boolean);
    if (!first) return "";

    const date = parseDay(first.date);
    const month = date.getUTCMonth();
    if (month === previous) return "";
    previous = month;

    return date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  });
}

function cellTitle(cell) {
  const date = parseDay(cell.date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${date} · ${cell.count} ${cell.count === 1 ? "submission" : "submissions"}`;
}

function patternText(days) {
  const totals = Array(7).fill(0);
  days.forEach((day) => {
    totals[weekdayIndex(parseDay(day.date))] += day.count;
  });

  const total = totals.reduce((sum, value) => sum + value, 0);
  if (total === 0) return "No submissions in this period.";

  const top = Math.max(...totals);
  const names = totals
    .map((value, index) => (value === top ? WEEKDAY_NAMES[index] : null))
    .filter(Boolean);
  const busiest =
    names.length === 1
      ? names[0]
      : names.length === 2
        ? names.join(" & ")
        : `${names.length} days (tie)`;
  const weekend = Math.round(((totals[5] + totals[6]) / total) * 100);

  return `Busiest day: ${busiest} (${top} of ${total} submissions). Weekends make up ${weekend}% of submissions.`;
}

function ContributionField({ insights, username }) {
  if (insights.status === "idle" || insights.status === "error") return null;

  const ready = insights.status === "ready";
  const days = ready ? insights.data.days : [];
  const columns = days.length ? buildColumns(days) : [];
  const labels = monthLabels(columns);
  const max = Math.max(0, ...days.map((day) => day.count));
  const stats = ready ? summarize(days, insights.data.previousTotal) : null;
  const range = ready
    ? formatRange({
        start: parseDay(insights.data.start),
        end: parseDay(insights.data.end),
      })
    : "";

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            CONTRIBUTION FIELD
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Your submission rhythm
          </h2>
          <p className="mt-1 text-sm text-muted">
            {ready
              ? `Submissions per day for ${username} · ${range}`
              : "Loading..."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs text-muted">
          Less
          {[0, 1, 2, 3].map((level) => (
            <span
              key={level}
              className={`h-3 w-3 rounded-full ${LEVEL_CLASS[level]}`}
            />
          ))}
          More
        </div>
      </div>

      {ready && (
        <>
          <div className="mt-6 overflow-x-auto pb-2">
            <div
              className="grid min-w-[640px] gap-1.5"
              style={{
                gridTemplateColumns: `2.5rem repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              <div />
              {labels.map((label, c) => (
                <div
                  key={`month-${c}`}
                  className="whitespace-nowrap text-xs text-muted"
                >
                  {label}
                </div>
              ))}

              {WEEKDAYS.map((weekday, r) => (
                <Fragment key={weekday}>
                  <div className="flex items-center text-xs text-muted">
                    {weekday}
                  </div>
                  {columns.map((column, c) => {
                    const cell = column[r];
                    if (!cell) return <div key={`${r}-${c}`} className="h-5" />;

                    return (
                      <div
                        key={`${r}-${c}`}
                        title={cellTitle(cell)}
                        aria-label={cellTitle(cell)}
                        className={`h-5 rounded-full ${LEVEL_CLASS[levelOf(cell.count, max)]}`}
                      />
                    );
                  })}
                </Fragment>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 rounded-2xl border border-border p-5 text-sm md:grid-cols-2">
            <p className="flex items-start gap-3">
              <Info size={18} className="mt-0.5 shrink-0 text-primary" />
              <span>{patternText(days)}</span>
            </p>
            <p className="text-muted md:border-l md:border-border md:pl-5">
              <span className="font-semibold text-text">
                Consistency score {stats.score}/100:
              </span>{" "}
              {stats.activeDays} of {stats.totalDays} days active (60% weight),
              longest streak {stats.longestStreak} of {STREAK_TARGET} days (25%),
              and {stats.steadyBlocks} of {stats.blockCount} seven-day blocks with{" "}
              {STEADY_WEEK_DAYS}+ active days (15%).
            </p>
          </div>
        </>
      )}
    </section>
  );
}

export default ContributionField;
