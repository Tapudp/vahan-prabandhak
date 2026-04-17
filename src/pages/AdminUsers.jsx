import { useEffect, useState, useCallback } from "react";
import PageHeader from "../components/PageHeader";
import Modal from "../components/Modal";
import { supabase } from "../lib/supabase";
import { adminAuthClient } from "../lib/adminAuth";
import { useAuth } from "../contexts/AuthContext";
import { ROLE_LABELS, DEPARTMENT_LABELS } from "../lib/roles";

const ALL_DEPARTMENTS = ["pravas", "vahan", "aviation", "hotel", "protocol"];

export default function AdminUsers() {
  const { tenant } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showInvite, setShowInvite] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Fetch all profiles in this tenant, with their roles
    const { data: profiles, error: pErr } = await supabase
      .from("profiles")
      .select("id, full_name, mobile, created_at")
      .eq("tenant_id", tenant?.id)
      .order("created_at", { ascending: true });

    if (pErr) {
      setError(pErr.message);
      setLoading(false);
      return;
    }

    const { data: allRoles, error: rErr } = await supabase
      .from("user_roles")
      .select("id, user_id, role, department")
      .eq("tenant_id", tenant?.id);

    if (rErr) {
      setError(rErr.message);
      setLoading(false);
      return;
    }

    // Group roles by user
    const roleMap = {};
    (allRoles || []).forEach((r) => {
      if (!roleMap[r.user_id]) roleMap[r.user_id] = [];
      roleMap[r.user_id].push(r);
    });

    setUsers(
      (profiles || []).map((p) => ({
        ...p,
        roles: roleMap[p.id] || [],
      })),
    );
    setLoading(false);
  }, [tenant?.id]);

  useEffect(() => {
    if (tenant?.id) loadUsers();
  }, [tenant?.id, loadUsers]);

  return (
    <div>
      <PageHeader
        eyebrow={tenant?.name}
        title="Users & roles"
        description="Invite team members and assign their department roles."
      />

      <div className="flex items-center justify-between mb-6">
        <div className="text-sm text-ink-mute">
          {loading
            ? "Loading…"
            : `${users.length} user${users.length === 1 ? "" : "s"}`}
        </div>
        <button className="btn-primary" onClick={() => setShowInvite(true)}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <path
              d="M7 2V12M2 7H12"
              stroke="currentColor"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
          Invite user
        </button>
      </div>

      {error && (
        <div className="card p-4 text-sm text-red-700 bg-red-50 border-red-200 mb-4">
          {error}
        </div>
      )}

      {!loading && users.length === 0 && (
        <div className="card p-10 text-center">
          <div className="w-10 h-10 rounded-full bg-paper-soft mx-auto flex items-center justify-center mb-4">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path
                d="M9 9C10.66 9 12 7.66 12 6C12 4.34 10.66 3 9 3C7.34 3 6 4.34 6 6C6 7.66 7.34 9 9 9ZM9 10.5C6.33 10.5 1 11.84 1 14.5V16H17V14.5C17 11.84 11.67 10.5 9 10.5Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h2 className="font-display text-xl">No users yet</h2>
          <p className="mt-2 text-sm text-ink-mute max-w-sm mx-auto">
            Invite your first team member to get started.
          </p>
        </div>
      )}

      {!loading && users.length > 0 && (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-ink/10">
            {users.map((u) => (
              <li key={u.id} className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-sm">{u.full_name}</div>
                    {u.mobile && (
                      <div className="text-xs text-ink-mute mt-0.5 font-mono">
                        {u.mobile}
                      </div>
                    )}
                  </div>
                  <div className="text-[10px] text-ink-mute font-mono">
                    {new Date(u.created_at).toLocaleDateString()}
                  </div>
                </div>
                {u.roles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2.5">
                    {u.roles.map((r) => (
                      <RoleBadge key={r.id} role={r} />
                    ))}
                  </div>
                )}
                {u.roles.length === 0 && (
                  <div className="text-[11px] text-ink-mute mt-2 italic">
                    No roles assigned
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <InviteModal
        open={showInvite}
        onClose={() => setShowInvite(false)}
        tenantId={tenant?.id}
        onSuccess={() => {
          setShowInvite(false);
          loadUsers();
        }}
      />
    </div>
  );
}

function RoleBadge({ role }) {
  const label =
    role.role === "department_prabandhak"
      ? `${DEPARTMENT_LABELS[role.department]} Prabandhak`
      : ROLE_LABELS[role.role];

  return (
    <span className="inline-flex items-center text-[10px] uppercase tracking-widest px-2 py-1 rounded bg-paper-soft text-ink-mute font-mono">
      {label}
    </span>
  );
}

// ─── Invite Modal ────────────────────────────────────────────────

function InviteModal({ open, onClose, tenantId, onSuccess }) {
  const [step, setStep] = useState("form"); // 'form' | 'submitting' | 'done' | 'error'
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    full_name: "",
    mobile: "",
    // Role assignments
    is_tenant_admin: false,
    is_mukhya: false,
    departments: [], // array of department enum strings
  });
  const [errorMsg, setErrorMsg] = useState("");

  // Reset state when modal opens/closes
  useEffect(() => {
    if (open) {
      setStep("form");
      setFormData({
        email: "",
        password: "",
        full_name: "",
        mobile: "",
        is_tenant_admin: false,
        is_mukhya: false,
        departments: [],
      });
      setErrorMsg("");
    }
  }, [open]);

  function updateField(field, value) {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }

  function toggleDepartment(dept) {
    setFormData((prev) => ({
      ...prev,
      departments: prev.departments.includes(dept)
        ? prev.departments.filter((d) => d !== dept)
        : [...prev.departments, dept],
    }));
  }

  const hasAnyRole =
    formData.is_tenant_admin ||
    formData.is_mukhya ||
    formData.departments.length > 0;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!formData.email || !formData.password || !formData.full_name) return;
    if (!hasAnyRole) {
      setErrorMsg("Assign at least one role.");
      return;
    }

    setStep("submitting");
    setErrorMsg("");

    try {
      // 1. Create auth user via the non-session client
      const { data: signUpData, error: signUpErr } =
        await adminAuthClient.auth.signUp({
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
          options: {
            data: {
              tenant_id: tenantId,
              full_name: formData.full_name.trim(),
              mobile: formData.mobile.trim() || null,
            },
          },
        });

      if (signUpErr) throw signUpErr;

      const newUserId = signUpData.user?.id;
      if (!newUserId) throw new Error("User creation returned no ID.");

      // 2. Build role rows
      const roleRows = [];
      if (formData.is_tenant_admin) {
        roleRows.push({
          user_id: newUserId,
          tenant_id: tenantId,
          role: "tenant_admin",
          department: null,
        });
      }
      if (formData.is_mukhya) {
        roleRows.push({
          user_id: newUserId,
          tenant_id: tenantId,
          role: "mukhya_prabandhak",
          department: null,
        });
      }
      for (const dept of formData.departments) {
        roleRows.push({
          user_id: newUserId,
          tenant_id: tenantId,
          role: "department_prabandhak",
          department: dept,
        });
      }

      // 3. Insert roles using the admin's authenticated session
      if (roleRows.length > 0) {
        const { error: rolesErr } = await supabase
          .from("user_roles")
          .insert(roleRows);
        if (rolesErr) throw rolesErr;
      }

      setStep("done");
    } catch (err) {
      console.error("[invite] error:", err);
      setErrorMsg(err.message || "Something went wrong.");
      setStep("error");
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Invite user">
      {step === "done" ? (
        <div className="text-center py-4">
          <div className="w-10 h-10 rounded-full bg-green-50 mx-auto flex items-center justify-center mb-4">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path
                d="M4 9L7.5 12.5L14 5.5"
                stroke="#16a34a"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h3 className="font-display text-xl">User invited</h3>
          <p className="mt-2 text-sm text-ink-mute">
            <span className="font-mono text-ink text-[13px]">
              {formData.full_name}
            </span>{" "}
            can now sign in with their email and password.
          </p>
          <div className="flex gap-3 mt-6 justify-center">
            <button className="btn-secondary" onClick={onClose}>
              Done
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                setStep("form");
                setFormData({
                  email: "",
                  password: "",
                  full_name: "",
                  mobile: "",
                  is_tenant_admin: false,
                  is_mukhya: false,
                  departments: [],
                });
                setErrorMsg("");
              }}
            >
              Invite another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Identity */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-medium text-ink-mute uppercase tracking-wide mb-1">
              Identity
            </legend>
            <div>
              <label htmlFor="inv-name" className="label">
                Full name
              </label>
              <input
                id="inv-name"
                type="text"
                className="input"
                value={formData.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
                placeholder="e.g. Ramesh Patel"
                required
                disabled={step === "submitting"}
              />
            </div>
            <div>
              <label htmlFor="inv-mobile" className="label">
                Mobile (optional)
              </label>
              <input
                id="inv-mobile"
                type="tel"
                className="input"
                value={formData.mobile}
                onChange={(e) => updateField("mobile", e.target.value)}
                placeholder="+91 98765 43210"
                disabled={step === "submitting"}
              />
            </div>
          </fieldset>

          {/* Credentials */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-medium text-ink-mute uppercase tracking-wide mb-1">
              Credentials
            </legend>
            <div>
              <label htmlFor="inv-email" className="label">
                Email
              </label>
              <input
                id="inv-email"
                type="email"
                className="input"
                value={formData.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="user@example.com"
                autoComplete="off"
                required
                disabled={step === "submitting"}
              />
            </div>
            <div>
              <label htmlFor="inv-password" className="label">
                Initial password
              </label>
              <input
                id="inv-password"
                type="text"
                className="input font-mono text-[13px]"
                value={formData.password}
                onChange={(e) => updateField("password", e.target.value)}
                placeholder="min 6 characters"
                autoComplete="off"
                required
                minLength={6}
                disabled={step === "submitting"}
              />
              <p className="text-[11px] text-ink-mute mt-1">
                Share this with the user over WhatsApp/call. They can change it
                later.
              </p>
            </div>
          </fieldset>

          {/* Roles */}
          <fieldset>
            <legend className="text-xs font-medium text-ink-mute uppercase tracking-wide mb-2">
              Roles
            </legend>
            <div className="space-y-2">
              <label className="flex items-center gap-3 p-3 rounded-md border border-ink/10 hover:bg-paper-soft/50 transition-colors cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_tenant_admin}
                  onChange={(e) =>
                    updateField("is_tenant_admin", e.target.checked)
                  }
                  className="rounded border-ink/30"
                  disabled={step === "submitting"}
                />
                <div>
                  <div className="text-sm font-medium">Tenant Admin</div>
                  <div className="text-[11px] text-ink-mute">
                    Workspace config & user management
                  </div>
                </div>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-md border border-ink/10 hover:bg-paper-soft/50 transition-colors cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.is_mukhya}
                  onChange={(e) => updateField("is_mukhya", e.target.checked)}
                  className="rounded border-ink/30"
                  disabled={step === "submitting"}
                />
                <div>
                  <div className="text-sm font-medium">Mukhya Prabandhak</div>
                  <div className="text-[11px] text-ink-mute">
                    Cross-department oversight (read-only)
                  </div>
                </div>
              </label>

              <div className="border border-ink/10 rounded-md overflow-hidden">
                <div className="px-3 py-2.5 bg-paper-soft/40 border-b border-ink/10">
                  <div className="text-sm font-medium">
                    Department Prabandhak
                  </div>
                  <div className="text-[11px] text-ink-mute">
                    Select one or more departments
                  </div>
                </div>
                <div className="p-2 grid grid-cols-2 gap-1.5">
                  {ALL_DEPARTMENTS.map((dept) => (
                    <label
                      key={dept}
                      className="flex items-center gap-2 px-2.5 py-2 rounded hover:bg-paper-soft/50 transition-colors cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formData.departments.includes(dept)}
                        onChange={() => toggleDepartment(dept)}
                        className="rounded border-ink/30"
                        disabled={step === "submitting"}
                      />
                      <span className="text-sm capitalize">
                        {DEPARTMENT_LABELS[dept]}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </fieldset>

          {(errorMsg || step === "error") && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
              {errorMsg || "Something went wrong."}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary w-full"
            disabled={
              step === "submitting" ||
              !formData.email ||
              !formData.password ||
              !formData.full_name ||
              !hasAnyRole
            }
          >
            {step === "submitting" ? "Creating account…" : "Invite user"}
          </button>
        </form>
      )}
    </Modal>
  );
}
