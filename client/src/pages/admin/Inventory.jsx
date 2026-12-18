import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  PackageX,
  Plus,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/admin/PageHeader";
import PaginationBar from "@/components/PaginationBar";
import FeedbackAlertDialog from "@/components/FeedbackAlertDialog";
import { StatCardsSkeleton, TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import StatusBadge from "@/components/admin/StatusBadge";
import {
  createInventoryMovement,
  getInventoryMovements,
} from "../../services/commerceService";
import { getVariants, updateVariant } from "../../services/catalogService";
import { formatDate } from "../../utils/format";
import { logActionError } from "../../utils/logger";

const movementTypes = ["STOCK_IN", "STOCK_OUT", "ADJUSTMENT"];
const MOVEMENT_PAGE_SIZE = 15;

const emptyForm = {
  variantId: "",
  type: "STOCK_IN",
  quantity: "1",
  reason: "",
};

export default function Inventory() {
  const [variants, setVariants] = useState([]);
  const [movements, setMovements] = useState([]);
  const [movementPagination, setMovementPagination] = useState(null);
  const [movementPage, setMovementPage] = useState(1);
  const [movementLoadedKey, setMovementLoadedKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");

  const movementRequestKey = String(movementPage);
  const movementLoading = movementLoadedKey !== movementRequestKey;

  const load = async () => {
    const [variantResponse, movementResponse] = await Promise.all([
      getVariants(),
      getInventoryMovements({
        page: movementPage,
        limit: MOVEMENT_PAGE_SIZE,
      }),
    ]);
    setVariants(variantResponse.data.data);
    setMovements(movementResponse.data.data);
    setMovementPagination(movementResponse.data.pagination ?? null);
    setError("");
  };

  useEffect(() => {
    let cancelled = false;

    getVariants()
      .then((response) => {
        if (!cancelled) setVariants(response.data.data);
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load inventory failed", err);
          setError(
            "We couldn't load inventory right now. Please try again later.",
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

  useEffect(() => {
    let cancelled = false;

    getInventoryMovements({ page: movementPage, limit: MOVEMENT_PAGE_SIZE })
      .then((response) => {
        if (!cancelled) {
          setMovements(response.data.data);
          setMovementPagination(response.data.pagination ?? null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load movements failed", err);
          setError(
            "We couldn't load stock movements right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setMovementLoadedKey(movementRequestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [movementPage, movementRequestKey]);

  const stats = useMemo(() => {
    const total = variants.length;
    const low = variants.filter((item) => item.stock > 0 && item.stock <= 5).length;
    const out = variants.filter((item) => item.stock === 0).length;
    const units = variants.reduce((sum, item) => sum + item.stock, 0);

    return { total, low, out, units };
  }, [variants]);

  const filteredVariants = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return variants;

    return variants.filter(
      (variant) =>
        variant.sku?.toLowerCase().includes(term) ||
        variant.product?.name?.toLowerCase().includes(term) ||
        variant.size?.toLowerCase().includes(term) ||
        variant.color?.toLowerCase().includes(term),
    );
  }, [variants, search]);

  const queueFeedback = (message) => {
    window.setTimeout(() => setFeedback(message), 220);
  };

  const reloadInventory = async () => {
    try {
      await load();
    } catch (err) {
      logActionError("Reload inventory failed", err);
      setError(
        "We couldn't refresh inventory right now. Please try again later.",
      );
    }
  };

  const openMovement = (variant) => {
    setForm({
      ...emptyForm,
      variantId: variant ? String(variant.id) : "",
    });
    setFormError("");
    setDialogOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (!form.variantId) {
      setFormError("Please select a variant.");
      return;
    }

    setBusy(true);
    setNotice("");

    try {
      await createInventoryMovement({
        variantId: Number(form.variantId),
        type: form.type,
        quantity: Number(form.quantity),
        reason: form.reason.trim() || undefined,
      });
      setDialogOpen(false);
      setForm(emptyForm);
      queueFeedback({
        title: "Stock movement recorded",
        description: "The stock level has been updated.",
      });
      await reloadInventory();
    } catch (err) {
      logActionError("Record stock movement failed", err);
      setFormError(
        "We couldn't record this stock movement right now. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDirectStock = async (variant, value) => {
    const stock = Number(value);

    if (!Number.isInteger(stock) || stock < 0) return;

    setBusy(true);
    setNotice("");

    try {
      await updateVariant(variant.id, { stock });
      await reloadInventory();
      setNotice(`Stock for ${variant.sku} set to ${stock}.`);
    } catch (err) {
      logActionError("Update stock failed", err);
      setFeedback({
        tone: "error",
        title: "Could not update stock",
        description:
          "We couldn't update this variant's stock right now. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const statCards = [
    { label: "Variants tracked", value: stats.total, icon: Boxes },
    { label: "Units in stock", value: stats.units, icon: Boxes },
    { label: "Low stock", value: stats.low, icon: AlertTriangle },
    { label: "Out of stock", value: stats.out, icon: PackageX },
  ];

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Monitor stock levels and record stock movements."
      >
        <Button onClick={() => openMovement(null)}>
          <Plus /> Record movement
        </Button>
      </PageHeader>

      {notice && (
        <p className="mb-4 rounded-md bg-muted px-3 py-2 text-sm">{notice}</p>
      )}
      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading && <StatCardsSkeleton />}
        {!loading &&
          statCards.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                </div>
                <div className="rounded-lg bg-muted p-3">
                  <Icon className="size-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Tabs defaultValue="stock">
        <TabsList>
          <TabsTrigger value="stock">Stock levels</TabsTrigger>
          <TabsTrigger value="history">Movement history</TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="mt-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between border-b">
              <CardTitle className="text-base">Stock by variant</CardTitle>
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Search SKU or product"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Adjust</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && <TableRowsSkeleton columns={5} rows={6} />}
                  {!loading && filteredVariants.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-muted-foreground">
                        No variants found.
                      </TableCell>
                    </TableRow>
                  )}
                  {!loading &&
                    filteredVariants.map((variant) => (
                      <TableRow key={variant.id}>
                        <TableCell className="font-medium">
                          {variant.product?.name}
                        </TableCell>
                        <TableCell>
                          <p>
                            {variant.size}/{variant.color}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {variant.sku}
                          </p>
                        </TableCell>
                        <TableCell className="font-semibold">
                          {variant.stock}
                        </TableCell>
                        <TableCell>
                          {variant.stock === 0 ? (
                            <Badge variant="outline" className="border-red-200 bg-red-50 text-red-700">
                              Out of stock
                            </Badge>
                          ) : variant.stock <= 5 ? (
                            <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                              Low stock
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                              In stock
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <Input
                              type="number"
                              min={0}
                              defaultValue={variant.stock}
                              disabled={busy}
                              onBlur={(event) =>
                                handleDirectStock(variant, event.target.value)
                              }
                              className="w-20"
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openMovement(variant)}
                            >
                              <Plus /> Movement
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>By</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movementLoading && (
                    <TableRowsSkeleton columns={6} rows={5} />
                  )}
                  {!movementLoading && movements.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-muted-foreground">
                        No movements recorded.
                      </TableCell>
                    </TableRow>
                  )}
                  {!movementLoading &&
                    movements.map((movement) => (
                    <TableRow key={movement.id}>
                      <TableCell className="text-muted-foreground">
                        {formatDate(movement.createdAt)}
                      </TableCell>
                      <TableCell>
                        <p>{movement.variant?.sku}</p>
                        <p className="text-xs text-muted-foreground">
                          {movement.variant?.product?.name}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={movement.type} />
                      </TableCell>
                      <TableCell>{movement.quantity}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {movement.reason || "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {movement.actor?.name || "System"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <PaginationBar
            pagination={movementPagination}
            onPageChange={setMovementPage}
            loading={movementLoading}
            itemLabel="movements"
            className="mt-4"
          />
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-x-hidden overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record stock movement</DialogTitle>
            <DialogDescription>
              Stock in and stock out adjust the variant quantity.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="min-w-0 space-y-4">
            <div className="min-w-0">
              <Label>Variant</Label>
              <Select
                value={form.variantId}
                onValueChange={(value) => setForm({ ...form, variantId: value })}
              >
                <SelectTrigger className="mt-1 w-full min-w-0">
                  <SelectValue
                    className="min-w-0 truncate"
                    placeholder="Select variant"
                  />
                </SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-3rem)]">
                  {variants.map((variant) => (
                    <SelectItem key={variant.id} value={String(variant.id)}>
                      <span className="flex min-w-0 flex-col text-left">
                        <span className="truncate font-medium">
                          {variant.product?.name}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {variant.size}/{variant.color} · {variant.sku} ·{" "}
                          {variant.stock} in stock
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(value) => setForm({ ...form, type: value })}
                >
                  <SelectTrigger className="mt-1 w-full min-w-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {movementTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.replace("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0">
                <Label htmlFor="movement-quantity">Quantity</Label>
                <Input
                  id="movement-quantity"
                  type="number"
                  min={1}
                  className="mt-1 w-full min-w-0"
                  value={form.quantity}
                  onChange={(event) =>
                    setForm({ ...form, quantity: event.target.value })
                  }
                />
              </div>
            </div>

            <div className="min-w-0">
              <Label htmlFor="movement-reason">Reason (optional)</Label>
              <Input
                id="movement-reason"
                className="mt-1 w-full min-w-0"
                placeholder="Restock from supplier"
                value={form.reason}
                onChange={(event) =>
                  setForm({ ...form, reason: event.target.value })
                }
              />
            </div>

            {formError && (
              <p className="break-words rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {formError}
              </p>
            )}

            <DialogFooter>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Record movement"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
            </DialogFooter>
          </form>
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
    </div>
  );
}
