import { formatNumber, leaderOf } from "../../utils/compare";

const ROWS = [
  {
    label: "Problems solved",
    get: (d) => d.solved.total,
    format: formatNumber,
    gap: formatNumber,
  },
  {
    label: "Contest rating",
    get: (d) => d.contest?.rating ?? null,
    format: formatNumber,
    gap: formatNumber,
  },
  {
    label: "Acceptance rate",
    get: (d) => d.acceptanceRate,
    format: (n) => `${n}%`,
    gap: (n) => `${n.toFixed(1)} pts`,
  },
  {
    label: "Current streak",
    get: (d) => d.streak,
    format: (n) => `${n}d`,
    gap: (n) => `${n}d`,
  },
];

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const nameOf = (entry) => entry.data?.username ?? entry.username;

function leadLabel(result, row, numericCount) {
  if (!result || numericCount < 2) return "—";
  if (result.leaders.length === numericCount) return "All equal";
  if (result.tied) return `Tie · ${result.leaders.map(nameOf).join(" & ")}`;
  return `${nameOf(result.entry)} +${row.gap(result.lead)}`;
}

function Scoreboard({ profiles }) {
  if (profiles.length === 0) return null;

  const ready = profiles.filter((p) => p.status === "ready");

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            SCOREBOARD
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Performance at a glance
          </h2>
          <p className="mt-1 text-sm text-muted">
            The core metrics, side by side.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm text-muted">
          Current
        </span>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left">
          <thead>
            <tr className="border-b border-border text-xs tracking-[0.15em] text-muted">
              <th className="py-3 pr-4 font-semibold">METRIC</th>
              {profiles.map((p) => (
                <th
                  key={p.username.toLowerCase()}
                  className="max-w-[9rem] truncate py-3 pr-4 font-semibold uppercase"
                  title={p.username}
                >
                  {p.username}
                </th>
              ))}
              <th className="py-3 font-semibold">LEAD</th>
            </tr>
          </thead>

          <tbody>
            {ROWS.map((row) => {
              const result = leaderOf(ready, row.get);
              const numericCount = ready.filter((p) =>
                isNumber(row.get(p.data))
              ).length;

              return (
                <tr key={row.label} className="border-b border-border last:border-0">
                  <td className="py-5 pr-4 font-medium">{row.label}</td>

                  {profiles.map((p) => {
                    let content = "…";
                    let strong = false;

                    if (p.status === "error") {
                      content = "—";
                    } else if (p.status === "ready") {
                      const value = row.get(p.data);
                      content = isNumber(value) ? row.format(value) : "—";
                      strong =
                        isNumber(value) &&
                        result &&
                        value === result.value &&
                        result.leaders.length < numericCount;
                    }

                    return (
                      <td
                        key={p.username.toLowerCase()}
                        className={`py-5 pr-4 font-mono ${
                          strong ? "font-bold text-text" : "text-muted"
                        }`}
                      >
                        {content}
                      </td>
                    );
                  })}

                  <td className="py-5 text-sm font-semibold text-primary">
                    {leadLabel(result, row, numericCount)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default Scoreboard;
