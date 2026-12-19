import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { restoreSession, subscribe } from "../../api/authClient";

const SCREEN =
  "flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-muted";

function ProtectedRoute({ children }) {
  const [status, setStatus] = useState("checking"); // checking | authed | anon | unavailable
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => active && setSlow(true), 5000);

    restoreSession()
      .catch(() => "unavailable")
      .then((result) => {
        clearTimeout(timer);
        if (!active) return;
        setStatus(result);
        if (result === "unavailable") setCooldown(10);
      });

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

  if (status === "unavailable") {
    return (
      <div className={SCREEN}>
        <p>Could not reach the server.</p>
        <button
          type="button"
          onClick={retry}
          disabled={cooldown > 0}
          className="underline disabled:cursor-wait disabled:no-underline disabled:opacity-50"
        >
          {cooldown > 0 ? `Retry in ${cooldown}s` : "Retry"}
        </button>
      </div>
    );
  }

  if (status === "anon") {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
