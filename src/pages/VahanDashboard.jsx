import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export default function VahanDashboard() {
  const { tenant } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data, error: err } = await supabase
        .from('vahan_requests')
        .select('id, pickup_datetime, pickup_address, neta_name, status, created_at')
        .order('created_at', { ascending: false })
        .limit(25);
      if (cancelled) return;
      if (err) setError(err.message);
      else setRequests(data ?? []);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <PageHeader
        eyebrow={`${tenant?.name} · Vahan`}
        title="Vehicle dispatch"
        description="Create requests, generate vendor form links, and track pickups to completion."
      />

      <div className="flex items-center justify-between mb-6">
        <div className="text-sm text-ink-mute">
          {loading ? 'Loading…' : `${requests.length} request${requests.length === 1 ? '' : 's'}`}
        </div>
        <button className="btn-primary" disabled title="Coming in Phase 1">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <path
              d="M7 2V12M2 7H12"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          New request
        </button>
      </div>

      {error && (
        <div className="card p-4 text-sm text-red-700 bg-red-50 border-red-200 mb-4">
          {error}
        </div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="card p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-paper-soft mx-auto flex items-center justify-center mb-4">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path
                d="M3 13H15M4 13V8L6 4H12L14 8V13M6 10H6.01M12 10H12.01"
                stroke="currentColor"
                strokeWidth="1.25"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className="font-display text-xl">No requests yet</h2>
          <p className="mt-2 text-sm text-ink-mute max-w-sm mx-auto">
            Request creation lands in Phase 1. The schema, permissions, and dashboard shell
            are already in place.
          </p>
        </div>
      )}

      {!loading && requests.length > 0 && (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-ink/10">
            {requests.map((r) => (
              <li key={r.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">
                    {r.neta_name || 'Unnamed'} · {r.pickup_address}
                  </div>
                  <div className="text-xs text-ink-mute mt-0.5">
                    {new Date(r.pickup_datetime).toLocaleString()}
                  </div>
                </div>
                <StatusPill status={r.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const label = (status || '').replace(/_/g, ' ');
  return (
    <span className="shrink-0 text-[10px] uppercase tracking-widest px-2 py-1 rounded bg-paper-soft text-ink-mute font-mono">
      {label}
    </span>
  );
}
