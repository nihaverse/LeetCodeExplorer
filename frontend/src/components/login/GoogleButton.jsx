import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginWithGoogle } from "../../api/authClient";

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

// Size of Google's own button when rendered with size "large" and width 400.
const GOOGLE_W = 400;
const GOOGLE_H = 40;

let scriptPromise = null;
let initialized = false;
let credentialHandler = null; // always points at the latest handler of the mounted button

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    // a failed or stale tag never fires load again, so start from a fresh one
    document
      .querySelectorAll(`script[src="${SCRIPT_SRC}"]`)
      .forEach((tag) => tag.remove());

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      scriptPromise = null; // lets "Try again" load it from scratch
      reject(new Error("Google script failed to load"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function GoogleButton({ onError }) {
  const navigate = useNavigate();
  const wrapper = useRef(null);
  const overlay = useRef(null);
  const busy = useRef(false);

  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [signingIn, setSigningIn] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Latest login handler; the second click while one login runs is ignored.
  useEffect(() => {
    credentialHandler = async ({ credential }) => {
      if (busy.current) return;
      busy.current = true;
      setSigningIn(true);
      onError?.("");
      try {
        await loginWithGoogle(credential);
        navigate("/dashboard", { replace: true });
      } catch (err) {
        onError?.(err.message);
      } finally {
        busy.current = false;
        setSigningIn(false);
      }
    };
    return () => {
      credentialHandler = null;
    };
  }, [navigate, onError]);

  // After 5 s of signing in, tell the user the server may be waking up.
  useEffect(() => {
    if (!signingIn) {
      setSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [signingIn]);

  // Load the script and draw Google's button; "Try again" re-runs this.
  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let active = true;
    let observer;
    setStatus("loading");

    loadGoogleScript()
      .then(() => {
        if (!active || !overlay.current || !wrapper.current) return;

        if (!initialized) {
          window.google.accounts.id.initialize({
            client_id: CLIENT_ID,
            callback: (response) => credentialHandler?.(response),
          });
          initialized = true;
        }

        overlay.current.innerHTML = "";
        window.google.accounts.id.renderButton(overlay.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: GOOGLE_W,
        });

        // Stretch Google's invisible button so it covers our whole visible button.
        const fit = () => {
          if (!overlay.current || !wrapper.current) return;
          const { width, height } = wrapper.current.getBoundingClientRect();
          overlay.current.style.transform = `scale(${width / GOOGLE_W}, ${
            height / GOOGLE_H
          })`;
        };

        fit();
        observer = new ResizeObserver(fit);
        observer.observe(wrapper.current);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) return;
        setStatus("error");
        onError?.("Could not load Google sign-in. Please try again.");
      });

    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const retry = () => {
    onError?.("");
    setAttempt((n) => n + 1);
  };

  if (!CLIENT_ID) {
    return (
      <p className="text-center text-sm text-[#75675c]">
        Google sign-in is not configured.
      </p>
    );
  }

  const clickable = status === "ready" && !signingIn;
  const label = signingIn
    ? "Signing in..."
    : status === "loading"
      ? "Loading Google sign-in..."
      : "Continue with Google";

  return (
    <div>
      <div
        ref={wrapper}
        className={`relative h-11 w-full overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] transition hover:border-white/20 hover:bg-white/[0.07] ${
          clickable ? "" : "opacity-60"
        }`}
      >
        <div className="pointer-events-none flex h-full items-center justify-center gap-3 text-sm font-medium text-[#e8d8c9]">
          <GoogleMark />
          {label}
        </div>

        {/* Google's real button: invisible, scaled to cover the whole area; blocked while not clickable. */}
        <div
          ref={overlay}
          className={`absolute left-0 top-0 opacity-[0.01] ${
            clickable ? "" : "pointer-events-none"
          }`}
          style={{ transformOrigin: "0 0" }}
        />
      </div>

      {status === "error" && (
        <button
          type="button"
          onClick={retry}
          className="mt-3 w-full text-center text-sm font-semibold text-[#e98f63] transition hover:text-[#f4b08c]"
        >
          Try again
        </button>
      )}

      {slow && (
        <p className="mt-3 text-center text-xs text-[#a89888]">
          The server may be waking up. Please wait.
        </p>
      )}
    </div>
  );
}

export default GoogleButton;
