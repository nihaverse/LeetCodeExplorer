import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { GitCompareArrows } from "lucide-react";

import Sidebar from "../components/layout/Sidebar";
import TopNavbar from "../components/layout/TopNavbar";
import ProfileRoster from "../components/compare/ProfileRoster";
import useComparedProfiles from "../hooks/useComparedProfiles";
import SummaryCards from "../components/compare/SummaryCards";
import Scoreboard from "../components/compare/Scoreboard";
import SkillRadar from "../components/compare/SkillRadar";
import SolveVelocity from "../components/compare/SolveVelocity";
import DifficultyDelta from "../components/compare/DifficultyDelta";
import ContestArc from "../components/compare/ContestArc";
import PeerCoaching from "../components/compare/PeerCoaching";
import RosterHelp from "../components/compare/RosterHelp";

const MAX_PROFILES = 4;

function parseUsers(raw) {
  const seen = new Set();
  const list = [];
  for (const part of raw.split(",")) {
    const name = part.trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    list.push(name);
  }
  return list.slice(0, MAX_PROFILES);
}

function Breadcrumb() {
  return (
    <div className="flex items-center gap-3">
      <span className="rounded-full border border-border bg-white/5 px-4 py-2 text-sm text-muted">
        Workspace
      </span>
      <span className="hidden font-display text-lg font-semibold text-text sm:inline">
        Peer performance lab
      </span>
    </div>
  );
}

function Compare() {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get("users") ?? "";
  const usernames = useMemo(() => parseUsers(raw), [raw]);
  const profiles = useComparedProfiles(usernames);

  function updateUsers(list) {
    setSearchParams(list.length ? { users: list.join(",") } : {}, {
      replace: true,
    });
  }

  // Returns an error message, or null when the profile was added.
  function addUser(value) {
    const name = value.trim();
    if (!name) return "Enter a LeetCode username.";
    if (/[\s,]/.test(name)) {
      return "LeetCode usernames can't contain spaces or commas.";
    }
    if (name.length > 40) return "That username is too long.";
    if (usernames.some((u) => u.toLowerCase() === name.toLowerCase())) {
      return `${name} is already in the lineup.`;
    }
    if (usernames.length >= MAX_PROFILES) {
      return `You can compare up to ${MAX_PROFILES} profiles.`;
    }
    updateUsers([...usernames, name]);
    return null;
  }

  function removeUser(username) {
    updateUsers(usernames.filter((u) => u !== username));
  }

  return (
    <div className="min-h-screen bg-background text-text">
      <Sidebar />

      <div className="lg:ml-72">
        <TopNavbar left={<Breadcrumb />} />

        <main className="space-y-8 px-4 pb-12 pt-28 sm:px-8">
          {/* Hero */}
          <section className="relative overflow-hidden rounded-3xl border border-border bg-surface p-6 sm:p-10">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.2em] text-primary">
                PEER LAB
              </p>
              <h1 className="mt-4 font-display text-3xl font-bold leading-tight sm:text-5xl">
                See where your craft stands out
              </h1>
              <p className="mt-5 text-muted">
                Line up profiles, compare the numbers that matter, and turn every
                gap into a focused practice plan.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <span className="rounded-full bg-white/5 px-4 py-2 text-sm text-muted">
                  {usernames.length}{" "}
                  {usernames.length === 1 ? "profile" : "profiles"} selected
                </span>
              </div>
            </div>

            <div className="absolute right-6 top-6 hidden h-24 w-24 items-center justify-center rounded-3xl border border-border bg-background text-primary sm:flex">
              <GitCompareArrows size={40} />
            </div>
          </section>

          <ProfileRoster
            profiles={profiles}
            onAdd={addUser}
            onRemove={removeUser}
          />
          <SummaryCards profiles={profiles} />
          {profiles.length > 0 && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2">
                <Scoreboard profiles={profiles} />
              </div>
              <SkillRadar profiles={profiles} />
            </div>
          )}
          {profiles.length > 0 && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2">
                <SolveVelocity profiles={profiles} />
              </div>
              <DifficultyDelta profiles={profiles} />
            </div>
          )}
          {profiles.length > 0 && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2">
                <ContestArc profiles={profiles} />
              </div>
              <PeerCoaching profiles={profiles} />
            </div>
          )}   
          <RosterHelp profiles={profiles} />       
        </main>
      </div>
    </div>
  );
}

export default Compare;
