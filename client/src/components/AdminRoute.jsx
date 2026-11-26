import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';

// check lang dito kung may token ba or admin ba yung role
function AdminRoute() {
  const { token, user } = useAuthStore();
  const location = useLocation();

   //kung walang token punta sa login 
  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // kung hindi admin ang role punta sa home   
  if (user?.role !== 'ADMIN') {
    return <Navigate to="/" replace />;
  }
  // kapag true lahat ng condition pasok na sa Outlet
  return <Outlet />;
}
export default AdminRoute;
