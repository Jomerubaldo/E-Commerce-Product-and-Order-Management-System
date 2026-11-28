import { useEffect, useState } from "react";
import {
  getOrders,
  updateOrderStatus,
  verifyPayment,
} from "../../services/commerceService";
import { formatCurrency, formatDate, getErrorMessage } from "../../utils/format";

const nextStatuses = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState("");

  const loadOrders = async () => {
    const response = await getOrders();
    setOrders(response.data.data);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    getOrders()
      .then((response) => {
        if (!cancelled) setOrders(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load orders."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleStatus = async (order, status) => {
    setBusyId(order.id);
    setMessage("");

    try {
      await updateOrderStatus(order.id, status);
      await loadOrders();
      setMessage(`Order ${order.orderNumber} is now ${status}.`);
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to update order status."));
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (payment, status) => {
    setBusyId(payment.id);
    setMessage("");

    try {
      await verifyPayment(payment.id, status);
      await loadOrders();
      setMessage(`Payment marked as ${status}.`);
    } catch (err) {
      setMessage(getErrorMessage(err, "Failed to verify payment."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h2 className="mb-6 text-xl font-semibold">Orders</h2>

      {message && (
        <p className="mb-4 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">
          {message}
        </p>
      )}

      {loading && <p className="text-stone-500">Loading orders...</p>}
      {!loading && error && <p className="text-red-600">{error}</p>}

      {!loading && !error && orders.length === 0 && (
        <p className="text-stone-500">No orders yet.</p>
      )}

      {!loading && !error && orders.length > 0 && (
        <div className="space-y-5">
          {orders.map((order) => {
            const payment = order.payment;
            const canVerify =
              payment?.method === "GCASH" &&
              ["PENDING", "AWAITING_VERIFICATION", "VERIFIED", "REJECTED"].includes(
                payment.status,
              );

            return (
              <div
                key={order.id}
                className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono font-semibold">{order.orderNumber}</p>
                    <p className="text-xs text-stone-500">
                      {formatDate(order.createdAt)} — {order.user?.name} (
                      {order.user?.email})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
                      Order: {order.status}
                    </span>
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
                      Payment: {payment?.status}
                    </span>
                    <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
                      {payment?.method}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-semibold">Delivery details</h3>
                    <p className="mt-1 text-sm text-stone-600">
                      {order.recipientName} — {order.recipientPhone}
                    </p>
                    <p className="text-sm text-stone-600">
                      {order.addressLine}, {order.barangay}, {order.city},{" "}
                      {order.province} {order.postalCode}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">Items</h3>
                    {order.items?.map((item) => (
                      <div
                        key={item.id}
                        className="mt-1 flex justify-between text-sm text-stone-600"
                      >
                        <span>
                          {item.productName} ({item.size}/{item.color}) ×{" "}
                          {item.quantity}
                        </span>
                        <span>{formatCurrency(item.lineTotal)}</span>
                      </div>
                    ))}
                    <div className="mt-2 flex justify-between text-sm font-semibold">
                      <span>Total</span>
                      <span>
                        {formatCurrency(order.totalAmount)} (shipping:{" "}
                        {formatCurrency(order.shippingFee)})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-4">
                  <span className="text-sm font-medium">Update status:</span>
                  {(nextStatuses[order.status] ?? []).length === 0 ? (
                    <span className="text-sm text-stone-400">
                      No further transitions.
                    </span>
                  ) : (
                    nextStatuses[order.status].map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => handleStatus(order, status)}
                        disabled={busyId === order.id}
                        className={`rounded border px-3 py-1 text-xs font-medium disabled:opacity-50 ${
                          status === "CANCELLED"
                            ? "border-red-300 text-red-600 hover:bg-red-50"
                            : "border-stone-300 hover:bg-stone-100"
                        }`}
                      >
                        {status.charAt(0) + status.slice(1).toLowerCase()}
                      </button>
                    ))
                  )}
                </div>

                {canVerify && (
                  <div className="mt-4 border-t border-stone-200 pt-4">
                    <h3 className="text-sm font-semibold">
                      GCash payment verification (demo)
                    </h3>

                    {payment.referenceNumber && (
                      <p className="mt-1 text-sm text-stone-500">
                        Reference: {payment.referenceNumber}
                      </p>
                    )}

                    {payment.proofs?.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-3">
                        {payment.proofs.map((proof) => (
                          <a
                            key={proof.id}
                            href={proof.imageUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={proof.imageUrl}
                              alt="Payment proof"
                              className="h-24 w-24 rounded border border-stone-200 object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-stone-400">
                        No proof uploaded yet.
                      </p>
                    )}

                    <div className="mt-3 flex gap-2">
                      {["VERIFIED", "REJECTED", "PAID"].map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => handleVerify(payment, status)}
                          disabled={busyId === payment.id}
                          className="rounded border border-stone-300 px-3 py-1 text-xs font-medium hover:bg-stone-100 disabled:opacity-50"
                        >
                          Mark {status.toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Orders;
