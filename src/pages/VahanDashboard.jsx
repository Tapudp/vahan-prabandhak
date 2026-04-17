import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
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
        status, notes, created_at, tenant_id,
        vahan_request_items ( id, vehicle_category, quantity, notes ),
        vahan_vehicles ( id, registration_no, vehicle_type, driver_name, driver_mobile, submitted_at ),
        vendor_form_tokens ( id, token, expires_at, used_at )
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

  // Realtime: listen for changes to vahan_requests and vahan_vehicles
  useEffect(() => {
    if (!tenant?.id) return;

    const channel = supabase
      .channel("vahan-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vahan_requests",
          filter: `tenant_id=eq.${tenant.id}`,
        },
        () => loadRequests(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "vahan_vehicles" },
        () => loadRequests(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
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
            <RequestCard key={r.id} request={r} onRefresh={loadRequests} />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Request Card ────────────────────────────────────────────────

function RequestCard({ request: r, onRefresh }) {
  const { user } = useAuth();
  const items = r.vahan_request_items || [];
  const vehicles = r.vahan_vehicles || [];
  const tokens = r.vendor_form_tokens || [];
  const totalVehicles = items.reduce((sum, it) => sum + it.quantity, 0);
  const pickupDate = new Date(r.pickup_datetime);
  const isToday = new Date().toDateString() === pickupDate.toDateString();
  const isPast = pickupDate < new Date() && !isToday;

  // T-2hr reminder
  const hoursUntilPickup = (pickupDate - new Date()) / (1000 * 60 * 60);
  const showReminder =
    hoursUntilPickup > 0 &&
    hoursUntilPickup <= 2 &&
    ["confirmed_by_incharge", "details_sent_to_neta"].includes(r.status);

  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showNetaModal, setShowNetaModal] = useState(false);
  const [showDriverModal, setShowDriverModal] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Find active (unused, not expired) token
  const activeToken = tokens.find(
    (t) => !t.used_at && new Date(t.expires_at) > new Date(),
  );

  async function handleGenerateLink() {
    setGenerating(true);
    const token =
      crypto.randomUUID().replace(/-/g, "") +
      crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const { error: tokenErr } = await supabase
      .from("vendor_form_tokens")
      .insert({
        vahan_request_id: r.id,
        token,
        expires_at: expiresAt,
        created_by: user.id,
      });

    if (tokenErr) {
      console.error("[vahan] token create error:", tokenErr);
      setGenerating(false);
      return;
    }

    if (r.status === "draft") {
      await supabase
        .from("vahan_requests")
        .update({ status: "sent_to_vendor" })
        .eq("id", r.id);
    }

    const link = `${window.location.origin}/vendor/${token}`;
    setGeneratedLink(link);
    setShowLinkModal(true);
    setGenerating(false);
    onRefresh();
  }

  function handleShowExistingLink() {
    if (activeToken) {
      setGeneratedLink(`${window.location.origin}/vendor/${activeToken.token}`);
      setShowLinkModal(true);
    }
  }

  async function handleCopyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* noop */
    }
  }

  async function handleConfirm() {
    setConfirming(true);
    const { error } = await supabase
      .from("vahan_requests")
      .update({ status: "confirmed_by_incharge" })
      .eq("id", r.id);
    setConfirming(false);
    if (!error) onRefresh();
  }

  async function handleUpdateStatus(newStatus) {
    setUpdatingStatus(true);
    const { error } = await supabase
      .from("vahan_requests")
      .update({ status: newStatus })
      .eq("id", r.id);
    setUpdatingStatus(false);
    if (!error) onRefresh();
  }

  // ── Build shareable messages ──

  const netaMessage = buildNetaMessage(r, vehicles, pickupDate);
  const driverMessage = buildDriverMessage(r, pickupDate);

  // ── Status-based action logic ──
  const canGenerateLink = ["draft", "sent_to_vendor"].includes(r.status);
  const canConfirm = r.status === "vendor_submitted";
  const canShareWithNeta =
    [
      "confirmed_by_incharge",
      "details_sent_to_neta",
      "driver_notified",
    ].includes(r.status) && vehicles.length > 0;
  const canShareWithDriver = [
    "confirmed_by_incharge",
    "details_sent_to_neta",
    "driver_notified",
  ].includes(r.status);
  const canMarkNetaSent = r.status === "confirmed_by_incharge";
  const canMarkDriverNotified = [
    "confirmed_by_incharge",
    "details_sent_to_neta",
  ].includes(r.status);
  const netaAlreadySent = ["details_sent_to_neta", "driver_notified"].includes(
    r.status,
  );
  const driverAlreadyNotified = r.status === "driver_notified";
  const hasVehicles = vehicles.length > 0;

  return (
    <div className={`card transition-colors ${isPast ? "opacity-70" : ""}`}>
      {/* T-2hr reminder banner */}
      {showReminder && (
        <div className="px-4 sm:px-5 py-2.5 bg-amber-50 border-b border-amber-200/50 flex items-center gap-2 text-xs text-amber-800">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <circle
              cx="7"
              cy="7"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
            />
            <path
              d="M7 3.5V7.5L9.5 9"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-medium">
            Pickup in{" "}
            {hoursUntilPickup < 1
              ? `${Math.round(hoursUntilPickup * 60)} min`
              : `${Math.round(hoursUntilPickup * 10) / 10} hrs`}
          </span>
          {r.status === "confirmed_by_incharge" && (
            <span className="text-amber-600">— Driver not yet notified</span>
          )}
        </div>
      )}

      <div className="p-4 sm:p-5">
        {/* Header row */}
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

        {/* Address */}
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

        {/* Vehicle requirement pills */}
        {items.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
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
          <p className="text-xs text-ink-mute mb-3 italic">{r.notes}</p>
        )}

        {/* Vendor-submitted vehicles */}
        {hasVehicles && (
          <div className="mt-3 pt-3 border-t border-ink/10">
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-2 text-xs font-medium text-ink-mute hover:text-ink transition-colors w-full text-left"
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                className={`transition-transform ${expanded ? "rotate-90" : ""}`}
                aria-hidden
              >
                <path
                  d="M3 1.5L7 5L3 8.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"}{" "}
              submitted by vendor
            </button>
            {expanded && (
              <div className="mt-2 space-y-2">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center gap-3 p-2.5 rounded-md bg-paper-soft/60 text-sm"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-mono text-xs text-ink font-medium">
                        {v.registration_no}
                      </div>
                      <div className="text-xs text-ink-mute">
                        {v.vehicle_type}
                      </div>
                    </div>
                    <div className="text-right min-w-0">
                      <div className="text-xs font-medium truncate">
                        {v.driver_name}
                      </div>
                      <div className="text-xs text-ink-mute font-mono">
                        {v.driver_mobile}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {canGenerateLink && !activeToken && (
            <button
              className="btn-primary text-xs"
              onClick={handleGenerateLink}
              disabled={generating}
            >
              {generating ? "Generating…" : "Generate vendor link"}
            </button>
          )}
          {canGenerateLink && activeToken && (
            <button
              className="btn-secondary text-xs"
              onClick={handleShowExistingLink}
            >
              Show vendor link
            </button>
          )}
          {canConfirm && (
            <button
              className="btn-primary text-xs"
              onClick={handleConfirm}
              disabled={confirming}
            >
              {confirming ? "Confirming…" : "Confirm submission"}
            </button>
          )}
          {canShareWithNeta && (
            <button
              className={`${netaAlreadySent ? "btn-secondary" : "btn-primary"} text-xs`}
              onClick={() => setShowNetaModal(true)}
            >
              {netaAlreadySent && (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path
                    d="M2.5 6L5 8.5L9.5 3.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {netaAlreadySent ? "Neta details" : "Share with Neta"}
            </button>
          )}
          {canShareWithDriver && (
            <button
              className={`${driverAlreadyNotified ? "btn-secondary" : "btn-secondary"} text-xs`}
              onClick={() => setShowDriverModal(true)}
            >
              {driverAlreadyNotified && (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path
                    d="M2.5 6L5 8.5L9.5 3.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              {driverAlreadyNotified ? "Driver details" : "Share with Driver"}
            </button>
          )}
        </div>

        {/* Status progression checkboxes */}
        {(canMarkNetaSent || canMarkDriverNotified) && (
          <div className="mt-3 pt-3 border-t border-ink/10 flex flex-wrap items-center gap-4">
            {canMarkNetaSent && (
              <button
                onClick={() => handleUpdateStatus("details_sent_to_neta")}
                disabled={updatingStatus}
                className="flex items-center gap-2 text-xs text-ink-mute hover:text-ink transition-colors"
              >
                <span className="w-4 h-4 rounded border border-ink/20 flex items-center justify-center">
                  {updatingStatus && (
                    <span className="w-1.5 h-1.5 rounded-full bg-ink animate-pulse" />
                  )}
                </span>
                Mark details sent to Neta
              </button>
            )}
            {canMarkDriverNotified && (
              <button
                onClick={() => handleUpdateStatus("driver_notified")}
                disabled={updatingStatus}
                className="flex items-center gap-2 text-xs text-ink-mute hover:text-ink transition-colors"
              >
                <span className="w-4 h-4 rounded border border-ink/20 flex items-center justify-center">
                  {updatingStatus && (
                    <span className="w-1.5 h-1.5 rounded-full bg-ink animate-pulse" />
                  )}
                </span>
                Mark driver notified
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Vendor link modal ── */}
      <Modal
        open={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        title="Vendor form link"
      >
        <p className="text-sm text-ink-mute mb-4">
          Share this link with the vendor via WhatsApp or SMS. They can fill
          vehicle and driver details without needing to log in.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={generatedLink}
            className="input font-mono text-[12px] flex-1"
            onClick={(e) => e.target.select()}
          />
          <button
            className="btn-primary shrink-0 text-xs"
            onClick={() => handleCopyText(generatedLink, "link")}
          >
            {copied === "link" ? "Copied!" : "Copy"}
          </button>
        </div>
        <p className="text-[11px] text-ink-mute mt-3">
          This link expires in 72 hours and can only be used once.
        </p>
      </Modal>

      {/* ── Neta summary modal ── */}
      <Modal
        open={showNetaModal}
        onClose={() => setShowNetaModal(false)}
        title="Share vehicle details with Neta"
      >
        {netaAlreadySent && (
          <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2 mb-3">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path
                d="M2.5 6L5 8.5L9.5 3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Details already sent to Neta
          </div>
        )}
        <p className="text-sm text-ink-mute mb-3">
          {netaAlreadySent ? (
            "You can copy this message again to re-send if needed."
          ) : (
            <>
              Copy this message and send it to{" "}
              <strong>{r.neta_name || "the neta"}</strong> via WhatsApp or SMS.
            </>
          )}
        </p>
        <div className="relative">
          <pre className="bg-paper-soft rounded-lg p-4 text-sm text-ink whitespace-pre-wrap font-sans leading-relaxed border border-ink/10">
            {netaMessage}
          </pre>
          <button
            className="absolute top-2 right-2 btn-primary text-xs py-1.5 px-3"
            onClick={() => handleCopyText(netaMessage, "neta")}
          >
            {copied === "neta" ? "Copied!" : "Copy"}
          </button>
        </div>
        {canMarkNetaSent && (
          <button
            className="btn-secondary w-full mt-4 text-xs"
            onClick={() => {
              handleUpdateStatus("details_sent_to_neta");
              setShowNetaModal(false);
            }}
            disabled={updatingStatus}
          >
            Mark as sent to Neta
          </button>
        )}
      </Modal>

      {/* ── Driver summary modal ── */}
      <Modal
        open={showDriverModal}
        onClose={() => setShowDriverModal(false)}
        title="Share pickup details with Driver"
      >
        {driverAlreadyNotified && (
          <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2 mb-3">
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path
                d="M2.5 6L5 8.5L9.5 3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Driver already notified
          </div>
        )}
        <p className="text-sm text-ink-mute mb-3">
          {driverAlreadyNotified
            ? "You can copy this message again to re-send if needed."
            : "Copy this message and send it to the driver(s) via WhatsApp or SMS."}
        </p>
        <div className="relative">
          <pre className="bg-paper-soft rounded-lg p-4 text-sm text-ink whitespace-pre-wrap font-sans leading-relaxed border border-ink/10">
            {driverMessage}
          </pre>
          <button
            className="absolute top-2 right-2 btn-primary text-xs py-1.5 px-3"
            onClick={() => handleCopyText(driverMessage, "driver")}
          >
            {copied === "driver" ? "Copied!" : "Copy"}
          </button>
        </div>
        {canMarkDriverNotified && (
          <button
            className="btn-secondary w-full mt-4 text-xs"
            onClick={() => {
              handleUpdateStatus("driver_notified");
              setShowDriverModal(false);
            }}
            disabled={updatingStatus}
          >
            Mark driver as notified
          </button>
        )}
      </Modal>
    </div>
  );
}

// ─── Message builders ────────────────────────────────────────────

function buildNetaMessage(request, vehicles, pickupDate) {
  const lines = [];
  lines.push(`Namaste ${request.neta_name || "Sir/Madam"},`);
  lines.push("");
  lines.push("Your vehicle details for upcoming travel:");
  lines.push("");
  lines.push(
    `Pickup: ${pickupDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })} at ${pickupDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
  );
  lines.push(`Address: ${request.pickup_address}`);
  lines.push("");

  if (vehicles.length > 0) {
    lines.push(`Vehicles (${vehicles.length}):`);
    vehicles.forEach((v, i) => {
      lines.push(`${i + 1}. ${v.vehicle_type} — ${v.registration_no}`);
      lines.push(`   Driver: ${v.driver_name} (${v.driver_mobile})`);
    });
  }

  if (request.notes) {
    lines.push("");
    lines.push(`Note: ${request.notes}`);
  }

  lines.push("");
  lines.push("— Vahan Vibhag");
  return lines.join("\n");
}

function buildDriverMessage(request, pickupDate) {
  const lines = [];
  lines.push("Pickup assignment:");
  lines.push("");
  lines.push(
    `Date: ${pickupDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}`,
  );
  lines.push(
    `Time: ${pickupDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`,
  );
  lines.push(`Address: ${request.pickup_address}`);
  lines.push("");

  if (request.neta_name) {
    lines.push(`Passenger: ${request.neta_name}`);
  }
  if (request.neta_mobile) {
    lines.push(`Contact: ${request.neta_mobile}`);
  }

  if (request.notes) {
    lines.push("");
    lines.push(`Note: ${request.notes}`);
  }

  lines.push("");
  lines.push("Please reach the location 15 minutes before pickup time.");
  lines.push("");
  lines.push("— Vahan Vibhag");
  return lines.join("\n");
}

// ─── Status Pill ─────────────────────────────────────────────────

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
