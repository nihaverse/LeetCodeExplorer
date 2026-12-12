import { plural } from "../../utils/compare";

const DIFFICULTIES = [
  { label: "Easy", get: (d) => d.solved.easy ?? 0, bar: "bg-secondary" },
  { label: "Medium", get: (d) => d.solved.medium ?? 0, bar: "bg-primary" },
  { label: "Hard", get: (d) => d.solved.hard ?? 0, bar: "bg-gold" },
];

const nameOf = (member) => member.data.username ?? member.username;

function analyse(ready, get) {
  const scored = ready
    .map((member) => ({ member, value: get(member.data) }))
    .sort((a, b) => b.value - a.value);

  const top = scored[0];
  const leaders = scored.filter((item) => item.value === top.value);
  const next = scored.find((item) => item.value !== top.value);
  const total = scored.reduce((sum, item) => sum + item.value, 0);

  return { top, leaders, next, total };
}

function leaderText(result) {
  if (result.total === 0) return "No solves yet";
  if (result.leaders.length > 1) {
    const names = result.leaders.map((item) => nameOf(item.member));
    const label = names.length === 2 ? names.join(" & ") : `${names.length}-way`;
    return `${label} tie · ${result.top.value}`;
  }
  return `${nameOf(result.top.member)} leads · ${result.top.value}`;
}

function gapNote(result) {
  if (result.total === 0 || result.leaders.length > 1 || !result.next) return "";
  return `+${result.top.value - result.next.value} ahead of ${nameOf(result.next.member)}`;
}

// Where the BASE profile (first in the roster) trails the most, and who is ahead there.
function biggestGap(base, ready) {
  const gaps = DIFFICULTIES.map(({ label, get }) => {
    const mine = get(base.data);
    const best = Math.max(...ready.map((member) => get(member.data)));
    const leader = ready.find(
      (member) => member !== base && get(member.data) === best
    );
    return { label, gap: best - mine, leader };
  }).filter((item) => item.gap > 0 && item.leader);

  gaps.sort((a, b) => b.gap - a.gap);
  return gaps[0] ?? null;
}

function DifficultyDelta({ profiles }) {
  if (profiles.length === 0) return null;

  const ready = profiles.filter((p) => p.status === "ready");
  const anyLoading = profiles.some((p) => p.status === "loading");
  const base = profiles[0].status === "ready" ? profiles[0] : null;
  const gap = base && ready.length >= 2 ? biggestGap(base, ready) : null;

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-primary">
        DIFFICULTY DELTA
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold">
        Where the gap lives
      </h2>

      {ready.length < 2 ? (
        <p className="mt-8 text-muted">
          {anyLoading
            ? "Loading..."
            : "Add another profile to see where the gaps are."}
        </p>
      ) : (
        <>
          <div className="mt-8 space-y-6">
            {DIFFICULTIES.map(({ label, get, bar }) => {
              const result = analyse(ready, get);
              const share = result.total
                ? Math.round((result.top.value / result.total) * 100)
                : 0;
              const note = gapNote(result);

              return (
                <div key={label}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{label}</span>
                    <span className="truncate text-right text-sm text-muted">
                      {leaderText(result)}
                    </span>
                  </div>

                  <div className="mt-2 h-2 rounded-full bg-white/5">
                    <div
                      className={`h-2 rounded-full ${bar}`}
                      style={{ width: `${share}%` }}
                    />
                  </div>

                  {note && <p className="mt-1 text-xs text-muted">{note}</p>}
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-xs text-muted">
            Each bar is the leader&apos;s share of the lineup&apos;s solves at that
            difficulty.
          </p>

          {base && (
            <div className="mt-4 rounded-2xl border border-primary/50 p-4">
              <p className="text-xs font-bold tracking-wider text-primary">
                BIGGEST GAP VS BASE
              </p>
              <p className="mt-1 text-sm">
                {gap
                  ? `${gap.label}: ${nameOf(gap.leader)} is ${plural(
                      gap.gap,
                      "problem"
                    )} ahead of ${nameOf(base)}.`
                  : `${nameOf(base)} leads or ties on every difficulty.`}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default DifficultyDelta;
