import { useState } from "react";
import { Search, X } from "lucide-react";

function RosterCard({ profile, isBase, onRemove }) {
  const { username, status, data, error } = profile;
  const showName =
    data?.name &&
    data.name.toLowerCase() !== (data.username ?? username).toLowerCase();
  const subtitle = data
    ? [showName ? data.name : null, data.contest?.badge].filter(Boolean).join(" · ")
    : "";

  return (
    <div
      className={`relative flex min-w-0 items-center gap-3 rounded-2xl border bg-surface-light p-3 ${
        isBase ? "border-primary/60" : "border-border"
      }`}
    >
      {isBase && (
        <span className="absolute right-3 top-0 -translate-y-1/2 rounded-md bg-primary px-2 py-0.5 text-[10px] font-bold tracking-wider text-background">
          BASE
        </span>
      )}

      {data?.avatar ? (
        <img
          src={data.avatar}
          alt={username}
          className="h-14 w-14 shrink-0 rounded-xl border border-border object-cover"
        />
      ) : (
        <div
          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/5 font-display text-lg font-bold text-muted ${
            status === "loading" ? "animate-pulse" : ""
          }`}
        >
          {username[0]?.toUpperCase()}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate font-display font-semibold">{username}</p>
        {status === "loading" && (
          <p className="text-xs text-muted">Loading...</p>
        )}
        {status === "error" && (
          <p className="line-clamp-2 text-xs text-coral">{error}</p>
        )}
        {status === "ready" && (
          <p className="truncate text-xs text-muted">{subtitle}</p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onRemove(username)}
        aria-label={`Remove ${username}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-muted transition-colors hover:bg-white/10 hover:text-text"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function ProfileRoster({ profiles, onAdd, onRemove }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const message = onAdd(value);
    setError(message || "");
    if (!message) setValue("");
  }

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-primary">
            PROFILE ROSTER
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            Build your comparison lineup
          </h2>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex w-full items-center gap-3 lg:max-w-xl"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-surface-light px-4 transition-colors focus-within:border-primary">
            <Search size={18} className="shrink-0 text-primary" />
            <input
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Add a LeetCode username"
              className="min-w-0 flex-1 bg-transparent py-3 text-text outline-none placeholder:text-muted"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-primary px-5 py-3 font-semibold text-background transition-colors hover:bg-primary-hover"
          >
            Add profile
          </button>
        </form>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-coral lg:text-right">
          {error}
        </p>
      )}

      {profiles.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border p-8 text-center text-muted">
          Add a LeetCode username to start comparing.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {profiles.map((profile, index) => (
            <RosterCard
              key={profile.username.toLowerCase()}
              profile={profile}
              isBase={index === 0}
              onRemove={onRemove}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default ProfileRoster;
