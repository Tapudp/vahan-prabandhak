import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useActiveRole } from "../contexts/ActiveRoleContext";
import { roleTitle, roleSubtitle } from "../lib/roles";

export default function Layout({ children }) {
  const { tenant, profile, roles, signOut } = useAuth();
  const { activeRole, hasMultipleRoles } = useActiveRole();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const tenantName =
    tenant?.branding_config?.shortName || tenant?.name || "Pravas";
  const initials = (profile?.full_name || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-paper paper-grain">
      <header className="sticky top-0 z-20 bg-paper/80 backdrop-blur border-b border-ink/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Left: tenant mark */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-bold tracking-tight text-paper shrink-0"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {tenantName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-widest text-ink-mute leading-none">
                {tenantName}
              </div>
              <div className="font-display text-sm leading-tight truncate">
                {activeRole ? roleTitle(activeRole) : "Pravas"}
              </div>
            </div>
          </div>

          {/* Right: user menu */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-paper-soft transition-colors"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <div className="w-7 h-7 rounded-full bg-ink text-paper flex items-center justify-center text-[11px] font-medium">
                {initials}
              </div>
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className="text-ink-mute"
                aria-hidden
              >
                <path
                  d="M2 3.5L5 6.5L8 3.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 card overflow-hidden">
                <div className="px-4 py-3 border-b border-ink/10">
                  <div className="text-sm font-medium text-ink truncate">
                    {profile?.full_name}
                  </div>
                  <div className="text-xs text-ink-mute mt-0.5">
                    {roles.length} role{roles.length === 1 ? "" : "s"} ·{" "}
                    {tenant?.name}
                  </div>
                </div>

                {activeRole && (
                  <div className="px-4 py-3 bg-paper-soft/50 border-b border-ink/10">
                    <div className="text-[10px] uppercase tracking-widest text-ink-mute">
                      Acting as
                    </div>
                    <div className="text-sm font-medium text-ink mt-0.5">
                      {roleTitle(activeRole)}
                    </div>
                    <div className="text-xs text-ink-mute">
                      {roleSubtitle(activeRole)}
                    </div>
                  </div>
                )}

                {hasMultipleRoles && (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      navigate("/select-role");
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-paper-soft transition-colors flex items-center gap-2"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                      <path
                        d="M3 5H11M11 5L8.5 2.5M11 5L8.5 7.5M11 9H3M3 9L5.5 11.5M3 9L5.5 6.5"
                        stroke="currentColor"
                        strokeWidth="1.25"
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Switch role
                  </button>
                )}

                <button
                  onClick={async () => {
                    setMenuOpen(false);
                    await signOut();
                    navigate("/login");
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:bg-paper-soft transition-colors text-ink/70"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-ink/10 py-4">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-[11px] text-ink-mute flex justify-between">
          <span>Pravas · Phase 2</span>
          <span className="font-mono">v0.3.0</span>
        </div>
      </footer>
    </div>
  );
}
