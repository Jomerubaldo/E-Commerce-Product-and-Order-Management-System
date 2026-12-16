import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ImageOff, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import QuantityStepper from "../components/store/QuantityStepper";
import FeedbackAlertDialog from "../components/store/FeedbackAlertDialog";
import {
  deleteCartItem,
  getMyCart,
  updateCartItem,
} from "../services/commerceService";
import { useCartStore } from "../store/cartStore";
import { formatCurrency } from "../utils/format";
import { logActionError } from "../utils/logger";
import { optimizeImage } from "../utils/cloudinary";
import { CartSkeleton } from "../components/skeletons/StoreSkeletons";

export default function CartPage() {
  const navigate = useNavigate();
  const refreshCart = useCartStore((state) => state.refresh);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartError, setCartError] = useState(null);
  const [removedItem, setRemovedItem] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getMyCart()
      .then((response) => {
        if (!cancelled) setItems(response.data.data.items ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load cart failed", err);
          setError("We couldn't load your cart right now. Please try again later.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleQuantity = async (item, quantity) => {
    if (quantity < 1) return;

    setBusyId(item.id);
    setCartError(null);

    try {
      const response = await updateCartItem(item.id, { quantity });
      setItems((current) =>
        current.map((row) => (row.id === item.id ? response.data.data : row)),
      );
      await refreshCart();
    } catch (err) {
      logActionError("Update cart quantity failed", err);
      setCartError({
        title: "Could not update cart",
        description:
          "We couldn't update the quantity right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item) => {
    setBusyId(item.id);
    setCartError(null);

    try {
      await deleteCartItem(item.id);
      setItems((current) => current.filter((row) => row.id !== item.id));
      await refreshCart();
      setRemovedItem(item.variant?.product?.name ?? "The item");
    } catch (err) {
      logActionError("Remove cart item failed", err);
      setCartError({
        title: "Could not remove item",
        description:
          "We couldn't remove this item from your cart. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const subtotal = items.reduce((sum, item) => {
    const price = Number(
      item.variant?.priceOverride ?? item.variant?.product?.price ?? 0,
    );
    return sum + price * item.quantity;
  }, 0);

  return (
    <div>
      <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/shop" className="hover:text-foreground">
          Shop
        </Link>
        <span>/</span>
        <span className="text-foreground">Cart</span>
      </nav>

      <h1 className="text-3xl font-bold tracking-tight">Shopping cart</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Review your picks, update quantities, and check out whenever you're
        ready.
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading && <CartSkeleton />}

      {!loading && !error && items.length === 0 && (
        <Card className="mt-6">
          <CardContent className="flex flex-col items-center py-16 text-center">
            <ShoppingBag className="size-10 text-muted-foreground" />
            <p className="mt-3 text-lg font-medium">Your cart is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Your next favorite piece is just a few clicks away.
            </p>
            <Button asChild className="mt-5">
              <Link to="/shop">
                Start shopping <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {items.map((item) => {
              const product = item.variant?.product;
              const image = product?.images?.[0];
              const price = Number(
                item.variant?.priceOverride ?? product?.price ?? 0,
              );
              const isBusy = busyId === item.id;

              return (
                <Card key={item.id}>
                  <CardContent className="flex gap-4 pt-6">
                    <Link
                      to={product?.slug ? `/shop/${product.slug}` : "/shop"}
                      className="size-24 shrink-0 overflow-hidden rounded-md bg-muted"
                    >
                      {image ? (
                        <img
                          src={optimizeImage(image.imageUrl, { width: 200 })}
                          alt={image.altText || product?.name}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-muted-foreground">
                          <ImageOff className="size-6" />
                        </div>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col gap-1">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Link
                            to={product?.slug ? `/shop/${product.slug}` : "/shop"}
                            className="font-medium hover:underline"
                          >
                            {product?.name}
                          </Link>
                          <p className="text-sm text-muted-foreground">
                            {item.variant?.size} / {item.variant?.color}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            SKU: {item.variant?.sku}
                          </p>
                        </div>
                        <p className="font-semibold">
                          {formatCurrency(price * item.quantity)}
                        </p>
                      </div>

                      <div className="mt-auto flex items-center gap-3 pt-3">
                        <QuantityStepper
                          value={item.quantity}
                          onChange={(value) => handleQuantity(item, value)}
                          max={item.variant?.stock || 99}
                          disabled={isBusy}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="ml-auto text-red-600 hover:text-red-700"
                          disabled={isBusy}
                          onClick={() => handleRemove(item)}
                        >
                          <Trash2 /> Remove
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}

            <Button asChild variant="ghost">
              <Link to="/shop">← Continue shopping</Link>
            </Button>
          </div>

          <Card className="h-fit lg:sticky lg:top-32">
            <CardContent className="space-y-3 pt-6">
              <h2 className="text-lg font-semibold">Order summary</h2>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  Subtotal ({items.length} item{items.length === 1 ? "" : "s"})
                </span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-muted-foreground">
                  Calculated at checkout
                </span>
              </div>
              <Separator />
              <div className="flex justify-between text-base font-semibold">
                <span>Total</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
            </CardContent>
            <CardFooter className="flex-col gap-2">
              <Button
                className="w-full"
                size="lg"
                onClick={() => navigate("/checkout")}
              >
                Proceed to checkout <ArrowRight />
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Secure checkout · Cash on delivery or GCash
              </p>
            </CardFooter>
          </Card>
        </div>
      )}

      <FeedbackAlertDialog
        open={Boolean(removedItem)}
        onOpenChange={(open) => {
          if (!open) setRemovedItem(null);
        }}
        title="Item removed"
        description={`${removedItem ?? "The item"} was removed from your cart.`}
        actionLabel="OK"
      />

      <FeedbackAlertDialog
        open={Boolean(cartError)}
        onOpenChange={(open) => {
          if (!open) setCartError(null);
        }}
        tone="error"
        title={cartError?.title ?? ""}
        description={cartError?.description}
        actionLabel="OK"
      />
    </div>
  );
}
