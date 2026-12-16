import { Link, useNavigate } from "react-router-dom";
import { Camera, Globe, Mail, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";

const CURRENT_YEAR = new Date().getFullYear();

export default function StoreFooter() {
  const navigate = useNavigate();
  const { token, logout } = useAuthStore();
  const resetCart = useCartStore((state) => state.reset);

  const handleLogout = () => {
    logout();
    resetCart();
    navigate("/", { replace: true });
  };

  const columns = [
    {
      title: "Shop",
      links: [
        { label: "All products", to: "/shop" },
        { label: "New arrivals", to: "/shop" },
        { label: "Cart", to: "/cart" },
      ],
    },
    {
      title: "Account",
      links: token
        ? [
            { label: "My account", to: "/account" },
            { label: "Orders", to: "/account" },
            { label: "Logout", action: handleLogout },
          ]
        : [
            { label: "Login", to: "/login" },
            { label: "Register", to: "/login?tab=register" },
          ],
    },
    {
      title: "Support",
      links: [
        { label: "Shipping & delivery", to: "/shop" },
        { label: "Returns", to: "/shop" },
        { label: "Contact us", to: "/shop" },
      ],
    },
  ];

  return (
    <footer className="mt-16 border-t bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Link to="/" className="text-2xl font-bold tracking-[0.2em]">
            JCM STORE
          </Link>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Everyday clothing designed to move with you. Quality pieces, honest
            prices, delivered to your door.
          </p>

          <form
            className="mt-6 flex max-w-sm gap-2"
            onSubmit={(event) => event.preventDefault()}
          >
            <Input type="email" placeholder="Email for updates" />
            <Button type="submit">Subscribe</Button>
          </form>

          <div className="mt-6 flex gap-2">
            {[Camera, Globe, MessageCircle, Mail].map((Icon, index) => (
              <Button key={index} variant="outline" size="icon-sm" type="button">
                <Icon />
              </Button>
            ))}
          </div>
        </div>

        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-sm font-semibold">{column.title}</h3>
            <ul className="mt-4 space-y-2">
              {column.links.map((link) => (
                <li key={link.label}>
                  {link.action ? (
                    <button
                      type="button"
                      onClick={link.action}
                      className="cursor-pointer text-sm text-muted-foreground hover:text-foreground"
                    >
                      {link.label}
                    </button>
                  ) : (
                    <Link
                      to={link.to}
                      className="text-sm text-muted-foreground hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Separator />

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-6 text-sm text-muted-foreground sm:flex-row">
        <p>© {CURRENT_YEAR} JCM Store. All rights reserved.</p>
        <p>Cash on delivery · GCash · Secure checkout</p>
      </div>
    </footer>
  );
}
