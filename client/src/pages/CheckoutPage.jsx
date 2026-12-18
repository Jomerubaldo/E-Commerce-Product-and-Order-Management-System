import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  MapPin,
  PackageCheck,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { getAddresses } from "../services/accountService";
import {
  addPaymentProof,
  createOrder,
  getMyCart,
} from "../services/commerceService";
import { useCartStore } from "../store/cartStore";
import { formatCurrency } from "../utils/format";
import { logActionError } from "../utils/logger";
import { CheckoutSkeleton } from "../components/skeletons/StoreSkeletons";
import FeedbackAlertDialog from "../components/FeedbackAlertDialog";
import { cn } from "cn";

const steps = [
  { id: 1, label: "Address", icon: MapPin },
  { id: 2, label: "Payment", icon: Wallet },
  { id: 3, label: "Review", icon: PackageCheck },
];

const FREE_SHIPPING_THRESHOLD = 1500;
const STANDARD_SHIPPING_FEE = 100;

export default function CheckoutPage() {
  const refreshCart = useCartStore((state) => state.refresh);

  const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);

  const [order, setOrder] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofMessage, setProofMessage] = useState("");
  const [proofUploaded, setProofUploaded] = useState(false);
  const [proofErrorOpen, setProofErrorOpen] = useState(false);
  const [orderErrorOpen, setOrderErrorOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAddresses(), getMyCart()])
      .then(([addressResponse, cartResponse]) => {
        if (cancelled) return;
        const list = addressResponse.data.data;
        setAddresses(list);
        setAddressId(
          String(list.find((item) => item.isDefault)?.id ?? list[0]?.id ?? ""),
        );
        setItems(cartResponse.data.data.items ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load checkout failed", err);
          setError(
            "We couldn't load your checkout details right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const subtotal = items.reduce((sum, item) => {
    const price = Number(
      item.variant?.priceOverride ?? item.variant?.product?.price ?? 0,
    );
    return sum + price * item.quantity;
  }, 0);

  const shippingFee =
    subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;

  const total = subtotal + shippingFee;

  const handlePlaceOrder = async () => {
    setError("");
    setBusy(true);

    try {
      const response = await createOrder({
        addressId: Number(addressId),
        paymentMethod,
      });
      setOrder(response.data.data);
      setItems([]);
      await refreshCart();
    } catch (err) {
      logActionError("Submit order failed", err);
      setOrderErrorOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const handleProofUpload = async (event) => {
    event.preventDefault();
    setProofMessage("");

    if (!proofFile) {
      setProofMessage("Please choose an image first.");
      return;
    }

    setProofBusy(true);
    const formData = new FormData();
    formData.append("image", proofFile);

    try {
      await addPaymentProof(order.payment.id, formData);
      setProofMessage("");
      setProofFile(null);
      setProofUploaded(true);
    } catch (err) {
      logActionError("Upload payment proof failed", err);
      setProofErrorOpen(true);
    } finally {
      setProofBusy(false);
    }
  };

  if (loading) {
    return <CheckoutSkeleton />;
  }

  if (order) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <CheckCircle2 className="size-12 text-emerald-600" />
            <h1 className="mt-4 text-2xl font-bold">Order submitted</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Order number{" "}
              <span className="font-mono font-semibold text-foreground">
                {order.orderNumber}
              </span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Total {formatCurrency(order.totalAmount)} ·{" "}
              {order.payment?.method === "GCASH"
                ? "GCash (awaiting verification)"
                : "Cash on delivery"}
            </p>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">
              Your order is waiting for admin confirmation. The store admin
              will review your order details and confirm it.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link to="/account">View my orders</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/shop">Continue shopping</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {order.payment?.method === "GCASH" && (
          <Card className="mt-6">
            <CardContent className="pt-6">
              <h2 className="font-semibold">Upload GCash payment proof</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Demo gateway — upload a screenshot and the admin will verify it
                manually.
              </p>

              <form onSubmit={handleProofUpload} className="mt-4 space-y-3">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setProofFile(event.target.files?.[0] ?? null)
                  }
                />

                {proofMessage && (
                  <p className="text-sm text-muted-foreground">{proofMessage}</p>
                )}

                <Button type="submit" disabled={proofBusy}>
                  {proofBusy ? "Uploading..." : "Submit proof"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <FeedbackAlertDialog
          open={proofUploaded}
          onOpenChange={setProofUploaded}
          title="Payment proof uploaded"
          description="Your payment proof was submitted and is waiting for admin verification."
          actionLabel="OK"
        />

        <FeedbackAlertDialog
          open={proofErrorOpen}
          onOpenChange={setProofErrorOpen}
          tone="error"
          title="Could not upload payment proof"
          description="We couldn't upload your payment proof right now. Please try again."
          actionLabel="OK"
        />
      </div>
    );
  }

  return (
    <div>
      <nav className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Link to="/cart" className="hover:text-foreground">
          Cart
        </Link>
        <span>/</span>
        <span className="text-foreground">Checkout</span>
      </nav>

      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Tell us where to deliver your order and how you'd like to pay.
      </p>

      <div className="mt-6 flex items-center gap-2">
        {steps.map((item, index) => {
          const Icon = item.icon;
          const isActive = step === item.id;
          const isDone = step > item.id;

          return (
            <div key={item.id} className="flex flex-1 items-center gap-2">
              <div
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
                  isActive && "border-foreground bg-foreground text-background",
                  isDone && "border-emerald-200 bg-emerald-50 text-emerald-700",
                  !isActive && !isDone && "text-muted-foreground",
                )}
              >
                <Icon className="size-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </div>
              {index < steps.length - 1 && (
                <div className="h-px flex-1 bg-border" />
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          {step === 1 && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Delivery address</h2>
                  <Button asChild variant="link" className="h-auto p-0">
                    <Link to="/account">Manage addresses</Link>
                  </Button>
                </div>

                {addresses.length === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No address yet. Add one in{" "}
                    <Link to="/account" className="underline">
                      My Account
                    </Link>{" "}
                    first.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {addresses.map((address) => (
                      <button
                        key={address.id}
                        type="button"
                        onClick={() => setAddressId(String(address.id))}
                        className={cn(
                          "block w-full rounded-lg border p-4 text-left transition-colors",
                          String(address.id) === addressId
                            ? "border-foreground bg-muted/40"
                            : "hover:border-foreground/30",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <p className="font-medium">
                            {address.label || address.recipientName}
                          </p>
                          {address.isDefault && (
                            <Badge variant="secondary">Default</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {address.recipientName} · {address.phone}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {address.addressLine}, {address.barangay},{" "}
                          {address.city}, {address.province}{" "}
                          {address.postalCode}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
              <CardFooter className="justify-end">
                <Button
                  disabled={!addressId}
                  onClick={() => setStep(2)}
                >
                  Continue to payment <ArrowRight />
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardContent className="pt-6">
                <h2 className="text-lg font-semibold">Payment method</h2>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      value: "COD",
                      title: "Cash on delivery",
                      text: "Pay when your order arrives.",
                    },
                    {
                      value: "GCASH",
                      title: "GCash (demo)",
                      text: "Upload proof, admin verifies manually.",
                    },
                  ].map((method) => (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => setPaymentMethod(method.value)}
                      className={cn(
                        "rounded-lg border p-4 text-left transition-colors",
                        paymentMethod === method.value
                          ? "border-foreground bg-muted/40"
                          : "hover:border-foreground/30",
                      )}
                    >
                      <p className="font-medium">{method.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {method.text}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="mt-5 rounded-lg border bg-muted/40 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Shipping fee</span>
                    <span className="font-semibold">
                      {formatCurrency(shippingFee)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {subtotal >= FREE_SHIPPING_THRESHOLD
                      ? "Free shipping applied on orders over ₱1,500."
                      : `Flat ${formatCurrency(STANDARD_SHIPPING_FEE)} shipping. Free over ₱1,500.`}
                  </p>
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft /> Back
                </Button>
                <Button onClick={() => setStep(3)}>
                  Review order <ArrowRight />
                </Button>
              </CardFooter>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardContent className="pt-6">
                <h2 className="text-lg font-semibold">Review your order</h2>

                <div className="mt-4 space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-sm"
                    >
                      <span>
                        {item.variant?.product?.name} ({item.variant?.size}/
                        {item.variant?.color}) × {item.quantity}
                      </span>
                      <span>
                        {formatCurrency(
                          Number(
                            item.variant?.priceOverride ??
                              item.variant?.product?.price ??
                              0,
                          ) * item.quantity,
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator className="my-4" />

                <div className="text-sm text-muted-foreground">
                  <p>
                    Delivering to:{" "}
                    <span className="text-foreground">
                      {
                        addresses.find(
                          (item) => String(item.id) === addressId,
                        )?.recipientName
                      }
                    </span>
                  </p>
                  <p className="mt-1">
                    Payment:{" "}
                    <span className="text-foreground">
                      {paymentMethod === "COD"
                        ? "Cash on delivery"
                        : "GCash (demo)"}
                    </span>
                  </p>
                </div>
              </CardContent>
              <CardFooter className="justify-between">
                <Button variant="outline" onClick={() => setStep(2)}>
                  <ArrowLeft /> Back
                </Button>
                <Button
                  disabled={busy || items.length === 0 || !addressId}
                  onClick={handlePlaceOrder}
                >
                  {busy ? "Submitting order..." : "Submit order"}
                </Button>
              </CardFooter>
            </Card>
          )}
        </div>

        <Card className="h-fit lg:sticky lg:top-32">
          <CardContent className="space-y-3 pt-6">
            <h2 className="text-lg font-semibold">Order summary</h2>
            <div className="space-y-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between text-sm text-muted-foreground"
                >
                  <span className="line-clamp-1">
                    {item.variant?.product?.name} × {item.quantity}
                  </span>
                  <span>
                    {formatCurrency(
                      Number(
                        item.variant?.priceOverride ??
                          item.variant?.product?.price ??
                          0,
                      ) * item.quantity,
                    )}
                  </span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Shipping</span>
              <span>{formatCurrency(shippingFee)}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      <FeedbackAlertDialog
        open={orderErrorOpen}
        onOpenChange={setOrderErrorOpen}
        tone="error"
        title="Could not submit order"
        description="We couldn't submit your order right now. Please try again."
        actionLabel="OK"
      />
    </div>
  );
}
