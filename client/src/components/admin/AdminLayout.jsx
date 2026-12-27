import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CircleHelp,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "cn";
import { useAuthStore } from "@/store/authStore";
import ThemeToggle from "@/components/ThemeToggle";
import { useCartStore } from "@/store/cartStore";

const menu = [
  { label: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
  { label: "Products", path: "/admin/products", icon: Package },
  { label: "Categories", path: "/admin/categories", icon: Store },
  { label: "Inventory", path: "/admin/inventory", icon: ClipboardList },
  { label: "Orders", path: "/admin/orders", icon: ShoppingBag },
  { label: "Reviews", path: "/admin/reviews", icon: MessageSquare },
  {
    label: "Customers",
    path: "/admin/customers",
    icon: Users,
    adminOnly: true,
  },
  {
    label: "Reports",
    path: "/admin/reports",
    icon: BarChart3,
    adminOnly: true,
  },
  {
    label: "Audit Trail",
    path: "/admin/audit-trail",
    icon: History,
    adminOnly: true,
  },
  {
    label: "Help & FAQs",
    path: "/admin/help",
    icon: CircleHelp,
  },
];

function SidebarNav({ items, onNavigate }) {
  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;

        return (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                isActive
                  ? "bg-white text-neutral-950 font-medium"
                  : "text-neutral-300 hover:bg-neutral-800 hover:text-white",
              )
            }
          >
            <Icon className="size-4" />
            {item.label}
          </NavLink>
        );
      })}
    </nav>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const resetCart = useCartStore((state) => state.reset);
  const [open, setOpen] = useState(false);
  const isAdmin = user?.role === "ADMIN";
  const visibleMenu = menu.filter((item) => !item.adminOnly || isAdmin);

  const handleLogout = () => {
    logout();
    resetCart();
    navigate("/login", { replace: true });
  };

  const initials = (user?.name ?? "A")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="fixed inset-y-0 hidden w-64 flex-col bg-neutral-950 p-5 text-white lg:flex">
        <Link to="/admin" className="text-xl font-bold tracking-widest">
          JCM STORE
        </Link>
        <p className="mb-8 mt-2 text-xs text-neutral-400">
          {isAdmin ? "ADMINISTRATION" : "STAFF OPERATIONS"}
        </p>

        <SidebarNav items={visibleMenu} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background px-4 sm:px-6">
          <div className="lg:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-64 bg-neutral-950 p-5 text-white"
              >
                <SheetHeader>
                  <SheetTitle className="text-left text-white">
                    JCM STORE
                  </SheetTitle>
                </SheetHeader>
                <div className="mt-6">
                  <SidebarNav
                    items={visibleMenu}
                    onNavigate={() => setOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm text-muted-foreground">
              JCM Store Management
            </p>
            <h1 className="truncate text-base font-semibold">
              {isAdmin ? "Admin Panel" : "Staff Panel"}
            </h1>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-2">
                  <Avatar className="size-8">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  {/* <span className="hidden text-sm sm:inline">{user?.name}</span> */}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {user?.email} · {user?.role}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
