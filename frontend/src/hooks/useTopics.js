import { useEffect, useState } from "react";
import { getTopics } from "../api/leetcodeClient";

/** Loads topic-wise solve counts for one username. Pass "" to load nothing. */
function useTopics(username) {
  const [state, setState] = useState({ username: "", status: "idle" });

  useEffect(() => {
    if (!username) return undefined;
    let active = true;

    getTopics(username)
      .then((data) => {
        if (active) setState({ username, status: "ready", data });
      })
      .catch((err) => {
        if (active) setState({ username, status: "error", error: err.message });
      });

    return () => {
      active = false;
    };
  }, [username]);

  if (!username) return { status: "idle" };
  if (state.username !== username) return { status: "loading" };
  return state;
}

export default useTopics;
