import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  /** The one primary action. Never use Accent as a fill. */
  ink: "bg-ink text-paper hover:bg-ink-hover",
  /** Secondary action on light surfaces. */
  ghost: "border border-hair text-ink hover:bg-stone",
  /** Primary action on Night bands. */
  paper: "bg-paper text-ink hover:bg-stone",
  /** Secondary action on Night bands. */
  "ghost-night": "border border-night-line text-paper hover:bg-night-2",
} as const;

type PillProps = ComponentProps<typeof Link> & {
  variant?: keyof typeof variants;
  arrow?: boolean;
  size?: "sm" | "md";
};

export function Pill({ variant = "ink", arrow, size = "md", className, children, ...props }: PillProps) {
  const newTab = typeof props.href === "string" && /^https?:/.test(props.href);
  return (
    <Link
      {...props}
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
      className={cn(
        "inline-flex items-center gap-2 rounded-full font-medium whitespace-nowrap transition-[color,background-color,border-color,transform] duration-160 ease-out active:scale-[0.98]",
        size === "md" ? "px-5 py-3 text-[15px]" : "min-h-11 px-[18px] py-2.5 text-sm", // 44px tap target
        variants[variant],
        className,
      )}
    >
      {children}
      {arrow && <span aria-hidden>→</span>}
      {newTab && <span className="sr-only"> (opens in a new tab)</span>}
    </Link>
  );
}
