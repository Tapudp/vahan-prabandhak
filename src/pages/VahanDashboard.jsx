import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

export default function VahanDashboard() {
  const { tenant } = useAuth();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await supabase
      .from("vahan_requests")
      .select(
        `
        id, pickup_datetime, pickup_address, neta_name, neta_mobile,
        status, notes, created_at,
        vahan_request_items ( id, vehicle_category, quantity, notes )
      `,
      )
      .eq("tenant_id", tenant?.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (err) setError(err.message);
    else setRequests(data ?? []);
    setLoading(false);
  }, [tenant?.id]);

  useEffect(() => {
    if (tenant?.id) loadRequests();
  }, [tenant?.id, loadRequests]);

  return (
    <div>
      <PageHeader
        eyebrow={`${tenant?.name} · Vahan`}
        title="Vehicle dispatch"
        description="Create requests, generate vendor form links, and track pickups to completion."
      />

      <div className="flex items-center justify-between mb-6">
        <div className="text-sm text-ink-mute">
          {loading
            ? "Loading…"
            : `${requests.length} request${requests.length === 1 ? "" : "s"}`}
        </div>
        <button className="btn-primary" onClick={() => navigate("/vahan/new")}>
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
            Create your first vehicle request to get started.
          </p>
          <button
            className="btn-primary mt-5"
            onClick={() => navigate("/vahan/new")}
          >
            Create first request
          </button>
        </div>
      )}

      {!loading && requests.length > 0 && (
        <div className="space-y-3">
          {requests.map((r) => (
            <RequestCard key={r.id} request={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function RequestCard({ request: r }) {
  const items = r.vahan_request_items || [];
  const totalVehicles = items.reduce((sum, it) => sum + it.quantity, 0);
  const pickupDate = new Date(r.pickup_datetime);
  const isToday = new Date().toDateString() === pickupDate.toDateString();
  const isPast = pickupDate < new Date() && !isToday;

  return (
    <div
      className={`card p-4 sm:p-5 transition-colors ${isPast ? "opacity-70" : ""}`}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-display text-base leading-tight">
              {r.neta_name || "No neta assigned"}
            </span>
            <StatusPill status={r.status} />
          </div>
          {r.neta_mobile && (
            <div className="text-xs text-ink-mute font-mono mt-0.5">
              {r.neta_mobile}
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <div
            className={`text-sm font-medium ${isToday ? "text-amber-700" : ""}`}
          >
            {isToday && "🔸 "}
            {pickupDate.toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year:
                pickupDate.getFullYear() !== new Date().getFullYear()
                  ? "numeric"
                  : undefined,
            })}
          </div>
          <div className="text-xs text-ink-mute">
            {pickupDate.toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
        </div>
      </div>

      <div className="text-sm text-ink-mute mb-3">
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          className="inline -mt-0.5 mr-1"
          aria-hidden
        >
          <path
            d="M6 1C3.79 1 2 2.79 2 5C2 8 6 11 6 11C6 11 10 8 10 5C10 2.79 8.21 1 6 1ZM6 6.5C5.17 6.5 4.5 5.83 4.5 5C4.5 4.17 5.17 3.5 6 3.5C6.83 3.5 7.5 4.17 7.5 5C7.5 5.83 6.83 6.5 6 6.5Z"
            fill="currentColor"
          />
        </svg>
        {r.pickup_address}
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.map((it) => (
            <span
              key={it.id}
              className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-paper-soft text-ink-mute font-medium"
            >
              <span className="font-mono text-ink">{it.quantity}×</span>
              {it.vehicle_category}
            </span>
          ))}
          <span className="text-[11px] text-ink-mute self-center ml-1">
            ({totalVehicles} vehicle{totalVehicles === 1 ? "" : "s"})
          </span>
        </div>
      )}

      {r.notes && (
        <p className="text-xs text-ink-mute mt-2 italic">{r.notes}</p>
      )}
    </div>
  );
}

function StatusPill({ status }) {
  const label = (status || "").replace(/_/g, " ");

  const colorMap = {
    draft: "bg-paper-soft text-ink-mute",
    sent_to_vendor: "bg-blue-50 text-blue-700",
    vendor_submitted: "bg-amber-50 text-amber-700",
    confirmed_by_incharge: "bg-green-50 text-green-700",
    details_sent_to_neta: "bg-green-50 text-green-700",
    driver_notified: "bg-green-50 text-green-700",
    trip_started: "bg-purple-50 text-purple-700",
    trip_completed: "bg-paper-soft text-ink-mute",
    cancelled: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`shrink-0 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded font-mono ${
        colorMap[status] || "bg-paper-soft text-ink-mute"
      }`}
    >
      {label}
    </span>
  );
}
