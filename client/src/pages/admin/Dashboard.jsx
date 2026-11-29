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
import { getUsers } from "@/services/accountService";
import { getOrders } from "@/services/commerceService";
import { getProducts, getVariants } from "@/services/catalogService";
import { formatCurrency, formatDate } from "@/utils/format";

export default function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [variants, setVariants] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getOrders(),
      getProducts({ includeInactive: true }),
      getVariants(),
      getUsers({ role: "CUSTOMER" }),
    ])
      .then(([orderResponse, productResponse, variantResponse, userResponse]) => {
        if (!cancelled) {
          setOrders(orderResponse.data.data);
          setProducts(productResponse.data.data);
          setVariants(variantResponse.data.data);
          setCustomers(userResponse.data.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const revenue = orders
    .filter((order) => order.status === "DELIVERED")
    .reduce((sum, order) => sum + Number(order.totalAmount), 0);

  const lowStock = variants
    .filter((variant) => variant.stock <= 5)
    .sort((a, b) => a.stock - b.stock);

  const recentOrders = orders.slice(0, 5);

  const stats = [
    {
      label: "Revenue (delivered)",
      value: formatCurrency(revenue),
      icon: DollarSign,
    },
    { label: "Total orders", value: orders.length, icon: ShoppingBag },
    { label: "Products", value: products.length, icon: Package },
    { label: "Customers", value: customers.length, icon: Users },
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="mt-2 text-2xl font-bold">
                    {loading ? "—" : stat.value}
                  </p>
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
                {loading && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      Loading...
                    </TableCell>
                  </TableRow>
                )}
                {!loading && recentOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-muted-foreground">
                      No orders yet.
                    </TableCell>
                  </TableRow>
                )}
                {recentOrders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>
                      <p className="font-mono text-xs">{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(order.createdAt)}
                      </p>
                    </TableCell>
                    <TableCell>{order.user?.name}</TableCell>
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
            {loading && (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
            {!loading && lowStock.length === 0 && (
              <p className="text-sm text-muted-foreground">
                All variants are well stocked.
              </p>
            )}
            {lowStock.slice(0, 6).map((variant) => (
              <div
                key={variant.id}
                className="flex items-center justify-between text-sm"
              >
                <div>
                  <p className="font-medium">{variant.product?.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {variant.size}/{variant.color} · {variant.sku}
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
