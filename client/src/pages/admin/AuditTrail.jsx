import { useEffect, useState } from "react";
import { ArrowRight, Boxes, History, Search, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PageHeader from "@/components/admin/PageHeader";
import PaginationBar from "@/components/PaginationBar";
import StatusBadge from "@/components/admin/StatusBadge";
import { TableRowsSkeleton } from "@/components/skeletons/AdminSkeletons";
import useDebouncedValue from "@/hooks/useDebouncedValue";
import { getAuditTrail } from "@/services/auditTrailService";
import { formatDate } from "@/utils/format";
import { logActionError } from "@/utils/logger";

const PAGE_SIZE = 15;
const INBOUND_TYPES = ["STOCK_IN", "RETURN"];
const OUTBOUND_TYPES = ["STOCK_OUT", "SALE"];

function ActorCell({ actor }) {
  if (!actor) {
    return <span className="text-sm text-muted-foreground">System</span>;
  }

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <p className="font-medium">{actor.name}</p>
        <Badge variant="outline" className="text-[10px]">
          {actor.role}
        </Badge>
      </div>
      <p className="truncate text-xs text-muted-foreground">{actor.email}</p>
    </div>
  );
}

function QuantityCell({ type, quantity }) {
  const prefix = INBOUND_TYPES.includes(type)
    ? "+"
    : OUTBOUND_TYPES.includes(type)
      ? "-"
      : "";

  return (
    <span
      className={
        INBOUND_TYPES.includes(type)
          ? "font-medium text-emerald-700"
          : OUTBOUND_TYPES.includes(type)
            ? "font-medium text-red-600"
            : "font-medium"
      }
    >
      {prefix}
      {quantity}
    </span>
  );
}

export default function AuditTrail() {
  const [type, setType] = useState("ORDER_STATUS");
  const [entries, setEntries] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search);
  const [page, setPage] = useState(1);

  const requestKey = `${type}|${page}|${debouncedSearch}`;
  const loading = loadedKey !== requestKey;
  const isInventory = type === "INVENTORY";

  useEffect(() => {
    let cancelled = false;

    getAuditTrail({
      type,
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
    })
      .then((response) => {
        if (!cancelled) {
          setEntries(response.data.data);
          setPagination(response.data.pagination ?? null);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logActionError("Load audit trail failed", err);
          setEntries([]);
          setPagination(null);
          setError(
            "We couldn't load the audit trail right now. Please try again later.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey);
      });

    return () => {
      cancelled = true;
    };
  }, [type, page, debouncedSearch, requestKey]);

  const handleTypeChange = (value) => {
    setType(value);
    setPage(1);
    setError("");
  };

  const recordCount = pagination?.total ?? entries.length;
  const recordLabel = isInventory
    ? "inventory movement"
    : "order status change";
  const recordLabelPlural = `${recordLabel}s`;

  return (
    <div>
      <PageHeader
        title="Audit Trail"
        description="Read-only history of order status changes and inventory movements."
      />

      <div className="mb-4 flex items-start gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>
          Audit records are written automatically by database triggers and
          inventory services. Entries are append-only and cannot be edited or
          deleted from this page.
        </p>
      </div>

      <Tabs value={type} onValueChange={handleTypeChange}>
        <TabsList className="mb-4">
          <TabsTrigger value="ORDER_STATUS">
            <History /> Order status
          </TabsTrigger>
          <TabsTrigger value="INVENTORY">
            <Boxes /> Inventory
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {error && (
        <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder={
              isInventory
                ? "Search product, SKU, reason, or actor"
                : "Search order #, actor, or email"
            }
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>

        <p className="text-sm text-muted-foreground sm:ml-auto">
          {recordCount} {recordCount === 1 ? recordLabel : recordLabelPlural}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              {isInventory ? (
                <TableRow>
                  <TableHead>Date &amp; time</TableHead>
                  <TableHead>Product / variant</TableHead>
                  <TableHead>Movement</TableHead>
                  <TableHead className="text-right">Quantity</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Actor</TableHead>
                </TableRow>
              ) : (
                <TableRow>
                  <TableHead>Date &amp; time</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status change</TableHead>
                  <TableHead>Actor</TableHead>
                </TableRow>
              )}
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRowsSkeleton columns={isInventory ? 6 : 4} rows={6} />
              )}

              {!loading && entries.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={isInventory ? 6 : 4}
                    className="text-muted-foreground"
                  >
                    <span className="flex items-center gap-2">
                      {isInventory ? (
                        <Boxes className="size-4" />
                      ) : (
                        <History className="size-4" />
                      )}
                      No audit records found.
                    </span>
                  </TableCell>
                </TableRow>
              )}

              {!loading &&
                entries.map((entry) =>
                  isInventory ? (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(entry.timestamp)}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">
                          {entry.variant?.product?.name ?? "Unknown product"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {entry.variant?.sku ?? "—"} ·{" "}
                          {entry.variant?.size ?? "—"} /{" "}
                          {entry.variant?.color ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={entry.movementType} />
                      </TableCell>
                      <TableCell className="text-right">
                        <QuantityCell
                          type={entry.movementType}
                          quantity={entry.quantity}
                        />
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="line-clamp-2 text-sm text-muted-foreground">
                          {entry.reason || "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <ActorCell actor={entry.actor} />
                      </TableCell>
                    </TableRow>
                  ) : (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDate(entry.timestamp)}
                      </TableCell>
                      <TableCell>
                        <p className="font-mono text-xs font-medium">
                          {entry.order?.orderNumber ?? "—"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {entry.fromStatus ? (
                            <StatusBadge status={entry.fromStatus} />
                          ) : (
                            <Badge variant="outline">New order</Badge>
                          )}
                          <ArrowRight className="size-3.5 text-muted-foreground" />
                          <StatusBadge status={entry.toStatus} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <ActorCell actor={entry.actor} />
                      </TableCell>
                    </TableRow>
                  ),
                )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PaginationBar
        pagination={pagination}
        onPageChange={setPage}
        loading={loading}
        itemLabel={recordLabelPlural}
        className="mt-4"
      />
    </div>
  );
}
