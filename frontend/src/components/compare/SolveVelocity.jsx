import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PROFILE_COLORS } from "../../utils/compare";

const WEEKS = 8;
const nameOf = (member) => member.data.username ?? member.username;

function formatWeek(iso) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  });
}

function SolveVelocity({ profiles }) {
  if (profiles.length === 0) return null;

  const members = profiles
    .map((profile, index) => ({
      ...profile,
      key: `u${index}`,
      color: PROFILE_COLORS[index % PROFILE_COLORS.length],
    }))
    .filter((profile) => profile.status === "ready");

  // Match weeks by their start date, not by position in the list.
  const weekStarts = new Set();
  members.forEach((m) =>
    (m.data.weeklyActivity ?? []).forEach((w) => weekStarts.add(w.weekStart))
  );
  const weeks = [...weekStarts].sort().slice(-WEEKS);

  const data = weeks.map((week) => {
    const row = { label: formatWeek(week) };
    members.forEach((m) => {
      const found = (m.data.weeklyActivity ?? []).find(
        (w) => w.weekStart === week
      );
      row[m.key] = found ? found.submissions : 0;
    });
    return row;
  });

  const totals = members.map((m) =>
    data.reduce((sum, row) => sum + row[m.key], 0)
  );
  const hasActivity = totals.some((total) => total > 0);
  const anyLoading = profiles.some((p) => p.status === "loading");

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            SOLVE VELOCITY
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Weekly submissions
          </h2>
          <p className="mt-1 text-sm text-muted">
            Submissions per week, last {WEEKS} weeks.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm text-muted">
          {WEEKS} weeks
        </span>
      </div>

      {members.length === 0 ? (
        <p className="mt-8 text-muted">
          {anyLoading ? "Loading..." : "No profile data to chart."}
        </p>
      ) : !hasActivity ? (
        <p className="mt-8 text-muted">
          No submissions in the last {WEEKS} weeks.
        </p>
      ) : (
        <>
          <div className="mt-6 h-72">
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
                  contentStyle={{
                    background: "var(--surface-light)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    color: "var(--text)",
                  }}
                  labelStyle={{ color: "var(--muted)" }}
                />
                {members.map((m) => (
                  <Bar
                    key={m.key}
                    dataKey={m.key}
                    name={nameOf(m)}
                    stackId="week"
                    fill={m.color}
                    radius={[6, 6, 0, 0]}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {members.map((m, i) => (
              <span key={m.key} className="flex items-center gap-2 text-muted">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ background: m.color }}
                />
                {nameOf(m)} · {totals[i]}
              </span>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default SolveVelocity;
