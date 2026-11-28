import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Outlet,
  useNavigate,
} from "react-router-dom";
import {
  ShoppingBag,
  LayoutDashboard,
  Shirt,
  Package,
  Users,
  ClipboardList,
  BarChart3,
} from "lucide-react";
import api from "./services/api";
import LoginPage from "./pages/LoginPage";
import AdminRoute from "./components/AdminRoute";
import CustomerRoute from "./components/CustomerRoute";
import { useAuthStore } from "./store/authStore";
import Categories from "./pages/admin/Categories";
import Products from "./pages/admin/Products";
import Orders from "./pages/admin/Orders";
import Inventory from "./pages/admin/Inventory";
import Customers from "./pages/admin/Customers";
import ShopPage from "./pages/ShopPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import AccountPage from "./pages/AccountPage";

const CURRENT_YEAR = new Date().getFullYear();

function CustomerLayout() {
  const { token, user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-stone-200">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link to="/" className="text-2xl font-bold tracking-[0.2em]">
            CLOTHIQUE
          </Link>

          <div className="flex items-center gap-6 text-sm">
            <Link to="/">Home</Link>
            <Link to="/shop">Shop</Link>
            <Link to="/cart">Cart</Link>

            {token ? (
              <>
                <Link to="/account">Account</Link>
                {user?.role === "ADMIN" && (
                  <Link to="/admin">Admin</Link>
                )}
                <button type="button" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Login</Link>
                <Link to="/login">Register</Link>
              </>
            )}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 px-6 py-8 text-center text-sm text-stone-500">
        © {CURRENT_YEAR} Clothique. All rights reserved.
      </footer>
    </div>
  );
}

function AdminLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const menu = [
    { label: "Dashboard", path: "/admin", icon: LayoutDashboard },
    { label: "Products", path: "/admin/products", icon: Shirt },
    { label: "Categories", path: "/admin/categories", icon: Package },
    { label: "Inventory", path: "/admin/inventory", icon: ClipboardList },
    { label: "Orders", path: "/admin/orders", icon: ShoppingBag },
    { label: "Customers", path: "/admin/customers", icon: Users },
    { label: "Reports", path: "/admin/reports", icon: BarChart3 },
  ];

  return (
    <div className="flex min-h-screen bg-stone-100">
      <aside className="w-64 bg-neutral-950 p-6 text-white">
        <Link to="/admin" className="text-xl font-bold tracking-widest">
          RedString
        </Link>

        <p className="mb-8 mt-2 text-xs text-stone-400">ADMINISTRATION</p>

        <nav className="space-y-2">
          {menu.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.path}
                to={item.path}
                className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-stone-300 hover:bg-neutral-800 hover:text-white"
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <Link
          to="/"
          className="mt-10 block text-sm text-stone-400 hover:text-white"
        >
          View Store
        </Link>
      </aside>

      <main className="flex-1 p-8">
        <header className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-sm text-stone-500">RedString Management</p>
            <h1 className="text-2xl font-bold">Admin Panel</h1>
          </div>

          <div className="flex items-center gap-3">
            <div>
              <span>{user?.name}</span>
              <span className="rounded-full border-2 py-3 px-2">
                {user?.role}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="cursor-pointer border px-3 rounded bg-black text-white"
            >
              Logout
            </button>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}

function Home() {
  const [apiStatus, setApiStatus] = useState("Checking...");

  useEffect(() => {
    api
      .get("/health")
      .then((response) => {
        setApiStatus(response.data.database);
      })
      .catch(() => {
        setApiStatus("Disconnected");
      });
  }, []);

  return (
    <section>
      <div className="rounded-2xl bg-stone-100 px-8 py-20 text-center">
        <p className="mb-4 text-xs tracking-[0.4em] text-stone-500">
          THE NEW CLOTHING EXPERIENCE
        </p>

        <h1 className="text-4xl font-bold md:text-6xl">
          STYLE THAT DEFINES YOU.
        </h1>

        <p className="mx-auto mt-5 max-w-xl text-stone-600">
          Discover your style with Clothique. Explore clothing collections
          designed for your everyday lifestyle.
        </p>

        <Link
          to="/shop"
          className="mt-8 inline-block bg-neutral-950 px-8 py-4 text-sm text-white hover:bg-neutral-700"
        >
          EXPLORE COLLECTION
        </Link>
      </div>

      <div className="mt-8 rounded-xl border border-stone-200 p-5">
        <h2 className="font-semibold">System Connection</h2>
        <p className="mt-2 text-sm text-stone-600">
          Backend and database status: {apiStatus}
        </p>
      </div>
    </section>
  );
}

function Placeholder({ title }) {
  return (
    <div className="rounded-xl bg-white p-8 shadow-sm">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-3 text-stone-500">
        This module will be implemented in the next development phase.
      </p>
    </div>
  );
}

function AdminDashboard() {
  const statistics = [
    "Total Sales",
    "Total Orders",
    "Total Customers",
    "Low Stock Products",
  ];

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Overview</h2>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {statistics.map((item) => (
          <div key={item} className="rounded-xl bg-white p-6 shadow-sm">
            <p className="text-sm text-stone-500">{item}</p>
            <p className="mt-3 text-3xl font-bold">—</p>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl bg-white p-6 shadow-sm">
        <h3 className="font-semibold">Sales Analytics</h3>
        <p className="mt-3 text-sm text-stone-500">
          Sales chart will be connected to real database records during the
          analytics phase.
        </p>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* customer routes */}
        <Route element={<CustomerLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<ShopPage />} />
          <Route path="/shop/:slug" element={<ProductDetailPage />} />
          <Route element={<CustomerRoute />}>
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
          </Route>
        </Route>

        {/* login / register */}
        <Route path="/login" element={<LoginPage />} />

        {/* admin routes */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="orders" element={<Orders />} />
            <Route path="customers" element={<Customers />} />
            <Route path="reports" element={<Placeholder title="Sales Reports" />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
