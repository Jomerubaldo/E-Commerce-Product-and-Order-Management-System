import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "@/components/ui/chart";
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
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import StatusBadge from "@/components/admin/StatusBadge";
import {
  exportSalesReport,
  getSalesReport,
  getSalesTrend,
} from "@/services/reportService";
import { formatCurrency } from "@/utils/format";
import { logActionError } from "@/utils/logger";

const periods = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const LIVE_REFRESH_MS = 5000;

const salesChartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
  orders: { label: "Orders", color: "var(--chart-2)" },
};

const compactPeso = (value) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(value || 0));

const shortTime = (value) =>
  new Intl.DateTimeFormat("en-PH", { timeStyle: "medium" }).format(
    new Date(value),
  );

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

function SalesTooltipContent({ active, payload }) {
  if (!active || !payload?.length) {
    return null;
  }

  const point = payload[0]?.payload;

  if (!point) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border/50 bg-background px-3 py-2 text-xs shadow-xl">
      <p className="font-medium">{longDate(point.date)}</p>
      <div className="mt-1.5 grid gap-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Revenue</span>
          <span className="font-mono font-medium">
            {formatCurrency(point.revenue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Orders</span>
          <span className="font-mono font-medium">{point.orders}</span>
        </div>
      </div>
    </div>
  );
}

function SalesChart({ data }) {
  return (
    <ChartContainer
      config={salesChartConfig}
      className="aspect-auto h-72 w-full"
    >
      <ComposedChart
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
      >
        <defs>
          <linearGradient id="salesRevenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-revenue)"
              stopOpacity={0.35}
            />
            <stop
              offset="95%"
              stopColor="var(--color-revenue)"
              stopOpacity={0.03}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          minTickGap={28}
          tickFormatter={shortDate}
        />
        <YAxis
          yAxisId="revenue"
          tickLine={false}
          axisLine={false}
          width={58}
          tickFormatter={compactPeso}
        />
        <YAxis
          yAxisId="orders"
          orientation="right"
          tickLine={false}
          axisLine={false}
          width={32}
          allowDecimals={false}
        />
        <ChartTooltip content={<SalesTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Area
          yAxisId="revenue"
          type="monotone"
          dataKey="revenue"
          stroke="var(--color-revenue)"
          strokeWidth={2}
          fill="url(#salesRevenueFill)"
          activeDot={{ r: 4 }}
        />
        <Line
          yAxisId="orders"
          type="monotone"
          dataKey="orders"
          stroke="var(--color-orders)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </ComposedChart>
    </ChartContainer>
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
  const [trend, setTrend] = useState(null);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState(null);
  const [liveError, setLiveError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getSalesReport({ days: Number(days) })
      .then((response) => {
        if (!cancelled) setReport(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load sales report failed", err);
          setError(
            "We couldn't load the sales report right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [days, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let loggedLiveError = false;

    const loadTrend = async () => {
      if (inFlight || document.hidden) return;

      inFlight = true;

      try {
        const response = await getSalesTrend({ days: Number(days) });

        if (cancelled) return;

        setTrend(response.data.data);
        setLiveUpdatedAt(response.data.data.updatedAt);
        setLiveError(false);
        loggedLiveError = false;
      } catch (err) {
        if (!cancelled) {
          if (!loggedLiveError) {
            logActionError("Load sales trend failed", err);
            loggedLiveError = true;
          }
          setLiveError(true);
        }
      } finally {
        inFlight = false;
      }
    };

    loadTrend();

    const timer = window.setInterval(loadTrend, LIVE_REFRESH_MS);
    const handleVisibilityChange = () => {
      if (!document.hidden) loadTrend();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [days, refreshKey]);

  const summary = report?.summary;
  const chartData = trend?.salesByDay ?? report?.salesByDay ?? [];
  const chartTotal = trend?.summary?.grossSales ?? summary?.grossSales ?? 0;

  const handlePeriodChange = (value) => {
    setLoading(true);
    setError("");
    setFeedback(null);
    setTrend(null);
    setLiveUpdatedAt(null);
    setLiveError(false);
    setDays(value);
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    setFeedback(null);
    setRefreshKey((value) => value + 1);
  };

  const handleExport = async () => {
    setExporting(true);
    setFeedback(null);

    try {
      const response = await exportSalesReport({ days: Number(days) });
      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const disposition = response.headers?.["content-disposition"] ?? "";
      const headerName = /filename="?([^"]+)"?/i.exec(disposition)?.[1];
      const fallbackName = report?.range
        ? `jcm-sales-report_${report.range.from}_to_${report.range.to}.csv`
        : `jcm-sales-report_${days}-days.csv`;
      const link = document.createElement("a");

      link.href = url;
      link.download = headerName || fallbackName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setFeedback({
        title: "Report exported",
        description: "The sales report CSV has been downloaded.",
      });
    } catch (err) {
      logActionError("Export sales report failed", err);
      setFeedback({
        tone: "error",
        title: "Could not export report",
        description:
          "We couldn't export the sales report right now. Please try again.",
      });
    } finally {
      setExporting(false);
    }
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
        <Button
          variant="outline"
          onClick={handleExport}
          disabled={!report || loading || exporting}
        >
          <Download /> {exporting ? "Exporting..." : "Export CSV"}
        </Button>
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
              <CardHeader className="border-b">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                      Sales trend
                      <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        <span className="relative flex size-2">
                          <span
                            className={`absolute inline-flex size-full rounded-full opacity-75 ${
                              liveError
                                ? "bg-amber-500"
                                : "animate-ping bg-emerald-500"
                            }`}
                          />
                          <span
                            className={`relative inline-flex size-2 rounded-full ${
                              liveError ? "bg-amber-500" : "bg-emerald-500"
                            }`}
                          />
                        </span>
                        {liveError ? "Reconnecting" : "Live"}
                      </span>
                    </CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Auto-refreshes every 5s
                      {liveUpdatedAt
                        ? ` · Updated ${shortTime(liveUpdatedAt)}`
                        : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold">
                      {formatCurrency(chartTotal)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Gross sales
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-6">
                <SalesChart data={chartData} />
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
    </div>
  );
}
