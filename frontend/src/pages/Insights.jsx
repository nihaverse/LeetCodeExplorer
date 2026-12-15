import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, Search, Sparkles } from "lucide-react";

import Sidebar from "../components/layout/Sidebar";
import TopNavbar from "../components/layout/TopNavbar";
import useComparedProfiles from "../hooks/useComparedProfiles";
import { PERIOD_DAYS, formatRange, getPeriod } from "../utils/insights";
import useInsights from "../hooks/useInsights";
import InsightsSummary from "../components/insights/InsightsSummary";
import ContributionField from "../components/insights/ContributionField";
import DailyTrend from "../components/insights/DailyTrend";
import MonthlyOutput from "../components/insights/MonthlyOutput";
import InsightsCoaching from "../components/insights/InsightsCoaching";
import useTopics from "../hooks/useTopics";
import TopicMomentum from "../components/insights/TopicMomentum";

function Breadcrumb() {
  return (
    <span className="hidden font-display text-lg font-semibold text-text sm:inline">
      Activity intelligence
    </span>
  );
}

function SelectedProfile({ profile, rangeLabel }) {
  const { username, status, data, error } = profile;

  return (
    <div className="mt-6 flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-light p-3 pr-5">
        {data?.avatar ? (
          <img
            src={data.avatar}
            alt={username}
            className="h-12 w-12 rounded-xl border border-border object-cover"
          />
        ) : (
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-xl bg-white/5 font-display font-bold text-muted ${
              status === "loading" ? "animate-pulse" : ""
            }`}
          >
            {username[0]?.toUpperCase()}
          </div>
        )}
        <div>
          <p className="text-[10px] font-semibold tracking-[0.2em] text-muted">
            SELECTED PROFILE
          </p>
          <p className="font-display font-semibold">
            {data?.username ?? username}
          </p>
        </div>
      </div>

      {status === "error" ? (
        <p role="alert" className="text-sm text-coral">
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted">Reporting period · {rangeLabel}</p>
      )}
    </div>
  );
}

function Insights() {
  const [searchParams, setSearchParams] = useSearchParams();
  const username = (searchParams.get("user") ?? "").trim();

  const [value, setValue] = useState(username);
  const [formError, setFormError] = useState("");

  const usernames = useMemo(() => (username ? [username] : []), [username]);
  const [profile] = useComparedProfiles(usernames);
  const insights = useInsights(username);
  const topics = useTopics(username);
  
  const period = useMemo(() => getPeriod(), []);
  const rangeLabel = formatRange(period);

  function handleSubmit(e) {
    e.preventDefault();
    const name = value.trim();

    if (!name) return setFormError("Enter a LeetCode username.");
    if (/[\s,]/.test(name)) {
      return setFormError("LeetCode usernames can't contain spaces or commas.");
    }
    if (name.length > 40) return setFormError("That username is too long.");

    setFormError("");
    setSearchParams({ user: name });
  }

  return (
    <div className="min-h-screen bg-background text-text">
      <Sidebar />

      <div className="lg:ml-72">
        <TopNavbar left={<Breadcrumb />} />

        <main className="space-y-8 px-4 pb-12 pt-28 sm:px-8">
          {/* Hero */}
          <section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-10">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-background">
                  <Sparkles size={16} />
                </span>
                <p className="text-xs font-semibold tracking-[0.2em] text-primary">
                  VISUAL INSIGHTS
                </p>
              </div>

              <h1 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-5xl">
                Build a rhythm your future self can trust
              </h1>
              <p className="mt-5 text-muted">
                {profile
                  ? `A look at the submission habits behind ${
                      profile.data?.username ?? profile.username
                    }'s momentum over the last ${PERIOD_DAYS} days (${rangeLabel}).`
                  : `Search a LeetCode username to see its submission habits over the last ${PERIOD_DAYS} days.`}
              </p>

              <form
                onSubmit={handleSubmit}
                className="mt-6 flex max-w-xl items-center gap-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-surface-light px-4 transition-colors focus-within:border-primary">
                  <Search size={18} className="shrink-0 text-primary" />
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="Enter a LeetCode username"
                    className="min-w-0 flex-1 bg-transparent py-3 text-text outline-none placeholder:text-muted"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-primary px-5 py-3 font-semibold text-background transition-colors hover:bg-primary-hover"
                >
                  Search profile
                </button>
              </form>

              {formError && (
                <p role="alert" className="mt-3 text-sm text-coral">
                  {formError}
                </p>
              )}

              {profile && (
                <SelectedProfile profile={profile} rangeLabel={rangeLabel} />
              )}
            </div>

            <div className="absolute right-6 top-6 hidden h-24 w-24 items-center justify-center rounded-3xl border border-border bg-background text-primary sm:flex">
              <Activity size={40} />
            </div>
          </section>

          {!profile && (
            <div className="rounded-3xl border border-dashed border-border p-10 text-center text-muted">
              Search a LeetCode username to see its submission rhythm.
            </div>
          )}

          {profile && profile.status !== "error" && (
            <>
              <InsightsSummary insights={insights} />
              <ContributionField
                insights={insights}
                username={profile.data?.username ?? profile.username}
              />
              {(insights.status === "loading" || insights.status === "ready") && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
                  <div className="xl:col-span-3">
                    <DailyTrend insights={insights} />
                  </div>
                  <div className="xl:col-span-2">
                    <MonthlyOutput insights={insights} />
                  </div>
                </div>
              )}
              {(insights.status === "loading" || insights.status === "ready") && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <TopicMomentum topics={topics} />
                  <InsightsCoaching insights={insights} />
                </div>
              )}
            </>
          )}

        </main>
      </div>
    </div>
  );
}

export default Insights;
