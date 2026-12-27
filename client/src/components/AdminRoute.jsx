import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

const ADMIN_PANEL_ROLES = ["ADMIN", "STAFF"];

// Allow admins and staff into the back office. Fine-grained admin-only pages
// are protected separately by AdminOnlyRoute.
function AdminRoute() {
  const { token, user } = useAuthStore();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!ADMIN_PANEL_ROLES.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
export default AdminRoute;
