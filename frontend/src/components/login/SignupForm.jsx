import { useState } from "react";
import { UserRound } from "lucide-react";

import GoogleButton from "./GoogleButton";

function SignupForm({ onSwitchToLogin }) {
  const [error, setError] = useState("");

  return (
    <section className="relative z-10 flex w-full items-center justify-center px-5 py-6 sm:px-8 lg:py-1">
      <div className="w-full max-w-[460px] rounded-3xl border border-white/10 bg-[#1d1714]/80 p-6 shadow-[0_25px_80px_rgba(0,0,0,0.4)] backdrop-blur-2xl sm:p-8 lg:p-6">
        {/* Heading */}
        <div className="mb-6">
          <div className="flex gap-4">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#e07b4c]/25 bg-[#e07b4c]/10">
              <UserRound className="h-5 w-5 text-[#e98f63]" />
            </div>
            <h1 className="font-['Space_Grotesk'] text-2xl font-bold leading-tight text-[#f4e8dc]">
              Create your account
            </h1>
          </div>

          <p className="mt-2 text-sm leading-6 text-[#a89888]">
            Start tracking your coding journey with LeetCode Explorer.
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
          By continuing, you agree to the{" "}
          <span className="font-medium text-[#e98f63]">Terms of Service</span> and{" "}
          <span className="font-medium text-[#e98f63]">Privacy Policy</span>.
        </p>

        <p className="mt-4 text-center text-sm text-[#a89888]">
          Already have an account?{" "}
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="font-semibold text-[#e98f63] transition hover:text-[#f4b08c]"
          >
            Login
          </button>
        </p>
      </div>
    </section>
  );
}

export default SignupForm;
