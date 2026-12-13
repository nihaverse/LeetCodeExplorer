import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// Newest month gets the first colour, so the latest bar always looks the same.
const PALETTE = ["var(--primary)", "var(--gold)", "var(--secondary)", "var(--coral)"];

function monthName(key, long = false) {
  return new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: long ? "long" : "short",
    ...(long ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

function daysInMonth(key) {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7)); // 1-12
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// The period usually starts and ends in the middle of a month, so those months are partial.
function groupByMonth(days) {
  const months = new Map();
  for (const day of days) {
    const key = day.date.slice(0, 7);
    const entry = months.get(key) ?? { key, total: 0, covered: 0 };
    entry.total += day.count;
    entry.covered += 1;
    months.set(key, entry);
  }

  return [...months.values()].map((month) => {
    const length = daysInMonth(month.key);
    return {
      ...month,
      length,
      partial: month.covered < length,
      average: month.total / month.covered,
    };
  });
}

function changeChip(months) {
  if (months.length < 2) return null;
  const last = months[months.length - 1];
  const previous = months[months.length - 2];
  if (previous.average <= 0) return null;

  const change = Math.round(((last.average - previous.average) / previous.average) * 100);
  if (change === 0) return { text: `Same per day as ${monthName(previous.key)}`, up: null };

  const up = change > 0;
  return {
    text: `${up ? "↑" : "↓"} ${Math.abs(change)}% per day vs ${monthName(previous.key)}`,
    up,
  };
}

function MonthlyOutput({ insights }) {
  if (insights.status === "idle" || insights.status === "error") return null;

  const ready = insights.status === "ready";
  const months = ready ? groupByMonth(insights.data.days) : [];
  const total = months.reduce((sum, month) => sum + month.total, 0);
  const latest = months[months.length - 1];
  const chip = changeChip(months);
  const anyPartial = months.some((month) => month.partial);

  const data = months.map((month, index) => ({
    ...month,
    label: monthName(month.key),
    color: PALETTE[(months.length - 1 - index) % PALETTE.length],
  }));

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-secondary">
            MONTHLY OUTPUT
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Monthly output
          </h2>
          <p className="mt-1 text-sm text-muted">
            Submissions per calendar month in this period.
          </p>
        </div>

        {chip && (
          <span
            className={`shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm font-semibold ${
              chip.up === null ? "text-muted" : chip.up ? "text-secondary" : "text-coral"
            }`}
          >
            {chip.text}
          </span>
        )}
      </div>

      {!ready ? (
        <p className="mt-8 text-muted">Loading...</p>
      ) : total === 0 ? (
        <p className="mt-8 text-muted">No submissions in this period.</p>
      ) : (
        <>
          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 10, right: 10, left: -20 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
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
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const month = payload[0].payload;

                    return (
                      <div className="rounded-xl border border-border bg-surface-light px-3 py-2 text-sm">
                        <p className="font-semibold text-text">
                          {monthName(month.key, true)}
                        </p>
                        <p className="text-muted">{month.total} submissions</p>
                        <p className="text-muted">
                          {month.average.toFixed(1)} per day
                        </p>
                        {month.partial && (
                          <p className="text-muted">
                            Partial: {month.covered} of {month.length} days
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="total" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                  {data.map((month) => (
                    <Cell
                      key={month.key}
                      fill={month.color}
                      fillOpacity={month.partial ? 0.55 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex items-baseline justify-between gap-4 text-sm">
            <span className="text-muted">{monthName(latest.key, true)} total</span>
            <span className="text-right font-semibold">
              {latest.total} {latest.total === 1 ? "submission" : "submissions"}
              {latest.partial && (
                <span className="font-normal text-muted">
                  {" "}
                  · {latest.covered} of {latest.length} days
                </span>
              )}
            </span>
          </div>

          {anyPartial && (
            <p className="mt-2 text-xs text-muted">
              Lighter bars are partial months, because the period starts and ends
              mid-month.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default MonthlyOutput;
