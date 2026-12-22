import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LockKeyhole } from "lucide-react";

import GoogleButton from "./GoogleButton";

// Backend sends a short fixed word after a failed Google redirect: /login?error=<word>
const ERROR_MESSAGES = {
  csrf: "Sign-in check failed. Please try again.",
  invalid_token: "Google sign-in could not be verified. Please try again.",
  google_unavailable: "Could not reach Google to verify sign-in. Please try again.",
  email_not_verified: "Your Google email is not verified.",
  account_disabled: "This account is disabled.",
  missing_credential: "Google did not send the sign-in details. Please try again.",
  not_configured: "Google sign-in is not configured.",
  blocked: "The server is asleep and not accepting requests yet. Please try again in a little while.",
};

function LoginForm({ onSwitchToSignup }) {
  const [params] = useSearchParams();
  const code = params.get("error");
  const [error, setError] = useState(
    code ? ERROR_MESSAGES[code] || "Sign-in failed. Please try again." : ""
  );

  return (
    <section className="relative z-10 flex w-full items-center justify-center px-5 py-6 sm:px-8 lg:py-1">
      <div className="w-full max-w-[460px] rounded-3xl border border-white/10 bg-[#1d1714]/80 p-6 shadow-[0_25px_80px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:p-8 lg:p-6">
        {/* Heading */}
        <div className="mb-6">
          <div className="flex gap-4">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#e07b4c]/25 bg-[#e07b4c]/10">
            <LockKeyhole className="h-5 w-5 text-[#e98f63]" />
          </div>

          <h1 className="font-['Space_Grotesk'] text-2xl font-bold leading-tight text-[#f4e8dc]">
            Login to LeetCode Explorer
          </h1>

          </div>

          <p className="mt-2 text-sm leading-6 text-[#a89888]">
            Continue your coding journey with powerful insights and analytics.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-xl border border-[#d9604f]/40 bg-[#d9604f]/10 px-4 py-3 text-sm text-[#f0a094]"
          >
            {error}
          </p>
        )}

        <GoogleButton onError={setError} />

        <p className="mt-4 text-center text-xs leading-5 text-[#75675c]">
          New here? Signing in with Google creates your account automatically.
        </p>

        <p className="mt-4 text-center text-sm text-[#a89888]">
          Don't have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToSignup}
            className="font-semibold text-[#e98f63] transition hover:text-[#f4b08c]"
          >
            Sign Up
          </button>
        </p>
      </div>
    </section>
  );
}

export default LoginForm;
