import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "flex w-full rounded-lg border border-zinc-900/10 bg-white px-3 py-2 text-base sm:text-sm shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-shadow placeholder:text-zinc-400 hover:border-zinc-900/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-500/15 focus-visible:border-orange-500 disabled:opacity-50 aria-[invalid=true]:border-red-500";

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(base, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(base, "min-h-20", className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(base, "h-11", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-semibold text-zinc-800", className)} {...props} />;
}

export function Field({
  label,
  name,
  error,
  hint,
  children,
  className,
}: {
  label: React.ReactNode;
  name: string;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={name}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-zinc-500">{hint}</p>}
      {error && (
        <p className="text-sm text-red-600" role="alert" data-field-error={name}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Checkbox({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input type="checkbox" className={cn("h-4 w-4 rounded border-zinc-300 accent-[var(--color-primary)]", className)} {...props} />;
}
