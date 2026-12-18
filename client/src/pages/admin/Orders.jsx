import { useEffect, useState } from "react";
import { Eye, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/PageHeader";
import PaginationBar from "@/components/PaginationBar";
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import { optimizeImage } from "@/utils/cloudinary";
import StatusBadge from "@/components/admin/StatusBadge";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import {
  getOrders,
  updateOrderStatus,
  verifyPayment,
} from "../../services/commerceService";
import { formatCurrency, formatDate } from "../../utils/format";
import { logActionError } from "../../utils/logger";

const nextStatuses = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const paymentActions = {
  PENDING: [],
  AWAITING_VERIFICATION: ["VERIFIED", "REJECTED"],
  VERIFIED: ["PAID"],
  REJECTED: [],
  PAID: [],
  REFUNDED: [],
};

const statusFilters = [
  "ALL",
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const PAGE_SIZE = 20;

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [orderToCancel, setOrderToCancel] = useState(null);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search);
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const requestKey = `${page}|${statusFilter}|${debouncedSearch}`;
  const loading = loadedKey !== requestKey;

  const selectedOrder = orders.find((order) => order.id === selectedOrderId);

  const loadOrders = async () => {
    const response = await getOrders({
      page,
      limit: PAGE_SIZE,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      search: debouncedSearch || undefined,
    });
    const nextOrders = response.data.data;

    setOrders(nextOrders);
    setPagination(response.data.pagination ?? null);
    setError("");

    if (
      selectedOrderId !== null &&
      !nextOrders.some((order) => order.id === selectedOrderId)
    ) {
      setSelectedOrderId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;

    getOrders({
      page,
      limit: PAGE_SIZE,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      search: debouncedSearch || undefined,
    })
      .then((response) => {
        if (!cancelled) {
          setOrders(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load orders failed", err);
          setError(
            "We couldn't load orders right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, debouncedSearch, requestKey]);

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const reloadOrders = async () => {
    try {
      await loadOrders();
    } catch (err) {
      logActionError("Reload orders failed", err);
      setError("We couldn't refresh orders right now. Please try again later.");
    }
  };

  const applyStatus = async (order, status) => {
    setBusyId(order.id);

    try {
      await updateOrderStatus(order.id, status);
      await reloadOrders();
      setFeedback({
        title: "Order status updated",
        description: `Order ${order.orderNumber} is now ${status}.`,
      });
    } catch (err) {
      logActionError("Update order status failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update order status",
        description:
          "We couldn't update this order's status right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleStatus = (order, status) => {
    if (status === "CANCELLED") {
      setOrderToCancel(order);
      return;
    }

    applyStatus(order, status);
  };

  const handleConfirmCancelOrder = async () => {
    const order = orderToCancel;
    setOrderToCancel(null);
    if (!order) return;

    setBusyId(order.id);

    try {
      await updateOrderStatus(order.id, "CANCELLED");
      await reloadOrders();
      queueFeedback({
        title: "Order cancelled",
        description: `Order ${order.orderNumber} was cancelled and the items were returned to stock.`,
      });
    } catch (err) {
      logActionError("Cancel order failed", err);
      queueFeedback({
        tone: "error",
        title: "Could not cancel order",
        description:
          "We couldn't cancel this order right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleVerify = async (payment, status) => {
    setBusyId(payment.id);

    try {
      await verifyPayment(payment.id, status);
      await reloadOrders();
      setFeedback({
        title: "Payment updated",
        description: `Payment was marked as ${status.toLowerCase()}.`,
      });
    } catch (err) {
      logActionError("Verify payment failed", err);
      setFeedback({
        tone: "error",
        title: "Could not verify payment",
        description:
          "We couldn't verify this payment right now. Please try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Track orders, update fulfillment, and verify GCash payments."
      />

      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search order # or customer"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(value) => {
            setStatusFilter(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusFilters.map((status) => (
              <SelectItem key={status} value={status}>
                {status === "ALL"
                  ? "All statuses"
                  : status.charAt(0) + status.slice(1).toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <p className="text-sm text-muted-foreground sm:ml-auto">
          {pagination?.total ?? orders.length} order
          {(pagination?.total ?? orders.length) === 1 ? "" : "s"}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && <TableRowsSkeleton columns={6} rows={6} />}
              {!loading && orders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    No orders match your filters.
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <p className="font-mono text-xs font-medium">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{order.user?.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.user?.email}
                      </p>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <StatusBadge status={order.payment?.status} />
                        <span className="text-xs text-muted-foreground">
                          {order.payment?.method}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(order.totalAmount)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedOrderId(order.id)}
                        >
                          <Eye /> View
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PaginationBar
        pagination={pagination}
        onPageChange={setPage}
        loading={loading}
        itemLabel="orders"
        className="mt-4"
      />

      <Dialog
        open={selectedOrderId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedOrderId(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="font-mono">{selectedOrder.orderNumber}</span>
                  <StatusBadge status={selectedOrder.status} />
                  <StatusBadge status={selectedOrder.payment?.status} />
                </DialogTitle>
                <DialogDescription>
                  Placed {formatDate(selectedOrder.createdAt)} by{" "}
                  {selectedOrder.user?.name}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-sm font-semibold">Delivery details</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selectedOrder.recipientName} —{" "}
                    {selectedOrder.recipientPhone}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {selectedOrder.addressLine}, {selectedOrder.barangay},{" "}
                    {selectedOrder.city}, {selectedOrder.province}{" "}
                    {selectedOrder.postalCode}
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold">Payment</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selectedOrder.payment?.method} ·{" "}
                    {selectedOrder.payment?.referenceNumber || "No reference"}
                  </p>
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold">Items</h3>
                <div className="mt-2 space-y-2">
                  {selectedOrder.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between text-sm text-muted-foreground"
                    >
                      <span>
                        {item.productName} ({item.size}/{item.color}) ×{" "}
                        {item.quantity}
                      </span>
                      <span>{formatCurrency(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between text-sm">
                  <span className="text-muted-foreground">Shipping</span>
                  <span>{formatCurrency(selectedOrder.shippingFee)}</span>
                </div>
                <div className="mt-1 flex justify-between font-semibold">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold">Update status</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(nextStatuses[selectedOrder.status] ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No further transitions.
                    </p>
                  ) : (
                    nextStatuses[selectedOrder.status].map((status) => (
                      <Button
                        key={status}
                        type="button"
                        size="sm"
                        variant={
                          status === "CANCELLED" ? "destructive" : "default"
                        }
                        disabled={busyId === selectedOrder.id}
                        onClick={() => handleStatus(selectedOrder, status)}
                      >
                        Mark {status.charAt(0) + status.slice(1).toLowerCase()}
                      </Button>
                    ))
                  )}
                </div>
              </div>

              <Separator />

              <div>
                <h3 className="text-sm font-semibold">Status history</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Written automatically by database triggers.
                </p>
                <div className="mt-2 space-y-2">
                  {(selectedOrder.statusLogs ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No status history yet.
                    </p>
                  ) : (
                    selectedOrder.statusLogs.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span className="flex items-center gap-1.5">
                          {entry.fromStatus ? (
                            <StatusBadge status={entry.fromStatus} />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              new
                            </span>
                          )}
                          <span className="text-muted-foreground">→</span>
                          <StatusBadge status={entry.toStatus} />
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {entry.actor?.name ?? "system"} ·{" "}
                          {formatDate(entry.changedAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {selectedOrder.payment?.method === "GCASH" &&
                [
                  "PENDING",
                  "AWAITING_VERIFICATION",
                  "VERIFIED",
                  "REJECTED",
                ].includes(selectedOrder.payment?.status) && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold">
                        GCash payment verification (demo)
                      </h3>

                      {selectedOrder.payment.proofs?.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-3">
                          {selectedOrder.payment.proofs.map((proof) => (
                            <a
                              key={proof.id}
                              href={proof.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={optimizeImage(proof.imageUrl, {
                                  width: 400,
                                })}
                                alt="Payment proof"
                                loading="lazy"
                                decoding="async"
                                className="h-24 w-24 rounded-md border object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-muted-foreground">
                          No proof uploaded yet.
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {(paymentActions[selectedOrder.payment.status] ?? [])
                          .length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No payment action available.
                          </p>
                        ) : (
                          paymentActions[selectedOrder.payment.status].map(
                            (status) => (
                              <Button
                                key={status}
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busyId === selectedOrder.payment.id}
                                onClick={() =>
                                  handleVerify(selectedOrder.payment, status)
                                }
                              >
                                Mark {status.toLowerCase()}
                              </Button>
                            ),
                          )
                        )}
                      </div>
                    </div>
                  </>
                )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <FeedbackAlertDialog
        open={Boolean(feedback)}
        onOpenChange={(open) => {
          if (!open) setFeedback(null);
        }}
        tone={feedback?.tone ?? "success"}
        title={feedback?.title ?? ""}
        description={feedback?.description}
        actionLabel="OK"
      />

      <FeedbackAlertDialog
        open={Boolean(orderToCancel)}
        onOpenChange={(open) => {
          if (!open) setOrderToCancel(null);
        }}
        tone="danger"
        title="Cancel this order?"
        description={
          orderToCancel
            ? `Cancel order ${orderToCancel.orderNumber}? This cannot be undone and the items will be returned to stock.`
            : ""
        }
        actionLabel="Cancel order"
        onAction={handleConfirmCancelOrder}
        secondaryLabel="Keep order"
      />
    </div>
  );
}
