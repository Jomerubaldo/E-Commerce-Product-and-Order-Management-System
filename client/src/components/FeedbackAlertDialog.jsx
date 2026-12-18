import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "cn";

const tones = {
  success: {
    icon: CheckCircle2,
    iconClass: "bg-emerald-50 text-emerald-600",
    actionClass: "",
  },
  info: {
    icon: Info,
    iconClass: "bg-muted text-muted-foreground",
    actionClass: "",
  },
  danger: {
    icon: AlertTriangle,
    iconClass: "bg-red-50 text-red-600",
    actionClass: "bg-destructive text-white hover:bg-destructive/90",
  },
  error: {
    icon: AlertTriangle,
    iconClass: "bg-red-50 text-red-600",
    actionClass: "",
  },
};

export default function FeedbackAlertDialog({
  open,
  onOpenChange,
  tone = "success",
  title,
  description,
  actionLabel = "OK",
  onAction,
  secondaryLabel,
  onSecondary,
}) {
  const config = tones[tone] ?? tones.success;
  const Icon = config.icon;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader className="items-center text-center sm:items-center sm:text-center">
          <div
            className={cn(
              "mx-auto flex size-12 items-center justify-center rounded-full",
              config.iconClass,
            )}
          >
            <Icon className="size-6" />
          </div>
          <AlertDialogTitle className="text-xl">{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription className="break-words">
              {description}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction
            onClick={onAction}
            className={config.actionClass}
          >
            {actionLabel}
          </AlertDialogAction>
          {secondaryLabel && (
            <AlertDialogCancel onClick={onSecondary}>
              {secondaryLabel}
            </AlertDialogCancel>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
