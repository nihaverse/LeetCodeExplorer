import { useEffect, useState } from "react";
import { getInsights } from "../api/leetcodeClient";

/** Loads the daily submission data for one username. Pass "" to load nothing. */
function useInsights(username) {
  const [state, setState] = useState({ username: "", status: "idle" });

  useEffect(() => {
    if (!username) return undefined;
    let active = true;

    getInsights(username)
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

export default useInsights;
