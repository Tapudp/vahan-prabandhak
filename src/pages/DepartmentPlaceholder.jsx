import PageHeader from '../components/PageHeader';
import { DEPARTMENT_LABELS, DEPARTMENT_DESCRIPTIONS } from '../lib/roles';
import { useAuth } from '../contexts/AuthContext';

export default function DepartmentPlaceholder({ department }) {
  const { tenant } = useAuth();

  return (
    <div>
      <PageHeader
        eyebrow={`${tenant?.name} · ${DEPARTMENT_LABELS[department]}`}
        title={`${DEPARTMENT_LABELS[department]} Prabandhak`}
        description={DEPARTMENT_DESCRIPTIONS[department]}
      />

      <div className="card p-10 text-center">
        <div className="text-[10px] uppercase tracking-widest text-ink-mute font-mono mb-3">
          Later phase
        </div>
        <h2 className="font-display text-xl">This department isn't live yet</h2>
        <p className="mt-2 text-sm text-ink-mute max-w-md mx-auto">
          We're building Vahan first. {DEPARTMENT_LABELS[department]} follows once Vahan is
          stable, using the same patterns.
        </p>
      </div>
    </div>
  );
}
