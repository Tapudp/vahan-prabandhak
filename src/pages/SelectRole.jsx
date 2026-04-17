import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useActiveRole } from '../contexts/ActiveRoleContext';
import { roleTitle, roleSubtitle, pathForRole, roleKey } from '../lib/roles';
import LoadingScreen from '../components/LoadingScreen';

export default function SelectRole() {
  const { user, loading, roles, profile, tenant, signOut } = useAuth();
  const { selectRole } = useActiveRole();
  const navigate = useNavigate();

  // If only one role, auto-select and redirect.
  useEffect(() => {
    if (!loading && user && profile && roles.length === 1) {
      const only = roles[0];
      selectRole(only);
      navigate(pathForRole(only), { replace: true });
    }
  }, [loading, user, profile, roles, selectRole, navigate]);

  if (loading) return <LoadingScreen label="Loading roles" />;
  if (!user) return <Navigate to="/login" replace />;
  if (!profile) return <Navigate to="/no-profile" replace />;

  // No roles at all — show a message; admin needs to assign.
  if (roles.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper paper-grain px-4">
        <div className="w-full max-w-md card p-8 text-center">
          <h1 className="font-display text-2xl">No roles assigned</h1>
          <p className="mt-3 text-sm text-ink-mute">
            Your account is active but has no roles in <strong>{tenant?.name}</strong> yet. Ask
            your workspace admin to assign one.
          </p>
          <button
            className="btn-secondary mt-6"
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  // One role: loading redirect in flight.
  if (roles.length === 1) return <LoadingScreen label="Entering" />;

  // Multiple roles: show picker.
  return (
    <div className="min-h-screen bg-paper paper-grain py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <div className="text-[11px] uppercase tracking-widest text-ink-mute">
            {tenant?.name}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl mt-1">
            Welcome back
            {profile?.full_name ? (
              <>
                , <span className="italic">{profile.full_name.split(' ')[0]}</span>
              </>
            ) : null}
            .
          </h1>
          <p className="mt-2 text-sm text-ink-mute max-w-md">
            Choose which role you'd like to act as. You can switch at any time from the menu.
          </p>
        </div>

        <div className="grid gap-3">
          {roles.map((role) => (
            <button
              key={roleKey(role)}
              onClick={() => {
                selectRole(role);
                navigate(pathForRole(role));
              }}
              className="group card p-5 text-left hover:border-ink/25 transition-all
                         hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(0,0,0,0.06)]
                         focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="font-display text-lg leading-tight">{roleTitle(role)}</div>
                  <div className="text-sm text-ink-mute mt-1">{roleSubtitle(role)}</div>
                </div>
                <div className="shrink-0 text-ink-mute group-hover:text-ink transition-colors">
                  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
                    <path
                      d="M4 9H14M14 9L10 5M14 9L10 13"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-8 text-center">
          <button
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
            className="text-xs text-ink-mute hover:text-ink transition-colors underline underline-offset-4"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
