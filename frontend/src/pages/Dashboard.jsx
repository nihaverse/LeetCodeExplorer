import { useState } from "react";
import Sidebar from "../components/layout/Sidebar";
import TopNavbar from "../components/layout/TopNavbar";
import ProfileCard from "../components/dashboard/ProfileCard";
import StatsGrid from "../components/dashboard/StatsGrid";
import DifficultyChart from "../components/dashboard/DifficultyChart";
import ComparisonSection from "../components/dashboard/ComparisonSection";
import useLeetCodeUser from "../hooks/useLeetCodeUser";
import MomentumChart from "../components/dashboard/MomentumChart";
import RatingHistoryChart from "../components/dashboard/RatingHistoryChart";
import CoachingSignals from "../components/dashboard/CoachingSignals";
import TodaySignal from "../components/dashboard/TodaySignal";

function Dashboard() {
  const [username, setUsername] = useState("");
  const { user, loading, error } = useLeetCodeUser(username);

  return (
    <div className="min-h-screen bg-background text-text">
      <Sidebar />

      <div className="lg:ml-72">
        <TopNavbar onSearch={setUsername} loading={loading} />

        <main className="px-4 pb-12 pt-24 sm:px-6 lg:px-8">
          {/* Hero */}
          <section className="rounded-3xl border border-border bg-surface p-5 sm:p-8 lg:p-10">
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
              Your competitive
              <br />
              programming cockpit
            </h1>

            <p className="mt-5 max-w-2xl text-sm text-muted sm:text-base">
              Turn your submission history into a strategy: spot momentum,
              sharpen your edge, and know exactly what to solve next.
            </p>
          </section>

          {/* Status */}
          {loading && (
            <p className="mt-8 text-muted">Loading profile...</p>
          )}

          {error && (
            <p className="mt-8 rounded-xl border border-coral/40 bg-coral/10 px-5 py-4 text-coral">
              {error}
            </p>
          )}

          {!user && !loading && !error && (
            <div className="mt-8 rounded-3xl border border-dashed border-border p-10 text-center">
              <p className="font-display text-xl font-semibold">
                Search a LeetCode username to begin
              </p>
              <p className="mt-2 text-muted">
                Type a username in the top bar and press Analyze.
              </p>
            </div>
          )}

          {/* Profile + Today's Signal */}
          {user && (
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <ProfileCard user={user} />
              </div>

              <TodaySignal user={user} />
            </div>
          )}

          {/* Statistics */}
          {user && (
            <div className="mt-8">
              <StatsGrid user={user} />
            </div>
          )}

          {/* Activity + Difficulty */}
          {user && (
            <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <MomentumChart weeks={user.weeklyActivity} />
              </div>

              <DifficultyChart solved={user.solved} />
            </div>
          )}

          {/* Rating + Comparison + Coaching */}
          {user && (
            <div className="mt-8 grid grid-cols-1 gap-6 2xl:grid-cols-12">
              <div className="2xl:col-span-5">
                <RatingHistoryChart
                  history={user.contestHistory}
                  currentRating={user.contest?.rating}
                />
              </div>

              <div className="2xl:col-span-4">
                <ComparisonSection user={user} />
              </div>

              <div className="2xl:col-span-3">
                <CoachingSignals user={user} />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
