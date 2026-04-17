import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function NoProfile() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex items-center justify-center bg-paper paper-grain px-4">
      <div className="w-full max-w-md card p-8">
        <div className="text-[11px] uppercase tracking-widest text-ink-mute mb-2">
          Account not provisioned
        </div>
        <h1 className="font-display text-2xl">Almost there</h1>
        <p className="mt-3 text-sm text-ink-mute">
          You signed in as <span className="font-mono text-ink text-[13px]">{user?.email}</span>,
          but your account hasn't been added to a workspace yet.
        </p>
        <p className="mt-3 text-sm text-ink-mute">
          Ask your workspace admin to provision your profile, then sign in again.
        </p>
        <button
          onClick={async () => {
            await signOut();
            navigate('/login');
          }}
          className="btn-secondary mt-6 w-full"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
