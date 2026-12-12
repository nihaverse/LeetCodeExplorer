function RosterHelp({ profiles }) {
  const failed = profiles.filter((p) => p.status === "error");

  return (
    <section className="rounded-3xl border border-border bg-surface p-6">
      <p className="text-xs font-semibold tracking-[0.2em] text-muted">
        NOT SEEING A PROFILE?
      </p>
      <h2 className="mt-2 font-display text-xl font-semibold">
        Search a public LeetCode username to add it to the lab.
      </h2>

      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>
          Use the username from the LeetCode profile link
          (leetcode.com/u/<span className="text-text">username</span>), not the
          display name. Usernames have no spaces.
        </li>
        <li>
          Brand-new accounts and accounts with no activity show up with mostly
          empty numbers.
        </li>
        <li>
          Contest data appears only for people who have taken part in a contest.
        </li>
      </ul>

      {failed.length > 0 && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-coral"
        >
          Could not load: {failed.map((p) => p.username).join(", ")}. Check the
          spelling, or remove {failed.length === 1 ? "it" : "them"} from the
          lineup above.
        </p>
      )}
    </section>
  );
}

export default RosterHelp;
