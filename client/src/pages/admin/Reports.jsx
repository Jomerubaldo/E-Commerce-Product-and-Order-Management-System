import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import PageHeader from "@/components/admin/PageHeader";
import StatusBadge from "@/components/admin/StatusBadge";
import { getSalesReport } from "@/services/reportService";
import { formatCurrency, getErrorMessage } from "@/utils/format";

const periods = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const shortDate = (value) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric" }).format(
    new Date(value),
  );

const longDate = (value) =>
  new Intl.DateTimeFormat("en-PH", { dateStyle: "medium" }).format(
    new Date(value),
  );

function SummaryCard({ icon: Icon, label, value, hint }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{label}</p>
          <div className="rounded-lg bg-muted p-2">
            <Icon className="size-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-bold">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function SalesChart({ data }) {
  const max = Math.max(...data.map((day) => day.revenue), 1);

  return (
    <div>
      <div className="flex h-56 items-end gap-1 sm:gap-1.5">
        {data.map((day) => {
          const height = Math.max(
            (day.revenue / max) * 100,
            day.revenue > 0 ? 4 : 1,
          );

          return (
            <div
              key={day.date}
              className="group relative flex flex-1 flex-col items-center justify-end"
            >
              <div
                className="w-full rounded-t bg-primary/70 transition-colors group-hover:bg-primary"
                style={{ height: `${height}%` }}
              />
              <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max rounded-md border bg-popover px-2 py-1 text-xs shadow-sm group-hover:block">
                <p className="font-medium">{longDate(day.date)}</p>
                <p className="text-muted-foreground">
                  {formatCurrency(day.revenue)} · {day.orders} order
                  {day.orders === 1 ? "" : "s"}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{shortDate(data[0]?.date)}</span>
        <span>{shortDate(data[data.length - 1]?.date)}</span>
      </div>
    </div>
  );
}

function StatusBreakdown({ items }) {
  const max = Math.max(...items.map((item) => item.count), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.status}>
          <div className="flex items-center justify-between gap-2 text-sm">
            <StatusBadge status={item.status} />
            <span className="font-medium">{item.count}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary/70"
              style={{ width: `${(item.count / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Card key={`report-stat-${index}`}>
            <CardContent className="space-y-3 pt-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardContent className="pt-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-4 h-56 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 pt-6">
            <Skeleton className="h-5 w-32" />
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={`status-${index}`} className="h-5 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardContent className="space-y-3 pt-6">
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={`product-${index}`} className="h-10 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-3 pt-6">
            <Skeleton className="h-5 w-32" />
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={`mix-${index}`} className="h-8 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function Reports() {
  const [days, setDays] = useState("30");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getSalesReport({ days: Number(days) })
      .then((response) => {
        if (!cancelled) setReport(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load sales report."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [days, refreshKey]);

  const summary = report?.summary;

  const handlePeriodChange = (value) => {
    setLoading(true);
    setError("");
    setDays(value);
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((value) => value + 1);
  };

  const totalStatusOrders = useMemo(
    () =>
      (report?.statusBreakdown ?? []).reduce(
        (total, item) => total + item.count,
        0,
      ),
    [report],
  );

  return (
    <div>
      <PageHeader
        title="Sales reports"
        description="Revenue, order volume, and product performance for the selected period."
      >
        <Select value={days} onValueChange={handlePeriodChange}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Select period" />
          </SelectTrigger>
          <SelectContent>
            {periods.map((period) => (
              <SelectItem key={period.value} value={period.value}>
                {period.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={refresh} disabled={loading}>
          <RefreshCw /> Refresh
        </Button>
      </PageHeader>

      {error && (
        <Card className="mb-6">
          <CardContent className="py-10 text-center">
            <p className="text-red-600">{error}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={refresh}
            >
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {loading && !report && <ReportsSkeleton />}

      {!error && report && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <SummaryCard
              icon={TrendingUp}
              label="Gross sales"
              value={formatCurrency(summary.grossSales)}
              hint="Non-cancelled orders"
            />
            <SummaryCard
              icon={Wallet}
              label="Collected"
              value={formatCurrency(summary.collectedRevenue)}
              hint="Payments marked paid"
            />
            <SummaryCard
              icon={ShoppingBag}
              label="Orders"
              value={summary.totalOrders}
              hint={`${summary.cancelledOrders} cancelled`}
            />
            <SummaryCard
              icon={BarChart3}
              label="Avg. order value"
              value={formatCurrency(summary.averageOrderValue)}
              hint={`${summary.itemsSold} item(s) sold`}
            />
            <SummaryCard
              icon={Users}
              label="Customers"
              value={summary.uniqueCustomers}
              hint={`${longDate(report.range.from)} – ${longDate(report.range.to)}`}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <Card>
              <CardHeader className="flex-row items-center justify-between border-b">
                <CardTitle className="text-base">Sales trend</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {formatCurrency(summary.grossSales)} total
                </span>
              </CardHeader>
              <CardContent className="pt-6">
                <SalesChart data={report.salesByDay} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle className="text-base">Order status</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <StatusBreakdown items={report.statusBreakdown} />
                <p className="mt-4 text-xs text-muted-foreground">
                  {totalStatusOrders} order(s) in this period.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="text-base">Top products</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {report.topProducts.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={3}
                          className="text-muted-foreground"
                        >
                          No products sold in this period.
                        </TableCell>
                      </TableRow>
                    )}
                    {report.topProducts.map((product) => (
                      <TableRow key={product.variantId}>
                        <TableCell>
                          <p className="font-medium">{product.productName}</p>
                          <p className="text-xs text-muted-foreground">
                            {product.variant} · {product.sku}
                          </p>
                        </TableCell>
                        <TableCell className="text-right">
                          {product.quantity}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(product.revenue)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="text-base">Payment mix</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-6">
                  {report.paymentBreakdown.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No payments recorded yet.
                    </p>
                  )}
                  {report.paymentBreakdown.map((payment) => (
                    <div
                      key={payment.method}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {payment.method === "COD"
                            ? "Cash on delivery"
                            : "GCash"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {payment.orders} order
                          {payment.orders === 1 ? "" : "s"}
                        </p>
                      </div>
                      <span className="font-semibold">
                        {formatCurrency(payment.collected)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Package className="size-4 text-amber-500" /> Low stock
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-6">
                  {report.lowStock.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      All variants are well stocked.
                    </p>
                  )}
                  {report.lowStock.map((variant) => (
                    <div
                      key={variant.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">{variant.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {variant.variant} · {variant.sku}
                        </p>
                      </div>
                      <span
                        className={
                          variant.stock === 0
                            ? "font-semibold text-red-600"
                            : "font-semibold text-amber-600"
                        }
                      >
                        {variant.stock}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle className="text-base">Recent orders</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.recentOrders.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-muted-foreground">
                        No orders in this period.
                      </TableCell>
                    </TableRow>
                  )}
                  {report.recentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <p className="font-mono text-xs">{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          {longDate(order.createdAt)}
                        </p>
                      </TableCell>
                      <TableCell>{order.customer}</TableCell>
                      <TableCell>
                        {order.paymentMethod ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm">
                              {order.paymentMethod}
                            </span>
                            <StatusBadge status={order.paymentStatus} />
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(order.totalAmount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
