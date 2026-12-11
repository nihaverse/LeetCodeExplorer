import { CheckCircle2, Activity, Target, Flame } from "lucide-react";
import { formatNumber, leaderOf, plural } from "../../utils/compare";

const nameOf = (entry) => entry.data.username ?? entry.username;

function chipText(result, format) {
  if (!result) return "—";
  if (result.tied) return "Tie";
  if (result.lead === null) return "";
  return `+${format(result.lead)}`;
}

function winnerName(result) {
  if (!result) return "—";
  if (!result.tied) return nameOf(result.entry);
  const names = result.leaders.map(nameOf);
  return names.length === 2 ? names.join(" & ") : `${names.length}-way tie`;
}

function SummaryCard({ icon: Icon, iconClass, chip, label, winner, note }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconClass}`}
        >
          <Icon size={20} />
        </div>
        <span className="text-sm font-semibold text-primary">{chip}</span>
      </div>

      <p className="mt-6 text-muted">{label}</p>
      <p className="mt-2 truncate font-display text-2xl font-bold">{winner}</p>
      <p className="mt-2 text-sm text-muted">{note}</p>
    </div>
  );
}

function SummaryCards({ profiles }) {
  if (profiles.length === 0) return null;

  const ready = profiles.filter((p) => p.status === "ready");
  const loading = ready.length === 0;
  const emptyNote = loading ? "Loading..." : "Not available";

  const solved = leaderOf(ready, (d) => d.solved.total);
  const rating = leaderOf(ready, (d) => d.contest?.rating ?? null);
  const acceptance = leaderOf(ready, (d) => d.acceptanceRate);
  const streak = leaderOf(ready, (d) => d.streak);

  const cards = [
    {
      icon: CheckCircle2,
      iconClass: "bg-primary/15 text-primary",
      label: "Most solved",
      chip: chipText(solved, formatNumber),
      winner: winnerName(solved),
      note: solved ? plural(formatNumber(solved.value), "problem") : emptyNote,
    },
    {
      icon: Activity,
      iconClass: "bg-secondary/15 text-secondary",
      label: "Top rating",
      chip: chipText(rating, formatNumber),
      winner: winnerName(rating),
      note: rating
        ? [formatNumber(rating.value), !rating.tied && rating.entry.data.contest?.badge]
            .filter(Boolean)
            .join(" · ")
        : loading
          ? "Loading..."
          : "No selected profile has a contest rating",
    },
    {
      icon: Target,
      iconClass: "bg-gold/15 text-gold",
      label: "Best acceptance",
      chip: chipText(acceptance, (n) => `${n.toFixed(1)} pts`),
      winner: winnerName(acceptance),
      note: acceptance ? `${acceptance.value}% of submissions accepted` : emptyNote,
    },
    {
      icon: Flame,
      iconClass: "bg-coral/15 text-coral",
      label: "Best current streak",
      chip: chipText(streak, (n) => `${n}d`),
      winner: winnerName(streak),
      note: streak ? plural(streak.value, "day") : emptyNote,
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

export default SummaryCards;
