import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

const styles = {
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-700",
  INACTIVE: "border-stone-200 bg-stone-100 text-stone-600",
  ARCHIVED: "border-stone-200 bg-stone-100 text-stone-600",

  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  CONFIRMED: "border-sky-200 bg-sky-50 text-sky-700",
  PROCESSING: "border-indigo-200 bg-indigo-50 text-indigo-700",
  SHIPPED: "border-violet-200 bg-violet-50 text-violet-700",
  DELIVERED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  CANCELLED: "border-red-200 bg-red-50 text-red-700",

  AWAITING_VERIFICATION: "border-amber-200 bg-amber-50 text-amber-700",
  VERIFIED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REJECTED: "border-red-200 bg-red-50 text-red-700",
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REFUNDED: "border-stone-200 bg-stone-100 text-stone-600",

  STOCK_IN: "border-emerald-200 bg-emerald-50 text-emerald-700",
  STOCK_OUT: "border-red-200 bg-red-50 text-red-700",
  ADJUSTMENT: "border-sky-200 bg-sky-50 text-sky-700",
  SALE: "border-indigo-200 bg-indigo-50 text-indigo-700",
  RETURN: "border-amber-200 bg-amber-50 text-amber-700",
};

const formatLabel = (status) =>
  String(status ?? "")
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export default function StatusBadge({ status, className }) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", styles[status], className)}
    >
      {formatLabel(status)}
    </Badge>
  );
}
