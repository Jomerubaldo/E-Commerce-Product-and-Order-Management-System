import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Outlet, Navigate, useLocation } from "react-router-dom";
import AdminRoute from "./components/AdminRoute";
import AdminOnlyRoute from "./components/AdminOnlyRoute";
import CustomerRoute from "./components/CustomerRoute";
import { useAuthStore } from "./store/authStore";
import AdminLayout from "./components/admin/AdminLayout";
import StoreHeader from "./components/store/StoreHeader";
import StoreFooter from "./components/store/StoreFooter";

// Pages are loaded on demand so the initial storefront bundle stays small.
const LoginPage = lazy(() => import("./pages/LoginPage"));
const Categories = lazy(() => import("./pages/admin/Categories"));
const Products = lazy(() => import("./pages/admin/Products"));
const Orders = lazy(() => import("./pages/admin/Orders"));
const Reviews = lazy(() => import("./pages/admin/Reviews"));
const Inventory = lazy(() => import("./pages/admin/Inventory"));
const Customers = lazy(() => import("./pages/admin/Customers"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const Reports = lazy(() => import("./pages/admin/Reports"));
const AuditTrail = lazy(() => import("./pages/admin/AuditTrail"));
const HelpFaqs = lazy(() => import("./pages/admin/HelpFaqs"));
const HomePage = lazy(() => import("./pages/HomePage"));
const ShopPage = lazy(() => import("./pages/ShopPage"));
const ProductDetailPage = lazy(() => import("./pages/ProductDetailPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
        <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-foreground" />
        Loading…
      </div>
    </div>
  );
}

function CustomerLayout() {
  const { token, user } = useAuthStore();
  const location = useLocation();

  // Admins and staff only use the admin panel. The storefront is customer-only,
  // so either role landing on any store route is sent to the dashboard.
  if (token && ["ADMIN", "STAFF"].includes(user?.role)) {
    return <Navigate to="/admin" replace />;
  }

  // The home landing page is for guests; signed-in customers go to the shop.
  if (token && location.pathname === "/") {
    return <Navigate to="/shop" replace />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StoreHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-10">
        <Outlet />
      </main>
      <StoreFooter />
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* customer routes */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/shop/:slug" element={<ProductDetailPage />} />
            <Route element={<CustomerRoute />}>
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/account" element={<AccountPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* login / register */}
          <Route path="/login" element={<LoginPage />} />

          {/* admin routes */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="products" element={<Products />} />
              <Route path="categories" element={<Categories />} />
              <Route path="inventory" element={<Inventory />} />
              <Route path="orders" element={<Orders />} />
              <Route path="reviews" element={<Reviews />} />
              <Route path="help" element={<HelpFaqs />} />
              <Route element={<AdminOnlyRoute />}>
                <Route path="customers" element={<Customers />} />
                <Route path="reports" element={<Reports />} />
                <Route path="audit-trail" element={<AuditTrail />} />
              </Route>
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
