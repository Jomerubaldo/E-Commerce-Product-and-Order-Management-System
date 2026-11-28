import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getAddresses } from "../services/accountService";
import {
  addPaymentProof,
  createOrder,
  getMyCart,
} from "../services/commerceService";
import { formatCurrency, getErrorMessage } from "../utils/format";

function CheckoutPage() {
  const [addresses, setAddresses] = useState([]);
  const [addressId, setAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [shippingFee, setShippingFee] = useState(0);
  const [items, setItems] = useState([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [order, setOrder] = useState(null);
  const [proofFile, setProofFile] = useState(null);
  const [proofBusy, setProofBusy] = useState(false);
  const [proofMessage, setProofMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([getAddresses(), getMyCart()])
      .then(([addressResponse, cartResponse]) => {
        if (!cancelled) {
          const list = addressResponse.data.data;
          setAddresses(list);
          setAddressId(String(list.find((item) => item.isDefault)?.id ?? list[0]?.id ?? ""));
          setItems(cartResponse.data.data.items ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load checkout data."));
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!addressId) {
      setError("Please add and select a delivery address first.");
      return;
    }

    setBusy(true);

    try {
      const response = await createOrder({
        addressId: Number(addressId),
        paymentMethod,
        shippingFee: Number(shippingFee) || 0,
      });
      setOrder(response.data.data);
      setItems([]);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to place order."));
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
      setProofMessage(
        "Proof uploaded. Waiting for admin verification.",
      );
      setProofFile(null);
    } catch (err) {
      setProofMessage(getErrorMessage(err, "Failed to upload proof."));
    } finally {
      setProofBusy(false);
    }
  };

  if (loading) return <p className="text-stone-500">Loading checkout...</p>;

  if (order) {
    return (
      <section className="mx-auto max-w-2xl">
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
          <h1 className="text-2xl font-bold">Order placed</h1>
          <p className="mt-2 text-stone-500">
            Order number:{" "}
            <span className="font-mono font-semibold">{order.orderNumber}</span>
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Total: {formatCurrency(order.totalAmount)} —{" "}
            {order.payment?.method === "GCASH"
              ? "GCash (awaiting verification)"
              : "Cash on delivery"}
          </p>

          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/account"
              className="rounded-md bg-neutral-950 px-5 py-3 text-sm text-white"
            >
              View my orders
            </Link>
            <Link
              to="/shop"
              className="rounded-md border border-stone-300 px-5 py-3 text-sm"
            >
              Continue shopping
            </Link>
          </div>
        </div>

        {order.payment?.method === "GCASH" && (
          <form
            onSubmit={handleProofUpload}
            className="mt-6 rounded-xl border border-stone-200 bg-white p-6"
          >
            <h2 className="font-semibold">Upload GCash payment proof</h2>
            <p className="mt-1 text-sm text-stone-500">
              Demo gateway — upload a screenshot and the admin will verify it
              manually.
            </p>

            <input
              type="file"
              accept="image/*"
              onChange={(event) => setProofFile(event.target.files?.[0] ?? null)}
              className="mt-4 block text-sm"
            />

            {proofMessage && (
              <p className="mt-3 text-sm text-stone-600">{proofMessage}</p>
            )}

            <button
              type="submit"
              disabled={proofBusy}
              className="mt-4 rounded-md bg-neutral-950 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {proofBusy ? "Uploading..." : "Submit proof"}
            </button>
          </form>
        )}
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold">Checkout</h1>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Delivery address</h2>
            <Link to="/account" className="text-sm text-stone-500 underline">
              Manage addresses
            </Link>
          </div>

          {addresses.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">
              No address yet. Go to{" "}
              <Link to="/account" className="underline">
                My Account
              </Link>{" "}
              to add one.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {addresses.map((address) => (
                <label
                  key={address.id}
                  className={`block cursor-pointer rounded-lg border p-4 ${
                    String(address.id) === addressId
                      ? "border-neutral-950 bg-stone-50"
                      : "border-stone-200"
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    value={address.id}
                    checked={String(address.id) === addressId}
                    onChange={() => setAddressId(String(address.id))}
                    className="mr-2"
                  />
                  <span className="font-medium">
                    {address.label || address.recipientName}
                  </span>
                  {address.isDefault && (
                    <span className="ml-2 rounded bg-stone-200 px-2 py-0.5 text-xs">
                      Default
                    </span>
                  )}
                  <p className="mt-1 text-sm text-stone-500">
                    {address.addressLine}, {address.barangay}, {address.city},{" "}
                    {address.province} {address.postalCode}
                  </p>
                  <p className="text-sm text-stone-500">{address.phone}</p>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Payment method</h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {["COD", "GCASH"].map((method) => (
              <label
                key={method}
                className={`cursor-pointer rounded-lg border p-4 ${
                  paymentMethod === method
                    ? "border-neutral-950 bg-stone-50"
                    : "border-stone-200"
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value={method}
                  checked={paymentMethod === method}
                  onChange={() => setPaymentMethod(method)}
                  className="mr-2"
                />
                <span className="font-medium">
                  {method === "COD" ? "Cash on delivery" : "GCash (demo)"}
                </span>
                <p className="mt-1 text-xs text-stone-500">
                  {method === "COD"
                    ? "Marked as paid when delivered."
                    : "Upload proof, admin verifies manually."}
                </p>
              </label>
            ))}
          </div>

          <div className="mt-4">
            <label className="mb-1 block text-sm font-medium" htmlFor="fee">
              Shipping fee
            </label>
            <input
              id="fee"
              type="number"
              min={0}
              step="0.01"
              value={shippingFee}
              onChange={(event) => setShippingFee(event.target.value)}
              className="w-40 rounded-md border border-stone-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Summary</h2>
          <div className="mt-3 space-y-2 text-sm">
            {items.map((item) => (
              <div key={item.id} className="flex justify-between">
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
          <div className="mt-4 space-y-1 border-t border-stone-200 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-500">Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Shipping</span>
              <span>{formatCurrency(shippingFee)}</span>
            </div>
            <div className="flex justify-between text-base font-bold">
              <span>Total</span>
              <span>{formatCurrency(subtotal + (Number(shippingFee) || 0))}</span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={busy || items.length === 0 || !addressId}
          className="w-full rounded-md bg-neutral-950 px-6 py-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Placing order..." : "Place order"}
        </button>
      </form>
    </section>
  );
}

export default CheckoutPage;
