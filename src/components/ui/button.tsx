import * as React from "react";
import { cn } from "@/lib/utils";

const variants = {
  default:
    "bg-gradient-to-b from-orange-600 to-primary text-white shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_6px_16px_-6px_rgb(194_65_12/0.6)] hover:shadow-[0_1px_0_0_rgb(255_255_255/0.25)_inset,0_10px_24px_-8px_rgb(234_88_12/0.75)] hover:brightness-110",
  secondary: "bg-zinc-900/5 text-zinc-900 hover:bg-zinc-900/10",
  outline: "border border-zinc-900/10 bg-white/80 text-zinc-900 shadow-sm backdrop-blur hover:border-zinc-900/20 hover:bg-white",
  ghost: "hover:bg-zinc-900/5 text-zinc-900",
  destructive: "bg-gradient-to-b from-red-500 to-red-600 text-white shadow-[0_6px_16px_-6px_rgb(220_38_38/0.6)] hover:brightness-110",
  link: "text-primary underline-offset-4 hover:underline px-0",
} as const;
const sizes = {
  default: "h-10 px-4 py-2",
  sm: "h-8 px-3 text-sm",
  lg: "h-12 rounded-xl px-6 text-base",
  icon: "h-10 w-10",
} as const;

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function buttonClass(variant: keyof typeof variants = "default", size: keyof typeof sizes = "default", className?: string) {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold tracking-tight transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
    variants[variant],
    sizes[size],
    className,
  );
}

export function Button({ className, variant = "default", size = "default", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}
