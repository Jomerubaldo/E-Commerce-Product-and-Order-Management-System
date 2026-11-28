import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  deleteCartItem,
  getMyCart,
  updateCartItem,
} from "../services/commerceService";
import { formatCurrency, getErrorMessage } from "../utils/format";

function CartPage() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getMyCart()
      .then((response) => {
        if (!cancelled) setItems(response.data.data.items ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load cart."));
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
    setMessage("");

    try {
      const response = await updateCartItem(item.id, { quantity });
      setItems((current) =>
        current.map((row) => (row.id === item.id ? response.data.data : row)),
      );
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to update quantity."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item) => {
    setBusyId(item.id);
    setMessage("");

    try {
      await deleteCartItem(item.id);
      setItems((current) => current.filter((row) => row.id !== item.id));
      setMessage(`Removed ${item.variant?.product?.name ?? "item"} from cart.`);
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to remove item."));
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
    <section>
      <h1 className="text-3xl font-bold">Shopping Cart</h1>

      {message && (
        <p className="mt-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">
          {message}
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading && <p className="mt-6 text-stone-500">Loading cart...</p>}

      {!loading && !error && items.length === 0 && (
        <div className="mt-6 rounded-xl border border-stone-200 p-8 text-center">
          <p className="text-stone-500">Your cart is empty.</p>
          <Link
            to="/shop"
            className="mt-4 inline-block rounded-md bg-neutral-950 px-6 py-3 text-sm text-white"
          >
            Browse products
          </Link>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            {items.map((item) => {
              const product = item.variant?.product;
              const image = product?.images?.[0];
              const price = Number(
                item.variant?.priceOverride ?? product?.price ?? 0,
              );
              const isBusy = busyId === item.id;

              return (
                <div
                  key={item.id}
                  className="flex gap-4 rounded-xl border border-stone-200 p-4"
                >
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded bg-stone-100">
                    {image ? (
                      <img
                        src={image.imageUrl}
                        alt={image.altText || product?.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-stone-400">
                        No image
                      </div>
                    )}
                  </div>

                  <div className="flex-1">
                    <h2 className="font-semibold">{product?.name}</h2>
                    <p className="mt-1 text-sm text-stone-500">
                      {item.variant?.size} / {item.variant?.color}
                    </p>
                    <p className="mt-1 text-sm">{formatCurrency(price)}</p>

                    <div className="mt-3 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleQuantity(item, item.quantity - 1)}
                        disabled={isBusy}
                        className="h-8 w-8 rounded border border-stone-300 disabled:opacity-50"
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantity(item, item.quantity + 1)}
                        disabled={isBusy}
                        className="h-8 w-8 rounded border border-stone-300 disabled:opacity-50"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(item)}
                        disabled={isBusy}
                        className="ml-4 text-sm text-red-600 hover:underline disabled:opacity-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <p className="font-semibold">
                    {formatCurrency(price * item.quantity)}
                  </p>
                </div>
              );
            })}
          </div>

          <aside className="h-fit rounded-xl border border-stone-200 p-6">
            <h2 className="text-lg font-semibold">Order summary</h2>
            <div className="mt-4 flex justify-between text-sm">
              <span className="text-stone-500">Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <p className="mt-2 text-xs text-stone-400">
              Shipping fee is set during checkout.
            </p>
            <button
              type="button"
              onClick={() => navigate("/checkout")}
              className="mt-6 w-full rounded-md bg-neutral-950 px-4 py-3 text-sm font-semibold text-white"
            >
              Proceed to checkout
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}

export default CartPage;
