import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  ListRowsSkeleton,
  TableRowsSkeleton,
} from "@/components/skeletons/AdminSkeletons";
import { getDashboardSummary } from "@/services/reportService";
import { formatCurrency, formatDate } from "@/utils/format";
import { logActionError } from "@/utils/logger";

const emptySummary = {
  revenue: 0,
  totalOrders: 0,
  totalProducts: 0,
  totalCustomers: 0,
  lowStock: [],
  recentOrders: [],
};

export default function Dashboard() {
  const [summary, setSummary] = useState(emptySummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    getDashboardSummary()
      .then((response) => {
        if (!cancelled) {
          setSummary(response.data.data ?? emptySummary);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load dashboard failed", err);
          setError(
            "We couldn't load the dashboard summary right now. Please try again later.",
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

  const stats = [
    {
      label: "Revenue (delivered)",
      value: formatCurrency(summary.revenue),
      icon: DollarSign,
    },
    { label: "Total orders", value: summary.totalOrders, icon: ShoppingBag },
    { label: "Products", value: summary.totalProducts, icon: Package },
    { label: "Customers", value: summary.totalCustomers, icon: Users },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="A quick overview of your store."
      >
        <Button asChild variant="outline">
          <Link to="/admin/orders">
            View orders <ArrowRight />
          </Link>
        </Button>
      </PageHeader>

      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  {loading ? (
                    <Skeleton className="mt-3 h-8 w-24" />
                  ) : (
                    <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                  )}
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <Icon className="size-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between border-b">
            <CardTitle className="text-base">Recent orders</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin/orders">See all</Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && <TableRowsSkeleton columns={4} rows={5} />}
                {!loading && summary.recentOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      No orders yet.
                    </TableCell>
                  </TableRow>
                )}
                {summary.recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <p className="font-mono text-xs">{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell>{order.customer}</TableCell>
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

        <Card>
          <CardHeader className="flex-row items-center justify-between border-b">
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="size-4 text-amber-500" /> Low stock
            </CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link to="/admin/inventory">Manage</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {loading && <ListRowsSkeleton rows={6} />}
            {!loading && summary.lowStock.length === 0 && (
              <p className="text-sm text-muted-foreground">
                All variants are well stocked.
              </p>
            )}
            {summary.lowStock.map((variant) => (
              <div
                key={variant.id}
                className="flex items-center justify-between text-sm"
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
  );
}
