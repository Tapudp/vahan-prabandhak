import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

const emptyVehicle = () => ({
  registration_no: "",
  vehicle_type: "",
  driver_name: "",
  driver_mobile: "",
});

export default function VendorForm() {
  const { token } = useParams();
  const [state, setState] = useState("loading"); // loading | form | submitting | done | error | expired | used
  const [requestData, setRequestData] = useState(null);
  const [vehicles, setVehicles] = useState([emptyVehicle()]);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    async function validate() {
      const { data, error } = await supabase.rpc("validate_vendor_token", {
        p_token: token,
      });

      if (error) {
        setErrorMsg(error.message);
        setState("error");
        return;
      }

      if (!data) {
        setErrorMsg("This link is invalid or has expired.");
        setState("error");
        return;
      }

      if (data.error === "token_expired") {
        setState("expired");
        return;
      }

      if (data.error === "token_used") {
        setState("used");
        return;
      }

      if (data.error) {
        setErrorMsg(data.error);
        setState("error");
        return;
      }

      setRequestData(data);

      // Pre-fill vehicle rows based on the requested items
      const items = data.items || [];
      const totalNeeded = items.reduce((sum, it) => sum + it.quantity, 0);
      if (totalNeeded > 0) {
        const rows = [];
        for (const item of items) {
          for (let i = 0; i < item.quantity; i++) {
            rows.push({
              ...emptyVehicle(),
              vehicle_type: item.vehicle_category,
            });
          }
        }
        setVehicles(rows);
      }

      setState("form");
    }

    validate();
  }, [token]);

  function updateVehicle(index, field, value) {
    setVehicles((prev) =>
      prev.map((v, i) => (i === index ? { ...v, [field]: value } : v)),
    );
  }

  function addVehicle() {
    setVehicles((prev) => [...prev, emptyVehicle()]);
  }

  function removeVehicle(index) {
    if (vehicles.length <= 1) return;
    setVehicles((prev) => prev.filter((_, i) => i !== index));
  }

  const allValid = vehicles.every(
    (v) =>
      v.registration_no.trim() &&
      v.vehicle_type.trim() &&
      v.driver_name.trim() &&
      v.driver_mobile.trim(),
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!allValid) return;

    setState("submitting");
    setErrorMsg("");

    const { data, error } = await supabase.rpc("submit_vendor_vehicles", {
      p_token: token,
      p_vehicles: vehicles.map((v) => ({
        registration_no: v.registration_no.trim().toUpperCase(),
        vehicle_type: v.vehicle_type.trim(),
        driver_name: v.driver_name.trim(),
        driver_mobile: v.driver_mobile.trim(),
      })),
    });

    if (error) {
      setErrorMsg(error.message);
      setState("form");
      return;
    }

    if (data?.error) {
      setErrorMsg(
        data.error === "token_already_used"
          ? "This form has already been submitted."
          : data.error,
      );
      setState(data.error === "token_already_used" ? "used" : "form");
      return;
    }

    setState("done");
  }

  // ── RENDER ──

  if (state === "loading") {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-3 py-16">
          <div className="w-2 h-2 rounded-full bg-ink animate-pulse" />
          <span className="text-xs uppercase tracking-widest text-ink-mute">
            Validating link…
          </span>
        </div>
      </Shell>
    );
  }

  if (state === "expired") {
    return (
      <Shell>
        <StatusMessage
          icon="⏰"
          title="Link expired"
          message="This vendor form link has expired. Please contact the Vahan incharge for a new link."
        />
      </Shell>
    );
  }

  if (state === "used") {
    return (
      <Shell>
        <StatusMessage
          icon="✓"
          title="Already submitted"
          message="Vehicle details have already been submitted through this link. If you need to make changes, contact the Vahan incharge."
        />
      </Shell>
    );
  }

  if (state === "error") {
    return (
      <Shell>
        <StatusMessage
          icon="!"
          title="Something went wrong"
          message={errorMsg || "This link is invalid."}
        />
      </Shell>
    );
  }

  if (state === "done") {
    return (
      <Shell>
        <div className="text-center py-8">
          <div className="w-12 h-12 rounded-full bg-green-50 mx-auto flex items-center justify-center mb-5">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
              <path
                d="M5 11L9 15L17 7"
                stroke="#16a34a"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className="font-display text-2xl">Vehicles submitted</h2>
          <p className="mt-3 text-sm text-ink-mute max-w-sm mx-auto">
            {vehicles.length} vehicle{vehicles.length === 1 ? "" : "s"}{" "}
            submitted successfully. The Vahan incharge has been notified.
          </p>
          <p className="mt-4 text-xs text-ink-mute">
            You can close this page now.
          </p>
        </div>
      </Shell>
    );
  }

  // ── FORM STATE ──
  const pickupDate = requestData?.pickup_datetime
    ? new Date(requestData.pickup_datetime)
    : null;
  const items = requestData?.items || [];

  return (
    <Shell>
      {/* Request summary */}
      <div className="card p-4 mb-6 bg-paper-soft/50">
        <div className="text-[11px] uppercase tracking-widest text-ink-mute mb-2">
          Vehicle request details
        </div>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          {requestData?.neta_name && (
            <div>
              <span className="text-ink-mute">Neta: </span>
              <span className="font-medium">{requestData.neta_name}</span>
            </div>
          )}
          {pickupDate && (
            <div>
              <span className="text-ink-mute">Pickup: </span>
              <span className="font-medium">
                {pickupDate.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}{" "}
                at{" "}
                {pickupDate.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          )}
          {requestData?.pickup_address && (
            <div className="sm:col-span-2">
              <span className="text-ink-mute">Address: </span>
              <span className="font-medium">{requestData.pickup_address}</span>
            </div>
          )}
        </div>
        {items.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {items.map((it, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-paper text-ink-mute font-medium border border-ink/10"
              >
                <span className="font-mono text-ink">{it.quantity}×</span>
                {it.vehicle_category}
              </span>
            ))}
          </div>
        )}
        {requestData?.notes && (
          <p className="text-xs text-ink-mute mt-2 italic">
            {requestData.notes}
          </p>
        )}
      </div>

      {/* Vehicle entry form */}
      <form onSubmit={handleSubmit}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg">
            Enter vehicle & driver details
          </h2>
          <button
            type="button"
            onClick={addVehicle}
            className="btn-ghost text-xs"
            disabled={state === "submitting"}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
              <path
                d="M6 2V10M2 6H10"
                stroke="currentColor"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
            Add vehicle
          </button>
        </div>

        <div className="space-y-4">
          {vehicles.map((v, idx) => (
            <div key={idx} className="card p-4 relative">
              {vehicles.length > 1 && (
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-medium text-ink-mute uppercase tracking-wide">
                    Vehicle {idx + 1}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeVehicle(idx)}
                    className="text-xs text-ink-mute hover:text-red-600 transition-colors"
                    disabled={state === "submitting"}
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Vehicle number</label>
                  <input
                    type="text"
                    className="input font-mono uppercase"
                    value={v.registration_no}
                    onChange={(e) =>
                      updateVehicle(idx, "registration_no", e.target.value)
                    }
                    placeholder="GJ 01 AQ 1234"
                    required
                    disabled={state === "submitting"}
                  />
                </div>
                <div>
                  <label className="label">Vehicle type</label>
                  <input
                    type="text"
                    className="input"
                    value={v.vehicle_type}
                    onChange={(e) =>
                      updateVehicle(idx, "vehicle_type", e.target.value)
                    }
                    placeholder="e.g. Innova Crysta"
                    required
                    disabled={state === "submitting"}
                  />
                </div>
                <div>
                  <label className="label">Driver name</label>
                  <input
                    type="text"
                    className="input"
                    value={v.driver_name}
                    onChange={(e) =>
                      updateVehicle(idx, "driver_name", e.target.value)
                    }
                    placeholder="Full name"
                    required
                    disabled={state === "submitting"}
                  />
                </div>
                <div>
                  <label className="label">Driver mobile</label>
                  <input
                    type="tel"
                    className="input"
                    value={v.driver_mobile}
                    onChange={(e) =>
                      updateVehicle(idx, "driver_mobile", e.target.value)
                    }
                    placeholder="+91 98765 43210"
                    required
                    disabled={state === "submitting"}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {errorMsg && state === "form" && (
          <div className="mt-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          className="btn-primary w-full mt-6"
          disabled={state === "submitting" || !allValid}
        >
          {state === "submitting"
            ? "Submitting…"
            : `Submit ${vehicles.length} vehicle${vehicles.length === 1 ? "" : "s"}`}
        </button>
      </form>
    </Shell>
  );
}

// ── Shell wrapper (minimal, no auth) ──

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-paper paper-grain">
      <header className="border-b border-ink/10 bg-paper/80 backdrop-blur">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-bold text-paper"
              style={{ backgroundColor: "var(--accent)" }}
            >
              P
            </div>
            <span className="text-xs uppercase tracking-widest text-ink-mute">
              Pravas · Vendor Form
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 sm:py-10">{children}</main>

      <footer className="border-t border-ink/10 py-4">
        <div className="max-w-2xl mx-auto px-4 text-[11px] text-ink-mute text-center">
          This is a one-time form. No login required.
        </div>
      </footer>
    </div>
  );
}

function StatusMessage({ icon, title, message }) {
  return (
    <div className="text-center py-12">
      <div className="w-12 h-12 rounded-full bg-paper-soft mx-auto flex items-center justify-center mb-5 text-xl">
        {icon}
      </div>
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-3 text-sm text-ink-mute max-w-sm mx-auto">{message}</p>
    </div>
  );
}
