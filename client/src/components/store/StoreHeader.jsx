import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { getPublicCategories } from "@/services/catalogService";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";
import ThemeToggle from "@/components/ThemeToggle";

export default function StoreHeader() {
  const navigate = useNavigate();
  const { token, user, logout } = useAuthStore();
  const count = useCartStore((state) => state.count);
  const refreshCart = useCartStore((state) => state.refresh);
  const resetCart = useCartStore((state) => state.reset);

  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getPublicCategories()
      .then((response) => {
        if (!cancelled) setCategories(response.data.data.slice(0, 8));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (token) {
      refreshCart();
    } else {
      resetCart();
    }
  }, [token, refreshCart, resetCart]);

  const handleSearch = (event) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/shop?search=${encodeURIComponent(term)}` : "/shop");
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    resetCart();
    navigate("/", { replace: true });
  };

  const navLinks = (
    <>
      <Link
        to="/"
        onClick={() => setMobileOpen(false)}
        className="text-sm hover:text-foreground/70"
      >
        Home
      </Link>
      <Link
        to="/shop"
        onClick={() => setMobileOpen(false)}
        className="text-sm hover:text-foreground/70"
      >
        Shop
      </Link>
      <Link
        to="/cart"
        onClick={() => setMobileOpen(false)}
        className="text-sm hover:text-foreground/70"
      >
        Cart
      </Link>
      {token && (
        <Link
          to="/account"
          onClick={() => setMobileOpen(false)}
          className="text-sm hover:text-foreground/70"
        >
          My Account
        </Link>
      )}
      {user?.role === "ADMIN" && (
        <Link
          to="/admin"
          onClick={() => setMobileOpen(false)}
          className="text-sm hover:text-foreground/70"
        >
          Admin
        </Link>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="bg-primary text-primary-foreground">
        <p className="mx-auto max-w-7xl px-6 py-1.5 text-center text-xs tracking-wide">
          Free shipping on orders over ₱1,500 · Easy 7-day returns
        </p>
      </div>

      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
        <div className="lg:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu />
                <span className="sr-only">Open menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle className="tracking-[0.2em]">JCM STORE</SheetTitle>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-4 px-4">
                {navLinks}
              </nav>
              <Separator className="my-4" />
              <div className="flex items-center justify-between px-4">
                <span className="text-sm text-muted-foreground">Appearance</span>
                <ThemeToggle />
              </div>
              <Separator className="my-4" />
              <div className="px-4">
                {token ? (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={handleLogout}
                  >
                    <LogOut /> Logout
                  </Button>
                ) : (
                  <Button
                    asChild
                    className="w-full"
                    onClick={() => setMobileOpen(false)}
                  >
                    <Link to="/login">Login / Register</Link>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <Link
          to="/"
          className="shrink-0 text-xl font-bold tracking-[0.2em] sm:text-2xl"
        >
          JCM STORE
        </Link>

        <form
          onSubmit={handleSearch}
          className="relative hidden flex-1 items-center md:flex"
        >
          <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for shirts, pants, hoodies..."
            className="pl-9"
            aria-label="Search products"
          />
        </form>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {token ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon">
                  <User />
                  <span className="sr-only">Account menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-medium">{user?.name}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate("/account")}>
                  <User /> My account
                </DropdownMenuItem>
                {user?.role === "ADMIN" && (
                  <DropdownMenuItem onClick={() => navigate("/admin")}>
                    <LayoutDashboard /> Admin panel
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden sm:flex"
              >
                <Link to="/login">
                  <User /> Login
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="hidden sm:flex"
              >
                <Link to="/login?tab=register">Register</Link>
              </Button>
            </>
          )}

          <Button
            asChild
            variant="ghost"
            size="icon"
            className="relative"
            aria-label="Cart"
          >
            <Link to="/cart">
              <ShoppingBag />
              {count > 0 && (
                <Badge className="absolute -right-1 -top-1 h-5 min-w-5 justify-center rounded-full px-1 text-[10px]">
                  {count > 99 ? "99+" : count}
                </Badge>
              )}
            </Link>
          </Button>
        </div>
      </div>

      <div className="border-t">
        <div className="mx-auto hidden max-w-7xl items-center gap-6 overflow-x-auto px-6 py-2 lg:flex">
          <Link
            to="/shop"
            className="flex items-center gap-1 text-sm font-medium hover:text-foreground/70"
          >
            <Package className="size-4" /> All products
          </Link>
          {categories.map((category) => (
            <Link
              key={category.id}
              to={`/shop?category=${category.slug}`}
              className="whitespace-nowrap text-sm text-muted-foreground hover:text-foreground"
            >
              {category.name}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
