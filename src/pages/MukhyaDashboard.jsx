import PageHeader from '../components/PageHeader';
import { DEPARTMENT_LABELS, DEPARTMENT_DESCRIPTIONS } from '../lib/roles';
import { useAuth } from '../contexts/AuthContext';

const DEPARTMENTS = ['pravas', 'vahan', 'aviation', 'hotel', 'protocol'];

export default function MukhyaDashboard() {
  const { tenant } = useAuth();

  return (
    <div>
      <PageHeader
        eyebrow={tenant?.name}
        title="Oversight"
        description="Read-only view across all departments. To act, switch into a department Prabandhak role."
      />

      <div className="mb-8 card p-4 flex items-start gap-3 text-sm bg-paper-soft/60 border-ink/10">
        <div
          className="w-1 self-stretch rounded-full shrink-0"
          style={{ backgroundColor: 'var(--accent)' }}
        />
        <div>
          <div className="font-medium text-ink">You can see, not do.</div>
          <div className="text-ink-mute mt-0.5">
            As Mukhya Prabandhak, you oversee and delegate. Operational work happens under a
            department hat.
          </div>
        </div>
      </div>

      <h2 className="font-display text-lg mb-3">Departments</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        {DEPARTMENTS.map((d) => (
          <div key={d} className="card p-5">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="font-display text-lg capitalize">{DEPARTMENT_LABELS[d]}</div>
                <div className="text-xs text-ink-mute mt-0.5">{DEPARTMENT_DESCRIPTIONS[d]}</div>
              </div>
              <div className="text-[10px] uppercase tracking-widest text-ink-mute font-mono">
                Phase 1+
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-ink-mute">
              <span>—</span>
              <span>No activity yet</span>
            </div>
          </div>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg mb-3">Delegations</h2>
        <div className="card p-5 text-sm text-ink-mute">
          No active delegations. You'll be able to hand off departments to other users here in a
          later phase.
        </div>
      </section>
    </div>
  );
}
