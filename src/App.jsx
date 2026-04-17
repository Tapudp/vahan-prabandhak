import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ActiveRoleProvider } from "./contexts/ActiveRoleContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";

import Login from "./pages/Login";
import SelectRole from "./pages/SelectRole";
import NoProfile from "./pages/NoProfile";
import NotFound from "./pages/NotFound";

import TenantAdminDashboard from "./pages/TenantAdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import MukhyaDashboard from "./pages/MukhyaDashboard";
import VahanDashboard from "./pages/VahanDashboard";
import VahanCreateRequest from "./pages/VahanCreateRequest";
import VendorForm from "./pages/VendorForm";
import DepartmentPlaceholder from "./pages/DepartmentPlaceholder";

export default function App() {
  return (
    <AuthProvider>
      <ActiveRoleProvider>
        <Routes>
          {/* Public / pre-role routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/select-role" element={<SelectRole />} />
          <Route path="/no-profile" element={<NoProfile />} />
          <Route path="/vendor/:token" element={<VendorForm />} />

          {/* Authenticated + role-selected routes share the Layout */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireRole="tenant_admin">
                <Layout>
                  <TenantAdminDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute requireRole="tenant_admin">
                <Layout>
                  <AdminUsers />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/mukhya"
            element={
              <ProtectedRoute requireRole="mukhya_prabandhak">
                <Layout>
                  <MukhyaDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vahan"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="vahan"
              >
                <Layout>
                  <VahanDashboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/vahan/new"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="vahan"
              >
                <Layout>
                  <VahanCreateRequest />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/pravas"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="pravas"
              >
                <Layout>
                  <DepartmentPlaceholder department="pravas" />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/aviation"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="aviation"
              >
                <Layout>
                  <DepartmentPlaceholder department="aviation" />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/hotel"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="hotel"
              >
                <Layout>
                  <DepartmentPlaceholder department="hotel" />
                </Layout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/protocol"
            element={
              <ProtectedRoute
                requireRole="department_prabandhak"
                requireDepartment="protocol"
              >
                <Layout>
                  <DepartmentPlaceholder department="protocol" />
                </Layout>
              </ProtectedRoute>
            }
          />

          {/* Root redirects to role selection (which in turn redirects further) */}
          <Route path="/" element={<Navigate to="/select-role" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ActiveRoleProvider>
    </AuthProvider>
  );
}
