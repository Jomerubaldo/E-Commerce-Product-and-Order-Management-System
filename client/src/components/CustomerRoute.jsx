import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

function CustomerRoute() {
  const { token, user } = useAuthStore();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Admin and staff accounts manage the store; they cannot use the customer
  // cart, checkout, or account pages.
  if (["ADMIN", "STAFF"].includes(user?.role)) {
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
}

export default CustomerRoute;
