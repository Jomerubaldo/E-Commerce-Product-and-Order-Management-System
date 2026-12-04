import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Database,
  GitBranch,
  History,
  RefreshCw,
  ShieldCheck,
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
import { getDatabaseInsights } from "@/services/reportService";
import { formatCurrency, formatDate, getErrorMessage } from "@/utils/format";

const periods = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function StatCard({ icon: Icon, label, value, hint }) {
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

function ObjectTag({ children }) {
  return (
    <span className="rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
      {children}
    </span>
  );
}

function InsightsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <Card key={`insight-stat-${index}`}>
            <CardContent className="space-y-3 pt-6">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-8 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={`insight-table-${index}`}>
            <CardContent className="space-y-3 pt-6">
              <Skeleton className="h-5 w-40" />
              {Array.from({ length: 5 }).map((__, row) => (
                <Skeleton key={`insight-row-${row}`} className="h-10 w-full" />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function DatabaseInsights() {
  const [days, setDays] = useState("30");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getDatabaseInsights({ days: Number(days) })
      .then((response) => {
        if (!cancelled) {
          setData(response.data.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load database insights."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [days, refreshKey]);

  const changePeriod = (value) => {
    setLoading(true);
    setDays(value);
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    setRefreshKey((value) => value + 1);
  };

  const summary = data?.summary;
  const financial = data?.financialCheck;
  const fee = data?.functionDemo;

  return (
    <div>
      <PageHeader
        title="Database insights"
        description="Live data produced by database views, a stored procedure, a function, subqueries, and trigger-written audit rows."
      >
        <Select value={days} onValueChange={changePeriod}>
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
            <Button variant="outline" className="mt-4" onClick={refresh}>
              Try again
            </Button>
          </CardContent>
        </Card>
      )}

      {loading && !data && <InsightsSkeleton />}

      {!error && data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard
              icon={TrendingUp}
              label="Orders in range"
              value={summary.totalOrders}
              hint={`Last ${data.periodDays} days`}
            />
            <StatCard
              icon={Wallet}
              label="Gross sales"
              value={formatCurrency(summary.grossSales)}
              hint="Cancelled orders excluded"
            />
            <StatCard
              icon={ShieldCheck}
              label="Delivered"
              value={summary.deliveredOrders}
              hint={formatCurrency(summary.deliveredRevenue)}
            />
            <StatCard
              icon={Users}
              label="Unique customers"
              value={summary.uniqueCustomers}
              hint="Distinct buyers in range"
            />
            <StatCard
              icon={Database}
              label="Financial check"
              value={`${financial.consistentOrders}/${financial.totalOrders}`}
              hint="Stored totals match fn_shipping_fee()"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  Top products
                  <ObjectTag>vw_product_sales</ObjectTag>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Units</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topProducts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-muted-foreground">
                          No sales in this period.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.topProducts.map((product) => (
                        <TableRow key={product.variantId}>
                          <TableCell className="font-medium">
                            {product.productName}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {product.sku}
                          </TableCell>
                          <TableCell className="text-right">
                            {product.unitsSold}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(product.revenue)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  Above-average customers
                  <ObjectTag>vw_customer_order_stats + subquery</ObjectTag>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead className="text-right">Orders</TableHead>
                      <TableHead className="text-right">Delivered spend</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.topCustomers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-muted-foreground">
                          No delivered orders yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.topCustomers.map((customer) => (
                        <TableRow key={customer.userId}>
                          <TableCell>
                            <p className="font-medium">{customer.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {customer.email}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            {customer.totalOrders}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(customer.deliveredSpend)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  Low stock
                  <ObjectTag>vw_low_stock</ObjectTag>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Variant</TableHead>
                      <TableHead className="text-right">Stock</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.lowStock.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-muted-foreground">
                          All variants are above the threshold.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.lowStock.map((variant) => (
                        <TableRow key={variant.variantId}>
                          <TableCell className="font-medium">
                            {variant.productName}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {variant.size}/{variant.color} · {variant.sku}
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            {variant.stock}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  Never-ordered active products
                  <ObjectTag>NOT EXISTS subquery</ObjectTag>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Slug</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.inactiveProducts.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={2} className="text-muted-foreground">
                          Every active product has at least one order.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.inactiveProducts.map((product) => (
                        <TableRow key={product.id}>
                          <TableCell className="font-medium">
                            {product.name}
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {product.slug}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  Status audit trail
                  <ObjectTag>trg_orders_status_insert / update</ObjectTag>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Transition</TableHead>
                      <TableHead>Changed by</TableHead>
                      <TableHead className="text-right">When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.statusHistory.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-muted-foreground">
                          No status changes recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.statusHistory.map((entry) => (
                        <TableRow key={entry.id}>
                          <TableCell className="font-mono text-xs">
                            {entry.orderNumber}
                          </TableCell>
                          <TableCell>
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
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {entry.changedByName ?? "system"}
                          </TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground">
                            {formatDate(entry.changedAt)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    Shipping function
                    <ObjectTag>fn_shipping_fee()</ObjectTag>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Subtotal below ₱1,500
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(fee.underThreshold)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Subtotal exactly ₱1,500
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(fee.atThreshold)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      Subtotal above ₱1,500
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(fee.aboveThreshold)}
                    </span>
                  </div>
                  <p className="border-t pt-3 text-xs text-muted-foreground">
                    Checkout calls this database function directly, so the rule
                    lives in one place.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    Daily sales
                    <ObjectTag>vw_sales_daily</ObjectTag>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="space-y-2">
                    {data.dailySales.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No sales in this period.
                      </p>
                    ) : (
                      data.dailySales.slice(0, 7).map((day) => (
                        <div
                          key={day.saleDate}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-muted-foreground">
                            {formatDate(day.saleDate)}
                          </span>
                          <span className="font-medium">
                            {formatCurrency(day.grossSales)}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              {day.orderCount} order
                              {day.orderCount === 1 ? "" : "s"}
                            </span>
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2 font-medium text-foreground">
                    <GitBranch className="size-4" /> SQL objects in this page
                  </p>
                  <ul className="mt-2 space-y-1">
                    <li>• 5 views</li>
                    <li>• 1 stored procedure (CALL sp_sales_summary)</li>
                    <li>• 1 deterministic function</li>
                    <li>• 2 triggers writing to order_status_logs</li>
                    <li>• 2 subquery patterns (AVG and NOT EXISTS)</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </div>

          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 pt-6 text-sm text-muted-foreground">
              <History className="size-4" />
              <span>
                Every status change above was written by a database trigger, not
                by application code.
              </span>
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="size-4" />
                Audit rows are append-only for the application user.
              </span>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
