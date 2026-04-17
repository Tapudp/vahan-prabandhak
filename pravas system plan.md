# Pravas System — Planning & Business Logic

> **Purpose of this document:** Single source of truth for the Pravas coordination system. Captures business context, actors, workflows, technical decisions, data model, and phased build plan. Paste into a fresh Claude chat to restore full context.

---

## 1. Business Context

The system is a **logistics coordination platform for a political party** (initial client: BJP, Gujarat). It coordinates the on-ground travel, transport, accommodation, aviation, and VIP-protocol needs of party leaders — especially during election periods when "star pracharaks" (star campaigners) move constantly across constituencies.

Language note: the team is Gujarati-speaking. Some domain terms in this doc are Gujarati written in English script.

### Glossary
| Term | Meaning |
|---|---|
| Pravas | Travel |
| Vahan | Vehicle |
| Neta | Political leader / the traveller |
| Star Pracharak | High-profile campaigner (VIP tier) |
| Prabandhak | Incharge / organiser of a department |
| Vidhan Sabha | State legislative assembly (context: elections) |

---

## 2. System Structure — Five Departments

The umbrella system has **five verticals**, each with its own **Prabandhak** (department incharge):

1. **Pravas (Travel)** — the orchestrator; generates needs for the other four
2. **Vahan (Vehicle)** — cars, SUVs (Fortuner, Innova, Swift, etc.)
3. **Aviation** — planes and helicopters
4. **Hotel** — accommodation
5. **Protocol** — VIP reception, political guides, airport pickups (only for star pracharaks / VIPs)

### How Pravas drives the others
When a Pravas request is created, it captures:
- Neta name
- Mobile number
- Date
- Start location
- Approximate duration (number of days)
- Whether the trip requires a star pracharak / VIP handling (this decides if Protocol is engaged)

From this, downstream needs flow into Vahan, Hotel, Aviation, and Protocol as applicable.

### Current build scope
**Phase 1 of the product = Vahan module only.** The other four will be built later but the data model will anticipate them (notably a nullable `pravas_id` on Vahan records so Pravas can parent them later without migration pain).

---

## 3. Actors & Roles

### 3.1 Role tiers (three-tier model)

The system has **three cleanly separated role tiers**. The same human can hold multiple roles across tiers (e.g., one person may be both Mukhya Prabandhak and Vahan Prabandhak), but each role is a distinct hat. When a user has multiple roles, they **explicitly switch** between them — the system never auto-merges permissions. This keeps the audit trail unambiguous.

| Tier | Role | Scope | Can operate? |
|---|---|---|---|
| 1 | **Tenant Admin** | Tenant config, branding, user provisioning, billing | No operational work |
| 2 | **Mukhya Prabandhak** (Chief Organiser) | Cross-department oversight within one tenant | **Oversight & delegation only.** Cannot create department requests directly. Must switch to a department Prabandhak hat to operate. |
| 3 | **Department Prabandhak** | Single department: Pravas / Vahan / Aviation / Hotel / Protocol | Full operational authority within their department |

**Key design rule:** Mukhya Prabandhak is strictly non-operational. They see everything, delegate, and review — but any actual request creation or modification must happen under a department Prabandhak login. This is enforced at the UI level (no "create request" buttons for Mukhya) and at the RLS/RPC level (writes to department tables reject Mukhya role).

### 3.2 Actors (Vahan Module — Phase 1)

| Actor | App access | Notes |
|---|---|---|
| Tenant Admin | Full app login | Provisions users, configures branding. Not involved in day-to-day operations. |
| Mukhya Prabandhak | Full app login (oversight UI) | Sees all 5 departments within tenant. Delegates. Reviews audit log. Does NOT create/modify department requests. |
| Vahan Prabandhak | Full app login (operational UI) | Creates requests, generates vendor link, confirms submissions, forwards details to Neta and Driver |
| Vendor | **No login.** Per-request tokenized public form link | Receives a one-time form URL from the Vahan Prabandhak; fills vehicle + driver details; submits |
| Driver | **No app.** | Receives Neta details via manual SMS/WhatsApp from Prabandhak (T-2 to T-4 hours before pickup). Automation deferred. |
| Neta (Traveller) | **No app.** | Receives vehicle + driver details from Prabandhak via manual SMS/WhatsApp |

### 3.3 Department scoping

Each of the 5 departments has its own Prabandhak. Department Prabandhak roles are **department-scoped** — a Vahan Prabandhak cannot act on Hotel requests and vice versa. Schema and RLS enforce this from day one.

### 3.4 Delegations

Mukhya Prabandhak can formally delegate a department to another user for a defined period (e.g., "cover Vahan for 3 days while the regular Prabandhak is unavailable"). Delegations are first-class records with audit trail, not ad-hoc permission tweaks. Delegated users get department Prabandhak rights for the specified window and department only.

---

## 4. Vahan Workflow (End-to-End)

1. **Request created** by Vahan Prabandhak with:
   - Number and type of vehicles needed (e.g., 1 Fortuner + 4 Innova)
   - Pickup date & time
   - Pickup address
   - Neta info (name, mobile, etc. — may be partial at this stage)

2. **Vendor form link generated** — a unique tokenized URL tied to this specific request. Prabandhak calls the vendor (offline, by phone) and shares the link over WhatsApp/SMS.

3. **Vendor fills form** (public page, no login). Form supports **one or many vehicle entries** in a single submission:
   - Vehicle No. / registration (e.g., GJ 01 AQ 1234)
   - Vehicle Type (e.g., Innova Crysta, Innova Hycross)
   - Driver name
   - Driver mobile number

4. **Prabandhak reviews submission** on their dashboard, confirms.

5. **Vehicle details forwarded to Neta** — manually, via WhatsApp/SMS, at Prabandhak's discretion. App displays the info in a shareable/copyable format.

6. **Driver dispatch (T-2 to T-4 hours before pickup)** — Prabandhak manually sends Neta's address and contact to the driver via SMS/WhatsApp. App may show a reminder. (Automation is a later phase.)

7. **Trip happens** (offline).

8. **Trip closed** in the app.

### Request lifecycle (states)
```
Draft
  → Sent to Vendor          (vendor link generated & shared)
  → Vendor Submitted        (vendor fills form)
  → Confirmed by Incharge   (Prabandhak reviews)
  → Details Sent to Neta    (marker — manual action outside app)
  → Driver Notified         (marker — manual action outside app)
  → Trip Started
  → Trip Completed
```

### Deferred decisions (explicitly open)
- **Neta-to-specific-car matching** in multi-car requests — not built now; can be added later.
- **Vendor pool / directory** — not built now. Prabandhak knows whom to call.
- **Automated SMS/WhatsApp dispatch** to driver — manual in phase 1, automation later (likely Supabase Edge Functions + a gateway like MSG91 / Twilio / WhatsApp Business API).

---

## 5. Technical Decisions

### Stack
- **Frontend:** React.js (mobile-first, responsive)
- **Backend / DB / Auth:** Supabase (PostgreSQL + Auth + RLS + Storage + Edge Functions)
- **Hosting:** Supabase free tier + Vercel/Netlify free tier for React app
- **Custom API service:** not needed in phase 1. Supabase covers it. Revisit if complex orchestration arises when Pravas/Aviation/Protocol come online.

### Why Supabase (again)
- Row-Level Security maps cleanly to department-scoped Prabandhak roles
- Tokenized public form link pattern works well (anon key + RPC or signed token validated in Edge Function)
- Realtime subscriptions for Prabandhak dashboard (see vendor submission arrive live)
- Edge Functions ready for future SMS/WhatsApp automation
- Team already has experience from previous app — no learning tax
- Free tier sufficient for phase 1 pilot

### Key design principles
- **Mobile-first UI** — Prabandhaks are in the field on phones
- **English UI only** for phase 1 (Gujarati deferred to keep scope tight)
- **Multi-tenant ready from day one** — branding (logo, colors, party name) driven by a config file / DB config table, not hardcoded. Initial tenant: BJP Gujarat. Future: other parties or other Gujarat units.
- **Audit log** from day one — who changed what, when. Election contexts produce disputes; traceability matters.
- **Pravas-ready schema** — Vahan tables carry a nullable `pravas_id` FK so the future Pravas module can adopt existing records without migration.

---

## 6. Data Model (Phase 1 — Vahan Focus)

High-level tables. Exact column types to be finalised during Phase 0.

### `tenants`
- `id`, `name` (e.g., "BJP Gujarat"), `branding_config` (JSON: logo URL, colors, display name), `created_at`

### `users`
- Supabase Auth users. App-level profile: `id`, `tenant_id`, `full_name`, `mobile`, `created_at`

### `user_roles`
- `user_id`, `tenant_id`, `role` (enum: `tenant_admin | mukhya_prabandhak | department_prabandhak`), `department` (enum: `pravas | vahan | aviation | hotel | protocol`; **NULL for `tenant_admin` and `mukhya_prabandhak`**, required for `department_prabandhak`)
- A user can hold multiple roles (multiple rows). When logging in with multiple roles, the user explicitly picks a hat — roles are never auto-merged.
- Constraint: `department` must be NULL when role is `tenant_admin` or `mukhya_prabandhak`, and must be NOT NULL when role is `department_prabandhak`.

### `delegations`
- `id`, `tenant_id`, `delegator_user_id` (the Mukhya Prabandhak granting), `delegate_user_id` (the user receiving temporary rights), `department`, `valid_from`, `valid_until`, `reason` (optional text), `revoked_at` (nullable), `created_at`
- During the validity window, the delegate effectively has Department Prabandhak rights for that department. RLS policies check active delegations in addition to `user_roles`.

### `pravas_requests` *(placeholder table for phase 1 — minimal, will be fleshed out when Pravas module is built)*
- `id`, `tenant_id`, `neta_name`, `neta_mobile`, `start_date`, `start_location`, `duration_days`, `is_vip`, `status`, `created_by`, `created_at`

### `vahan_requests`
- `id`, `tenant_id`, `pravas_id` (nullable FK → `pravas_requests`), `pickup_datetime`, `pickup_address`, `neta_name`, `neta_mobile`, `status` (lifecycle enum), `created_by`, `created_at`, `updated_at`

### `vahan_request_items` (requirements — "we need 1 Fortuner + 4 Innova")
- `id`, `vahan_request_id`, `vehicle_category` (e.g., Fortuner / Innova / Swift / other), `quantity`, `notes`

### `vendor_form_tokens`
- `id`, `vahan_request_id`, `token` (random, unguessable), `expires_at`, `used_at`, `created_at`

### `vahan_vehicles` (vendor-submitted actual vehicles)
- `id`, `vahan_request_id`, `registration_no`, `vehicle_type`, `driver_name`, `driver_mobile`, `submitted_via_token_id`, `submitted_at`

### `audit_log`
- `id`, `tenant_id`, `actor_user_id` (nullable — vendor submissions have no user), `actor_role` (which hat the user was wearing: `tenant_admin | mukhya_prabandhak | department_prabandhak`), `actor_department` (nullable; the department hat they were wearing at time of action), `actor_type` (enum: `user | vendor_token | system`), `entity_type`, `entity_id`, `action`, `before_state` (JSON), `after_state` (JSON), `created_at`
- Capturing `actor_role` and `actor_department` alongside `actor_user_id` means the log always answers "who did what, **as whom**" — critical for the multi-hat case.

### RLS posture
- All tables scoped by `tenant_id`.
- `vahan_*` read: users with `department_prabandhak` role for `vahan` in that tenant, OR users with an active `delegations` row for `vahan`, OR users with `mukhya_prabandhak` role (read-only for Mukhya).
- `vahan_*` write: **only** `department_prabandhak` (for vahan) or active delegates. Mukhya Prabandhak is **denied** write access at the RLS level — oversight is read-only in the data layer.
- Public vendor form uses a dedicated RPC or Edge Function that validates the token and inserts into `vahan_vehicles` — the anon role has **no direct table access**.
- Role-switching is a UI concern: the frontend sends the active role as context, and RLS policies validate that the user actually holds that role before permitting the action.

---

## 7. Phased Build Plan

### Phase 0 — Foundation (setup, no user-facing features)
- Supabase project, schema, RLS policies
- React app scaffolding, routing, layout shell, mobile-first styling baseline
- Tenant config loader (branding from DB/config)
- Auth flow with **role-switcher** (if user holds multiple roles, they pick a hat on login or via top-bar switcher)
- `user_roles` and `delegations` tables wired up
- Audit log plumbing (trigger-based or app-level), capturing `actor_role` + `actor_department`
- Minimal Mukhya Prabandhak shell view (empty dashboard; real oversight features land in later phases)

### Phase 1 — Incharge request creation
- Vahan Prabandhak dashboard
- Create Vahan request form (vehicles needed, pickup date/time/address, Neta info)
- List view of own requests with status

### Phase 2 — Vendor form flow
- "Generate vendor link" action on a request → creates token, produces copy-friendly URL
- Public vendor form page (no auth, token-validated)
- Multi-vehicle entry UI (add/remove rows)
- Submission writes to `vahan_vehicles`, updates request status, invalidates token
- Prabandhak sees submission on dashboard (ideally realtime)

### Phase 3 — Dispatch & handoff
- "Confirm submission" action
- Display Neta-facing summary (vehicle + driver details) in a copy-ready format
- Display driver-facing summary (Neta address + contact) in a copy-ready format
- Status markers: "Details sent to Neta", "Driver notified" (manual checkboxes for now)
- T-2hr reminder surfacing on dashboard

### Phase 4 — Lifecycle, polish, audit UI
- Trip started / completed states
- History & search for past requests
- Audit log viewer (per-request timeline)
- Mobile polish pass, PWA install prompt
- Basic reporting (counts per date range, per vendor, etc.)

### Phase 5 — Pravas integration seams
- Minimal Pravas module: create a Pravas record, which can spawn a Vahan request linked via `pravas_id`
- Prepares groundwork for Hotel / Aviation / Protocol modules

### Later phases (not scoped yet)
- Hotel, Aviation, Protocol modules
- Automated SMS/WhatsApp dispatch (Edge Function + gateway)
- Vendor directory & rating
- Neta-to-specific-vehicle assignment
- Gujarati UI
- Multi-tenant onboarding flow

---

## 8. Open Questions / Future Revisit

- Exact SMS/WhatsApp gateway choice (MSG91, Twilio, Gupshup, WhatsApp Business Cloud API) — relevant when automation phase starts
- Whether Prabandhaks should be able to delegate to assistants (sub-roles)
- Offline support / poor-connectivity handling in field conditions
- Data retention policy (especially for audit log and Neta mobile numbers — PII)
- Whether star-pracharak flag on Pravas should auto-trigger Protocol workflow or just suggest it

---

*Document version: v3 — Phase 0 complete. Added three-tier role model, auth race-condition fix, RLS temporarily disabled for dev (re-enable with simplified policies before production). Phase 1 up next.*

---

## Appendix: Phase 0 Lessons Learned

1. **Supabase auth race condition**: `onAuthStateChange` fires `INITIAL_SESSION(null)` before `SIGNED_IN(session)` when restoring tokens. Solution: 500ms grace period on initial load before concluding no session. Also must `setLoading(true)` before async profile fetch to prevent React rendering with stale null profile.

2. **Supabase free-tier email rate limits**: Built-in email is limited to ~3/hour. Magic links are unreliable for dev. Added password login as primary sign-in method. Recommend setting up Resend SMTP for production.

3. **User provisioning pain**: Manual UUID copy-pasting via SQL editor is error-prone and blocks onboarding. Phase 1 must include an in-app admin invite flow as the very first feature.

4. **RLS circular evaluation**: Complex helper-function-based RLS policies caused hangs. Temporarily disabled for dev. Need simplified self-read policies before re-enabling.

5. **Supabase dashboard UI changes**: API keys page restructured (publishable/secret keys vs legacy anon/service_role tabs). README instructions need to account for evolving dashboard layouts.