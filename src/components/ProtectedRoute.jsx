import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useActiveRole } from '../contexts/ActiveRoleContext';
import LoadingScreen from './LoadingScreen';

/**
 * Gates a route based on:
 *   - Authenticated session
 *   - Active role selected
 *   - (Optional) the active role matches a required shape
 *
 * @param {object} props
 * @param {React.ReactNode} props.children
 * @param {string} [props.requireRole] - e.g. 'tenant_admin', 'mukhya_prabandhak', 'department_prabandhak'
 * @param {string} [props.requireDepartment] - e.g. 'vahan' (only used with department_prabandhak)
 */
export default function ProtectedRoute({ children, requireRole, requireDepartment }) {
  const { user, loading, profile } = useAuth();
  const { activeRole } = useActiveRole();
  const location = useLocation();

  if (loading) return <LoadingScreen label="Checking session" />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!profile) {
    // Authenticated but no profile — provisioning issue.
    return <Navigate to="/no-profile" replace />;
  }

  if (!activeRole) {
    return <Navigate to="/select-role" replace />;
  }

  if (requireRole && activeRole.role !== requireRole) {
    return <Navigate to="/select-role" replace />;
  }

  if (requireDepartment && activeRole.department !== requireDepartment) {
    return <Navigate to="/select-role" replace />;
  }

  return children;
}
