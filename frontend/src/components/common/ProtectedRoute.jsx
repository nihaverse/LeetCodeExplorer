import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { restoreSession, subscribe } from "../../api/authClient";

const SCREEN =
  "flex min-h-screen flex-col items-center justify-center gap-3 bg-background px-6 text-center text-muted";

const UNAVAILABLE_COOLDOWN = 10; // seconds
const BLOCKED_COOLDOWNS = [90, 180, 300]; // seconds, grows with each blocked attempt

const formatTime = (seconds) =>
  seconds >= 60
    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
    : `${seconds}s`;

function ProtectedRoute({ children }) {
  // checking | authed | anon | unavailable | blocked
  const [status, setStatus] = useState("checking");
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const blockedCount = useRef(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => active && setSlow(true), 5000);

    restoreSession()
      .catch(() => "unavailable")
      .then((result) => {
        clearTimeout(timer);
        if (!active) return;
        if (result === "blocked") {
          const step = Math.min(blockedCount.current, BLOCKED_COOLDOWNS.length - 1);
          setCooldown(BLOCKED_COOLDOWNS[step]);
          blockedCount.current += 1;
        } else if (result === "unavailable") {
          setCooldown(UNAVAILABLE_COOLDOWN);
        } else if (result === "authed") {
          blockedCount.current = 0;
        }
        setStatus(result);
      });

    // logout, or a refresh that failed later, clears the session: leave the page
    const unsubscribe = subscribe((user) => {
      if (active && !user) setStatus("anon");
    });

    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [attempt]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const retry = () => {
    setSlow(false);
    setStatus("checking");
    setAttempt((n) => n + 1);
  };

  if (status === "checking") {
    return (
      <div className={SCREEN}>
        <p>Checking your session...</p>
        {slow && <p className="text-sm">The server may be waking up. Please wait.</p>}
      </div>
    );
  }

  if (status === "unavailable" || status === "blocked") {
    return (
      <div className={SCREEN}>
        <p>
          {status === "blocked"
            ? "The server is asleep and not accepting requests yet. Please try again in a little while."
            : "Could not reach the server."}
        </p>
        <button
          type="button"
          onClick={retry}
          disabled={cooldown > 0}
          className="underline disabled:cursor-wait disabled:no-underline disabled:opacity-50"
        >
          {cooldown > 0 ? `Retry in ${formatTime(cooldown)}` : "Retry"}
        </button>
      </div>
    );
  }

  if (status === "authed") return children;

  return <Navigate to="/login" replace />;
}

export default ProtectedRoute;
