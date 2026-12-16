import { Link } from "react-router-dom";
import { Compass, Home, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/authStore";

export default function NotFoundPage() {
  const token = useAuthStore((state) => state.token);

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center sm:py-24">
      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
        <Compass className="size-8 text-muted-foreground" />
      </div>

      <p className="mt-6 text-6xl font-bold tracking-tight sm:text-7xl">404</p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The page you are looking for may have been moved, removed, or never
        existed. Let&apos;s get you back to shopping.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/shop">
            <ShoppingBag /> Continue shopping
          </Link>
        </Button>
        {!token && (
          <Button asChild variant="outline">
            <Link to="/">
              <Home /> Back home
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
