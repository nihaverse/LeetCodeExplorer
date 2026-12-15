import { useState } from "react";
import { Layers } from "lucide-react";

const BAR_COLORS = ["bg-secondary", "bg-primary", "bg-gold", "bg-coral"];
const TOP_COUNT = 4;

function TopicMomentum({ topics }) {
  const [showAll, setShowAll] = useState(false);

  if (topics.status === "idle") return null;

  const ready = topics.status === "ready";
  const list = ready ? topics.data.topics : [];
  const shown = showAll ? list : list.slice(0, TOP_COUNT);
  const max = list.length ? list[0].solved : 0;

  return (
    <section className="h-full rounded-3xl border border-border bg-surface p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-secondary">
            TOPIC RADAR
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Topic momentum
          </h2>
          <p className="mt-1 text-sm text-muted">
            All-time solves by topic. LeetCode does not date these, so they are
            not limited to the period above.
          </p>
        </div>
        <Layers size={22} className="shrink-0 text-primary" />
      </div>

      {!ready ? (
        <p className={`mt-8 ${topics.status === "error" ? "text-coral" : "text-muted"}`}>
          {topics.status === "error" ? topics.error : "Loading..."}
        </p>
      ) : list.length === 0 ? (
        <p className="mt-8 text-muted">No solved problems with topics yet.</p>
      ) : (
        <>
          <div className="mt-8 space-y-6">
            {shown.map((topic, index) => {
              const percent = max ? Math.round((topic.solved / max) * 100) : 0;

              return (
                <div key={topic.slug}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-medium">{topic.name}</span>
                    <span className="shrink-0 font-mono text-sm text-muted">
                      {topic.solved} {topic.solved === 1 ? "solve" : "solves"} ·{" "}
                      {percent}%
                    </span>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-white/5">
                    <div
                      className={`h-2 rounded-full ${BAR_COLORS[index % BAR_COLORS.length]}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {list.length > TOP_COUNT && (
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="mt-6 text-sm font-semibold text-primary transition-colors hover:text-text"
            >
              {showAll ? "Show top 4" : `Show all ${list.length} topics`}
            </button>
          )}

          <p className="mt-4 text-xs text-muted">
            Percent is relative to the topic you have solved most. A problem can
            count under several topics.
          </p>
        </>
      )}
    </section>
  );
}

export default TopicMomentum;
