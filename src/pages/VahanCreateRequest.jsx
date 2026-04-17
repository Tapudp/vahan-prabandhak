import { useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

const VEHICLE_CATEGORIES = [
  "Fortuner",
  "Innova Crysta",
  "Innova Hycross",
  "Swift Dzire",
  "Ertiga",
  "Scorpio",
  "Bolero",
  "Other",
];

const emptyItem = () => ({
  vehicle_category: "Innova Crysta",
  quantity: 1,
  notes: "",
});

export default function VahanCreateRequest() {
  const { tenant, user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    pickup_date: "",
    pickup_time: "",
    pickup_address: "",
    neta_name: "",
    neta_mobile: "",
    notes: "",
  });
  const [items, setItems] = useState([emptyItem()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function updateItem(index, field, value) {
    setItems((prev) =>
      prev.map((it, i) => (i === index ? { ...it, [field]: value } : it)),
    );
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function removeItem(index) {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  const totalVehicles = items.reduce(
    (sum, it) => sum + (parseInt(it.quantity, 10) || 0),
    0,
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.pickup_date || !form.pickup_time || !form.pickup_address) return;

    setSubmitting(true);
    setError(null);

    try {
      // Combine date + time into timestamptz
      const pickupDatetime = new Date(
        `${form.pickup_date}T${form.pickup_time}`,
      ).toISOString();

      // 1. Insert the request
      const { data: req, error: reqErr } = await supabase
        .from("vahan_requests")
        .insert({
          tenant_id: tenant.id,
          pickup_datetime: pickupDatetime,
          pickup_address: form.pickup_address.trim(),
          neta_name: form.neta_name.trim() || null,
          neta_mobile: form.neta_mobile.trim() || null,
          notes: form.notes.trim() || null,
          status: "draft",
          created_by: user.id,
        })
        .select("id")
        .single();

      if (reqErr) throw reqErr;

      // 2. Insert vehicle requirement items
      const itemRows = items
        .filter((it) => it.vehicle_category && parseInt(it.quantity, 10) > 0)
        .map((it) => ({
          vahan_request_id: req.id,
          vehicle_category: it.vehicle_category,
          quantity: parseInt(it.quantity, 10),
          notes: it.notes.trim() || null,
        }));

      if (itemRows.length > 0) {
        const { error: itemsErr } = await supabase
          .from("vahan_request_items")
          .insert(itemRows);
        if (itemsErr) throw itemsErr;
      }

      // 3. Navigate back to dashboard
      navigate("/vahan", { replace: true });
    } catch (err) {
      console.error("[vahan-create] error:", err);
      setError(err.message || "Failed to create request.");
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${tenant?.name} · Vahan`}
        title="New vehicle request"
        description="Specify pickup details, the neta's info, and vehicle requirements."
      />

      <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
        {/* ── Pickup details ── */}
        <section className="card p-5 space-y-4">
          <h3 className="font-display text-base flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-ink text-paper text-[11px] font-bold flex items-center justify-center">
              1
            </span>
            Pickup details
          </h3>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pickup-date" className="label">
                Pickup date
              </label>
              <input
                id="pickup-date"
                type="date"
                className="input"
                value={form.pickup_date}
                onChange={(e) => updateForm("pickup_date", e.target.value)}
                required
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="pickup-time" className="label">
                Pickup time
              </label>
              <input
                id="pickup-time"
                type="time"
                className="input"
                value={form.pickup_time}
                onChange={(e) => updateForm("pickup_time", e.target.value)}
                required
                disabled={submitting}
              />
            </div>
          </div>

          <div>
            <label htmlFor="pickup-address" className="label">
              Pickup address
            </label>
            <textarea
              id="pickup-address"
              className="input min-h-[72px] resize-y"
              value={form.pickup_address}
              onChange={(e) => updateForm("pickup_address", e.target.value)}
              placeholder="e.g. Circuit House, Sector 10, Gandhinagar"
              required
              disabled={submitting}
            />
          </div>
        </section>

        {/* ── Neta info ── */}
        <section className="card p-5 space-y-4">
          <h3 className="font-display text-base flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-ink text-paper text-[11px] font-bold flex items-center justify-center">
              2
            </span>
            Neta info
            <span className="text-[11px] text-ink-mute font-normal ml-1">
              (optional now, can add later)
            </span>
          </h3>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="neta-name" className="label">
                Neta name
              </label>
              <input
                id="neta-name"
                type="text"
                className="input"
                value={form.neta_name}
                onChange={(e) => updateForm("neta_name", e.target.value)}
                placeholder="e.g. Shri Amit Shah"
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="neta-mobile" className="label">
                Neta mobile
              </label>
              <input
                id="neta-mobile"
                type="tel"
                className="input"
                value={form.neta_mobile}
                onChange={(e) => updateForm("neta_mobile", e.target.value)}
                placeholder="+91 98765 43210"
                disabled={submitting}
              />
            </div>
          </div>
        </section>

        {/* ── Vehicle requirements ── */}
        <section className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-ink text-paper text-[11px] font-bold flex items-center justify-center">
                3
              </span>
              Vehicles needed
              {totalVehicles > 0 && (
                <span className="text-xs text-ink-mute font-normal">
                  ({totalVehicles} total)
                </span>
              )}
            </h3>
            <button
              type="button"
              onClick={addItem}
              className="btn-ghost text-xs"
              disabled={submitting}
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
              Add type
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row gap-3 p-3 rounded-md bg-paper-soft/50 border border-ink/5"
              >
                <div className="flex-1">
                  <label className="label">Category</label>
                  <select
                    className="input"
                    value={item.vehicle_category}
                    onChange={(e) =>
                      updateItem(idx, "vehicle_category", e.target.value)
                    }
                    disabled={submitting}
                  >
                    {VEHICLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="w-24">
                  <label className="label">Qty</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    className="input text-center"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(idx, "quantity", e.target.value)
                    }
                    disabled={submitting}
                  />
                </div>

                <div className="flex-1">
                  <label className="label">Notes</label>
                  <input
                    type="text"
                    className="input"
                    value={item.notes}
                    onChange={(e) => updateItem(idx, "notes", e.target.value)}
                    placeholder="e.g. with AC, diesel"
                    disabled={submitting}
                  />
                </div>

                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="self-end sm:self-center p-2 text-ink-mute hover:text-red-600 transition-colors"
                    aria-label="Remove"
                    disabled={submitting}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
                      <path
                        d="M3 3L11 11M11 3L3 11"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* ── Notes ── */}
        <section className="card p-5">
          <label htmlFor="req-notes" className="label">
            Additional notes (optional)
          </label>
          <textarea
            id="req-notes"
            className="input min-h-[60px] resize-y"
            value={form.notes}
            onChange={(e) => updateForm("notes", e.target.value)}
            placeholder="Any special instructions for the vendor…"
            disabled={submitting}
          />
        </section>

        {/* ── Error ── */}
        {error && (
          <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-3">
            {error}
          </div>
        )}

        {/* ── Actions ── */}
        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="btn-primary"
            disabled={
              submitting ||
              !form.pickup_date ||
              !form.pickup_time ||
              !form.pickup_address
            }
          >
            {submitting ? "Creating…" : "Create request"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate("/vahan")}
            disabled={submitting}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
