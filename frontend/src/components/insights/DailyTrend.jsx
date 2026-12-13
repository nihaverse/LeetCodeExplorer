import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRange, parseDay } from "../../utils/insights";

const DAYS = 14;

function dayLabel(iso, isFirst) {
  const date = parseDay(iso);
  const showMonth = isFirst || date.getUTCDate() === 1;
  return date.toLocaleDateString("en-US", {
    ...(showMonth ? { month: "short" } : {}),
    day: "numeric",
    timeZone: "UTC",
  });
}

function fullLabel(iso) {
  return parseDay(iso).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function DailyTrend({ insights }) {
  if (insights.status === "idle" || insights.status === "error") return null;

  const ready = insights.status === "ready";
  const days = ready ? insights.data.days.slice(-DAYS) : [];
  const data = days.map((day, index) => ({
    label: dayLabel(day.date, index === 0),
    full: fullLabel(day.date),
    count: day.count,
  }));

  const total = days.reduce((sum, day) => sum + day.count, 0);
  const average = days.length ? (total / days.length).toFixed(1) : "0.0";

  let peakText = "";
  if (total > 0) {
    const peak = Math.max(...days.map((day) => day.count));
    const peakDay = [...days].reverse().find((day) => day.count === peak);
    const weekday = parseDay(peakDay.date).toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    peakText = `Peak: ${peak} on ${weekday}`;
  }

  const range = days.length
    ? formatRange({
        start: parseDay(days[0].date),
        end: parseDay(days[days.length - 1].date),
      })
    : "";

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            SOLVE VELOCITY
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Daily submission trend
          </h2>
          <p className="mt-1 text-sm text-muted">
            Submissions per day over the last {DAYS} days.
          </p>
        </div>

        {ready && (
          <span className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm font-semibold text-primary">
            Avg. {average} / day
          </span>
        )}
      </div>

      {!ready ? (
        <p className="mt-8 text-muted">Loading...</p>
      ) : total === 0 ? (
        <p className="mt-8 text-muted">
          No submissions in the last {DAYS} days.
        </p>
      ) : (
        <>
          <div className="mt-6 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -20 }}>
                <defs>
                  <linearGradient id="dailyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface-light)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--text)",
                  }}
                  labelStyle={{ color: "var(--muted)" }}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""}
                  formatter={(value) => [value, "Submissions"]}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="var(--primary)"
                  strokeWidth={3}
                  fill="url(#dailyFill)"
                  dot={{ r: 3, fill: "var(--primary)", strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-primary" />
              Submissions
            </span>
            <span>{range}</span>
            {peakText && <span>{peakText}</span>}
          </div>
        </>
      )}
    </section>
  );
}

export default DailyTrend;
