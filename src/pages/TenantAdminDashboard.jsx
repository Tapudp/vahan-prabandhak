import PageHeader from '../components/PageHeader';
import { useAuth } from '../contexts/AuthContext';

export default function TenantAdminDashboard() {
  const { tenant, roles } = useAuth();

  return (
    <div>
      <PageHeader
        eyebrow={tenant?.name}
        title="Workspace admin"
        description="Configure the workspace, provision users, and manage tenant-level settings."
      />

      <div className="grid sm:grid-cols-2 gap-4">
        <PendingTile title="Users & roles" subtitle="Invite users, assign department roles" />
        <PendingTile title="Branding" subtitle="Logo, colors, display name" />
        <PendingTile title="Audit log" subtitle="Read-only activity history" />
        <PendingTile title="Danger zone" subtitle="Deactivate, export, archive" />
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg mb-3">Your role summary</h2>
        <div className="card p-4 text-sm text-ink-mute">
          You currently hold <strong className="text-ink">{roles.length}</strong> role
          {roles.length === 1 ? '' : 's'} in this workspace.
        </div>
      </section>
    </div>
  );
}

function PendingTile({ title, subtitle }) {
  return (
    <div className="card p-5 relative overflow-hidden">
      <div className="absolute top-3 right-3 text-[10px] uppercase tracking-widest text-ink-mute/70 font-mono">
        Phase 1+
      </div>
      <div className="font-display text-lg">{title}</div>
      <div className="text-sm text-ink-mute mt-1">{subtitle}</div>
    </div>
  );
}
