import { Check, X } from "lucide-react";
import { cn } from "cn";
import {
  getPasswordChecks,
  getPasswordStrength,
} from "../utils/passwordPolicy";

const strengthStyles = {
  weak: { bar: "bg-red-500", text: "text-red-600" },
  fair: { bar: "bg-amber-500", text: "text-amber-600" },
  good: { bar: "bg-sky-500", text: "text-sky-600" },
  strong: { bar: "bg-emerald-500", text: "text-emerald-600" },
  muted: { bar: "bg-muted-foreground/30", text: "text-muted-foreground" },
};

export default function PasswordStrength({ password = "", id }) {
  if (!password) return null;

  const strength = getPasswordStrength(password);
  const checks = getPasswordChecks(password);
  const styles = strengthStyles[strength.tone] ?? strengthStyles.muted;

  return (
    <div id={id} className="mt-2 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((level) => (
            <span
              key={level}
              className={cn(
                "h-1.5 flex-1 rounded-full",
                level <= strength.score ? styles.bar : "bg-muted",
              )}
            />
          ))}
        </div>
        <span
          className={cn("min-w-16 text-right text-xs font-medium", styles.text)}
          role="status"
          aria-live="polite"
        >
          {strength.label}
        </span>
      </div>
      <ul
        className="grid gap-1 text-xs sm:grid-cols-2"
        aria-label="Password requirements"
      >
        {checks.map((check) => (
          <li
            key={check.id}
            className={cn(
              "flex items-center gap-1.5",
              check.passed ? "text-emerald-600" : "text-muted-foreground",
            )}
          >
            {check.passed ? (
              <Check className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <X className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{check.label}</span>
            <span className="sr-only">
              {check.passed ? "(met)" : "(not met)"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
