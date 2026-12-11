import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

// Colours follow the roster order, so a profile keeps its colour while others are added or removed.
const COLORS = [
  "var(--primary)",
  "var(--secondary)",
  "var(--gold)",
  "var(--coral)",
];

const AXES = [
  { label: "Easy", get: (d) => d.solved.easy ?? 0, format: (n) => `${n}` },
  { label: "Medium", get: (d) => d.solved.medium ?? 0, format: (n) => `${n}` },
  { label: "Hard", get: (d) => d.solved.hard ?? 0, format: (n) => `${n}` },
  {
    label: "Acceptance",
    get: (d) => d.acceptanceRate,
    format: (n) => `${n}%`,
  },
  {
    label: "Activity",
    get: (d) =>
      (d.weeklyActivity ?? []).reduce((sum, week) => sum + week.submissions, 0),
    format: (n) => `${n} submissions (12 wks)`,
  },
];

const nameOf = (member) => member.data.username ?? member.username;

function SkillRadar({ profiles }) {
  if (profiles.length === 0) return null;

  const members = profiles
    .map((profile, index) => ({
      ...profile,
      key: `u${index}`,
      color: COLORS[index % COLORS.length],
    }))
    .filter((profile) => profile.status === "ready");

  // Scale every axis so the best selected profile is 100.
  const data = AXES.map((axis) => {
    const raws = members.map((m) => axis.get(m.data));
    const max = Math.max(0, ...raws.map((value) => value ?? 0));
    const row = { axis: axis.label, raw: {} };

    members.forEach((m, i) => {
      const raw = raws[i];
      row[m.key] = max > 0 && raw != null ? Math.round((raw / max) * 100) : 0;
      row.raw[m.key] = raw;
    });
    return row;
  });

  const anyLoading = profiles.some((p) => p.status === "loading");

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-secondary">
        CRAFT SHAPE
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold">
        Skill profile overlap
      </h2>

      {members.length === 0 ? (
        <p className="mt-8 text-muted">
          {anyLoading ? "Loading..." : "No profile data to chart."}
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {members.map((m) => (
              <span key={m.key} className="flex items-center gap-2 text-muted">
                <span
                  className="h-3 w-3 rounded-sm border-2"
                  style={{ borderColor: m.color }}
                />
                {nameOf(m)}
              </span>
            ))}
          </div>

          <div className="mt-2 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data} outerRadius="70%">
                <PolarGrid stroke="rgba(255,255,255,0.1)" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: "var(--muted)", fontSize: 12 }}
                />
                <PolarRadiusAxis
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    const axis = AXES.find((a) => a.label === row.axis);

                    return (
                      <div className="rounded-xl border border-border bg-surface-light px-3 py-2 text-sm">
                        <p className="mb-1 font-semibold text-text">{row.axis}</p>
                        {members.map((m) => (
                          <p key={m.key} style={{ color: m.color }}>
                            {nameOf(m)}:{" "}
                            {row.raw[m.key] == null
                              ? "—"
                              : axis.format(row.raw[m.key])}
                          </p>
                        ))}
                      </div>
                    );
                  }}
                />
                {members.map((m) => (
                  <Radar
                    key={m.key}
                    dataKey={m.key}
                    stroke={m.color}
                    fill={m.color}
                    fillOpacity={0.15}
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                ))}
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <p className="mt-2 text-xs text-muted">
            Each axis is scaled to the best selected profile (100). Hover for the
            real numbers.
          </p>
        </>
      )}
    </section>
  );
}

export default SkillRadar;
