import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import { Code2, LogOut, Menu, X } from "lucide-react";

import { NAV_ITEMS } from "./navItems";
import { getCurrentUser } from "../../api/authClient";
import useLogout from "../../hooks/useLogout";

function MobileNav() {
  const [open, setOpen] = useState(false);
  const user = getCurrentUser();
  const initial = user?.name?.[0]?.toUpperCase() ?? "?";
  const { handleLogout, pending, error } = useLogout();

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    // If the window grows to desktop width while the menu is open, close it.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onResize = (event) => {
      if (event.matches) setOpen(false);
    };

    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind should not scroll

    return () => {
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-white/5 transition-colors hover:bg-white/10 lg:hidden"
      >
        <Menu size={20} />
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60] lg:hidden">
            <div
              className="absolute inset-0 bg-black/60"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />

            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              className="absolute left-0 top-0 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface"
            >
              <div className="flex items-center justify-between px-5 py-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-background">
                    <Code2 size={20} />
                  </div>
                  <p className="font-display font-semibold">Progress Explorer</p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted transition-colors hover:bg-white/10 hover:text-text"
                >
                  <X size={18} />
                </button>
              </div>

              <p className="px-5 pb-3 pt-2 text-xs font-semibold tracking-[0.2em] text-muted">
                COMMAND CENTER
              </p>

              <nav className="space-y-2 px-4">
                {NAV_ITEMS.map(({ title, icon: Icon, to }) => (
                  <NavLink
                    key={title}
                    to={to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors ${
                        isActive
                          ? "bg-primary font-semibold text-background"
                          : "text-muted hover:bg-white/5 hover:text-text"
                      }`
                    }
                  >
                    <Icon size={20} />
                    <span>{title}</span>
                  </NavLink>
                ))}
              </nav>

              <div className="mt-auto border-t border-border p-4">
                {user && (
                  <div className="mb-3 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-display font-bold text-background">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted">{user.email}</p>
                    </div>
                  </div>
                )}
                {error && (
                  <p role="alert" className="mb-2 text-center text-xs text-coral">
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={pending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-muted transition-colors hover:bg-white/5 hover:text-coral disabled:cursor-wait disabled:opacity-50"
                >
                  <LogOut size={18} />
                  {pending ? "Logging out..." : "Log out"}
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}

export default MobileNav;
