import { useEffect, useRef, useState } from "react";
import { getUserProfile } from "../api/leetcodeClient";

/**
 * Loads one profile per username, in parallel.
 * Returns [{ username, status: "loading" | "ready" | "error", data?, error? }] in the same order.
 */
function useComparedProfiles(usernames) {
  const [entries, setEntries] = useState({});
  const requested = useRef(new Set());

  useEffect(() => {
    const wanted = new Set(usernames.map((u) => u.toLowerCase()));

    // Forget removed profiles, so adding one back fetches fresh data.
    for (const key of [...requested.current]) {
      if (!wanted.has(key)) requested.current.delete(key);
    }
    setEntries((prev) => {
      const kept = Object.keys(prev).filter((key) => wanted.has(key));
      if (kept.length === Object.keys(prev).length) return prev;
      return Object.fromEntries(kept.map((key) => [key, prev[key]]));
    });

    usernames.forEach((username) => {
      const key = username.toLowerCase();
      if (requested.current.has(key)) return;
      requested.current.add(key);
      setEntries((prev) => ({ ...prev, [key]: { status: "loading" } }));

      getUserProfile(username)
        .then((data) => {
          if (!requested.current.has(key)) return; // removed while loading
          setEntries((prev) => ({ ...prev, [key]: { status: "ready", data } }));
        })
        .catch((err) => {
          if (!requested.current.has(key)) return;
          setEntries((prev) => ({
            ...prev,
            [key]: { status: "error", error: err.message },
          }));
        });
    });
  }, [usernames]);

  return usernames.map((username) => ({
    username,
    ...(entries[username.toLowerCase()] ?? { status: "loading" }),
  }));
}

export default useComparedProfiles;
