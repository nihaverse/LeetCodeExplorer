import { GitCompareArrows } from "lucide-react";

import Sidebar from "../components/layout/Sidebar";
import TopNavbar from "../components/layout/TopNavbar";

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
  return (
    <div className="min-h-screen bg-background text-text">
      <Sidebar />

      <div className="lg:ml-72">
        <TopNavbar left={<Breadcrumb />} />

        <main className="px-4 pb-12 pt-28 sm:px-8">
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
            </div>

            <div className="absolute right-6 top-6 hidden h-24 w-24 items-center justify-center rounded-3xl border border-border bg-background text-primary sm:flex">
              <GitCompareArrows size={40} />
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

export default Compare;
