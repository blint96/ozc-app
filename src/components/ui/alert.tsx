import * as React from "react";
import { cn } from "@/lib/utils";

const variants = {
  info: "border-sky-200/70 bg-sky-50/80 text-sky-900",
  success: "border-emerald-200/70 bg-emerald-50/80 text-emerald-900",
  warning: "border-amber-200/70 bg-amber-50/80 text-amber-900",
  error: "border-red-200/70 bg-red-50/80 text-red-900",
} as const;

export function Alert({
  className,
  variant = "info",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: keyof typeof variants }) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("rounded-xl border px-4 py-3 text-sm backdrop-blur", variants[variant], className)}
      {...props}
    />
  );
}
