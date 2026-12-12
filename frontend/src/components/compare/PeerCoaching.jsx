import { CalendarCheck, Lightbulb, ThumbsUp } from "lucide-react";
import { formatNumber, plural } from "../../utils/compare";

const nameOf = (member) => member.data.username ?? member.username;
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

const METRICS = [
  {
    label: "solved volume",
    get: (d) => d.solved.total,
    margin: (n) => plural(formatNumber(n), "problem"),
  },
  {
    label: "contest rating",
    get: (d) => d.contest?.rating ?? null,
    margin: (n) => `${formatNumber(n)} points`,
  },
  {
    label: "acceptance rate",
    get: (d) => d.acceptanceRate,
    margin: (n) => `${n.toFixed(1)} pts`,
  },
  {
    label: "current streak",
    get: (d) => d.streak,
    margin: (n) => plural(n, "day"),
  },
];

const DIFFICULTIES = [
  { label: "Easy", get: (d) => d.solved.easy ?? 0 },
  { label: "Medium", get: (d) => d.solved.medium ?? 0 },
  { label: "Hard", get: (d) => d.solved.hard ?? 0 },
];

function recentSubmissions(data) {
  const weeks = [...(data.weeklyActivity ?? [])].sort((a, b) =>
    a.weekStart.localeCompare(b.weekStart)
  );
  return weeks.slice(-4).reduce((sum, week) => sum + week.submissions, 0);
}

function leadSignal(base, others) {
  const baseName = nameOf(base);
  const leads = [];

  METRICS.forEach((metric) => {
    const mine = metric.get(base.data);
    const theirs = others
      .map((other) => metric.get(other.data))
      .filter(isNumber);
    if (!isNumber(mine) || theirs.length === 0) return;

    const margin = mine - Math.max(...theirs);
    if (margin > 0) leads.push(`${metric.label} (+${metric.margin(margin)})`);
  });

  if (leads.length === 0) {
    return {
      icon: ThumbsUp,
      iconClass: "bg-secondary/20 text-secondary",
      title: `No outright lead yet`,
      body: `No core metric currently puts ${baseName} ahead of the other profiles. Identify one metric where you can make up ground first.`,
    };
  }

  return {
    icon: ThumbsUp,
    iconClass: "bg-secondary/20 text-secondary",
    title: `${baseName} leads here`,
    body: `Your current edge is ${leads.slice(0, 2).join(" and ")}. Maintain this advantage while working on your biggest performance gap.`,
  };
}

function gapSignal(base, others) {
  const baseName = nameOf(base);

  const gaps = DIFFICULTIES.map(({ label, get }) => {
    const mine = get(base.data);
    const best = Math.max(...others.map((other) => get(other.data)));
    const leader = others.find((other) => get(other.data) === best);
    return { label, gap: best - mine, leader };
  })
    .filter((item) => item.gap > 0)
    .sort((a, b) => b.gap - a.gap);

  if (gaps.length === 0) {
    return {
      icon: Lightbulb,
      iconClass: "bg-gold/20 text-gold",
      title: `${baseName} leads on every difficulty`,
      body: `Your solved count is at or above every competitor across Easy, Medium and Hard. Maintain that advantage.`,
    };
  }

  const { label, gap, leader } = gaps[0];
  const quarter = Math.max(1, Math.ceil(gap / 4));

  return {
    icon: Lightbulb,
    iconClass: "bg-gold/20 text-gold",
    title: `Your biggest opportunity: ${label}`,
    body: `${nameOf(leader)} is ${plural(gap, "problem")} ahead of ${baseName} on ${label}. Start with a measurable milestone: close the first quarter of the gap (${plural(quarter, "problem")}).`,
  };
}

function paceSignal(base, others) {
  const baseName = nameOf(base);
  const mine = recentSubmissions(base.data);
  const best = others
    .map((other) => ({ other, value: recentSubmissions(other.data) }))
    .sort((a, b) => b.value - a.value)[0];

  if (mine === 0 && best.value === 0) {
    return {
      icon: CalendarCheck,
      iconClass: "bg-primary/20 text-primary",
      title: "Build your recent activity",
      body: "Nobody in this lineup has submitted in the last 4 weeks. Start tracking your activity again to establish a baseline.",
    };
  }

    if (best.value > mine) {
      const difference = best.value - mine;
        return {
        icon: CalendarCheck,
        iconClass: "bg-primary/20 text-primary",
        title: `Your recent activity has room to grow`,
        body: `${nameOf(best.other)} made ${plural(best.value, "submission")} in the last 4 weeks, while ${baseName} made ${mine}. You would need ${plural(difference, "additional submission")} over a comparable 4-week period to match that pace.`,
        };
        }
    
    if (best.value === mine) {
        return {
            icon: CalendarCheck,
            iconClass: "bg-primary/20 text-primary",
            title: "You're matching the top recent pace",
            body: `${baseName} and ${nameOf(best.other)} both made ${plural(mine, "submission")} in the last 4 weeks. Maintain this activity to stay competitive.`,
        };
        }

  return {
    icon: CalendarCheck,
    iconClass: "bg-primary/20 text-primary",
    title: `${baseName} leads recent activity`,
    body: `You made ${plural(mine, "submission")} in the last 4 weeks, compared with ${best.value} for ${nameOf(best.other)}. Maintain your current activity advantage.`,
  };
}

function PeerCoaching({ profiles }) {
  if (profiles.length === 0) return null;

  const base = profiles[0].status === "ready" ? profiles[0] : null;
  const others = profiles.slice(1).filter((p) => p.status === "ready");
  const anyLoading = profiles.some((p) => p.status === "loading");

  let message = "";
  if (!base) {
    message =
      profiles[0].status === "loading"
        ? "Loading..."
        : "The first profile could not be loaded, so there is nothing to compare against.";
  } else if (others.length === 0) {
    message = anyLoading
      ? "Loading..."
      : "Add another profile to get coaching insights against the first one.";
  }

  const signals = message
    ? []
    : [
        leadSignal(base, others),
        gapSignal(base, others),
        paceSignal(base, others),
      ];

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-primary">
        COACHING SIGNALS
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold">
        Your next move
      </h2>

      {message ? (
        <p className="mt-8 text-muted">{message}</p>
      ) : (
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
          <p className="text-xs text-muted">
            Insights use available profile data and compare everyone against the first profile in the lineup.
          </p>
        </div>
      )}
    </section>
  );
}

export default PeerCoaching;
