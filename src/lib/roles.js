// Shape of a role row:
//   {
//     id: uuid,
//     user_id: uuid,
//     tenant_id: uuid,
//     role: 'tenant_admin' | 'mukhya_prabandhak' | 'department_prabandhak',
//     department: 'pravas' | 'vahan' | 'aviation' | 'hotel' | 'protocol' | null
//   }
//
// An "active role" is the specific hat a user has selected to wear in the
// current session. It's local UI state — the database still verifies that
// the user actually holds that role before permitting any action.

export const ROLE_LABELS = {
  tenant_admin: 'Tenant Admin',
  mukhya_prabandhak: 'Mukhya Prabandhak',
  department_prabandhak: 'Prabandhak',
};

export const DEPARTMENT_LABELS = {
  pravas: 'Pravas',
  vahan: 'Vahan',
  aviation: 'Aviation',
  hotel: 'Hotel',
  protocol: 'Protocol',
};

export const DEPARTMENT_DESCRIPTIONS = {
  pravas: 'Travel coordination',
  vahan: 'Vehicles & drivers',
  aviation: 'Planes & helicopters',
  hotel: 'Accommodation',
  protocol: 'VIP reception',
};

export function roleKey(role) {
  if (!role) return null;
  return role.department ? `${role.role}:${role.department}` : role.role;
}

export function roleTitle(role) {
  if (!role) return '';
  if (role.role === 'department_prabandhak') {
    return `${DEPARTMENT_LABELS[role.department]} Prabandhak`;
  }
  return ROLE_LABELS[role.role];
}

export function roleSubtitle(role) {
  if (!role) return '';
  if (role.role === 'tenant_admin') return 'Workspace configuration & users';
  if (role.role === 'mukhya_prabandhak') return 'Cross-department oversight';
  if (role.role === 'department_prabandhak') return DEPARTMENT_DESCRIPTIONS[role.department];
  return '';
}

export function pathForRole(role) {
  if (!role) return '/';
  if (role.role === 'tenant_admin') return '/admin';
  if (role.role === 'mukhya_prabandhak') return '/mukhya';
  if (role.role === 'department_prabandhak') return `/${role.department}`;
  return '/';
}
