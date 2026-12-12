import { PROFILE_COLORS, formatNumber } from "../../utils/compare";

const nameOf = (member) => member.data.username ?? member.username;

function monthYear(unixSeconds) {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

function barHeight(rating, min, max) {
  if (max === min) return 60; // flat history: every bar the same height
  return 25 + ((rating - min) / (max - min)) * 75;
}

function ArcRow({ member }) {
  const history = member.data.contestHistory ?? [];

  if (history.length === 0) {
    return (
      <div className="rounded-2xl bg-white/[0.03] p-5">
        <p className="font-display font-semibold">{nameOf(member)}</p>
        <p className="mt-2 text-sm text-muted">No contests yet</p>
      </div>
    );
  }

  const ratings = history.map((h) => h.rating);
  const first = ratings[0];
  const last = ratings[ratings.length - 1];
  const delta = last - first;
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const range = `${monthYear(history[0].startTime)} – ${monthYear(
    history[history.length - 1].startTime
  )}`;
  const deltaText =
    history.length === 1 ? "1 contest" : delta === 0 ? "no change" : `${delta > 0 ? "+" : ""}${formatNumber(delta)}`;

  return (
    <div className="rounded-2xl bg-white/[0.03] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-display font-semibold">{nameOf(member)}</p>
        <p className="font-mono text-sm" style={{ color: member.color }}>
          {history.length > 1
            ? `${formatNumber(first)} → ${formatNumber(last)} · ${deltaText}`
            : `${formatNumber(last)} · ${deltaText}`}
        </p>
      </div>

      <div className="mt-4 flex h-14 items-end gap-2">
        {history.map((contest, index) => (
          <div
            key={`${contest.startTime}-${index}`}
            title={`${contest.title} · ${formatNumber(contest.rating)}`}
            className="w-6 rounded-md sm:w-8"
            style={{
              height: `${barHeight(contest.rating, min, max)}%`,
              background: member.color,
              opacity: 0.35 + (0.65 * (index + 1)) / history.length,
            }}
          />
        ))}
      </div>

      <p className="mt-2 text-xs text-muted">{range}</p>
    </div>
  );
}

function ContestArc({ profiles }) {
  if (profiles.length === 0) return null;

  const members = profiles
    .map((profile, index) => ({
      ...profile,
      color: PROFILE_COLORS[index % PROFILE_COLORS.length],
    }))
    .filter((profile) => profile.status === "ready");

  const anyLoading = profiles.some((p) => p.status === "loading");
  const contestCount = Math.max(
    0,
    ...members.map((m) => (m.data.contestHistory ?? []).length)
  );

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-secondary">
            CONTEST ARC
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Rating movement
          </h2>
        </div>
        <span className="shrink-0 rounded-full bg-white/5 px-4 py-2 text-sm text-muted">
          {contestCount > 0 ? `${contestCount} contests` : "No contests"}
        </span>
      </div>

      {members.length === 0 ? (
        <p className="mt-8 text-muted">
          {anyLoading ? "Loading..." : "No profile data to show."}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {members.map((member) => (
            <ArcRow key={member.username.toLowerCase()} member={member} />
          ))}
          <p className="text-xs text-muted">
            Last 6 contests each profile took part in. Bars are scaled within each
            profile; hover a bar for the contest and rating.
          </p>
        </div>
      )}
    </section>
  );
}

export default ContestArc;
