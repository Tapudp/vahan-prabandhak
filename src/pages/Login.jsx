import { useState, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";

export default function Login() {
  const { user, loading } = useAuth();
  const [mode, setMode] = useState("password"); // 'password' | 'magic'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if ((email || password) && error) setError(null);
  }, [email, password, error]);

  if (loading) return null;
  if (user) return <Navigate to="/select-role" replace />;

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (!email || !password) return;
    setSubmitting(true);
    setError(null);

    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    setSubmitting(false);
    if (err) setError(err.message);
    // On success, AuthContext's listener handles the redirect via the <Navigate> above.
  }

  async function handleMagicSubmit(e) {
    e.preventDefault();
    if (!email) return;
    setSubmitting(true);
    setError(null);

    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/select-role`,
      },
    });

    setSubmitting(false);
    if (err) setError(err.message);
    else setSent(true);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-paper paper-grain px-4">
      <div className="w-full max-w-md">
        <div className="mb-10 flex flex-col items-center">
          <div
            className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold tracking-tight text-paper"
            style={{ backgroundColor: "var(--accent)" }}
          >
            P
          </div>
          <h1 className="mt-5 font-display text-3xl text-ink">Pravas</h1>
          <p className="mt-1 text-sm text-ink-mute">
            Coordination, coordinated.
          </p>
        </div>

        <div className="card p-6 sm:p-8">
          {sent ? (
            <div className="text-center py-4">
              <div className="w-10 h-10 rounded-full bg-paper-soft mx-auto flex items-center justify-center mb-4">
                <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
                  <path
                    d="M2 5L9 10L16 5M2 5V13H16V5M2 5H16"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2 className="font-display text-xl">Check your inbox</h2>
              <p className="mt-2 text-sm text-ink-mute">
                We sent a sign-in link to
                <br />
                <span className="font-mono text-ink text-[13px]">{email}</span>
              </p>
              <p className="mt-3 text-[11px] text-ink-mute max-w-xs mx-auto">
                No email? Free-tier Supabase rate-limits to a few per hour. Try
                password sign-in instead.
              </p>
              <button
                className="btn-ghost mt-5 text-xs"
                onClick={() => {
                  setSent(false);
                  setMode("password");
                }}
              >
                Use password instead
              </button>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h2 className="font-display text-xl leading-tight">Sign in</h2>
                <p className="text-sm text-ink-mute mt-1">
                  {mode === "password"
                    ? "Sign in with your email and password."
                    : "We'll email you a one-time sign-in link."}
                </p>
              </div>

              {/* Mode toggle */}
              <div className="flex items-center gap-1 p-1 bg-paper-soft rounded-md mb-5">
                <button
                  type="button"
                  onClick={() => setMode("password")}
                  className={`flex-1 text-xs font-medium py-1.5 rounded transition-colors ${
                    mode === "password"
                      ? "bg-paper text-ink shadow-sm"
                      : "text-ink-mute"
                  }`}
                >
                  Password
                </button>
                <button
                  type="button"
                  onClick={() => setMode("magic")}
                  className={`flex-1 text-xs font-medium py-1.5 rounded transition-colors ${
                    mode === "magic"
                      ? "bg-paper text-ink shadow-sm"
                      : "text-ink-mute"
                  }`}
                >
                  Magic link
                </button>
              </div>

              {mode === "password" ? (
                <form onSubmit={handlePasswordSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="email" className="label">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="input"
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label htmlFor="password" className="label">
                      Password
                    </label>
                    <input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                      className="input"
                      disabled={submitting}
                    />
                  </div>
                  {error && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn-primary w-full"
                    disabled={submitting || !email || !password}
                  >
                    {submitting ? "Signing in…" : "Sign in"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleMagicSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="email" className="label">
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      required
                      className="input"
                      disabled={submitting}
                    />
                  </div>
                  {error && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                      {error}
                    </div>
                  )}
                  <button
                    type="submit"
                    className="btn-primary w-full"
                    disabled={submitting || !email}
                  >
                    {submitting ? "Sending…" : "Send sign-in link"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] text-ink-mute">
          Access is by invitation only.
        </p>
      </div>
    </div>
  );
}
