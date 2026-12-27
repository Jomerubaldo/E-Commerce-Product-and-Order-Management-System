import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

// Staff share the admin panel for daily operations, but some pages remain
// admin-only. The server enforces the same boundary on every endpoint.
function AdminOnlyRoute() {
  const { user } = useAuthStore();

  if (user?.role !== "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
}

export default AdminOnlyRoute;
