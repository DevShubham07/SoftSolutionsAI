"use client";

import { motion, type MotionValue } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The one phone used in every scene: ink bezel, dynamic island, signal + battery. Size it with className. */
export function Phone({
  time = "9:41",
  className,
  children,
}: {
  time?: string | MotionValue<string>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div aria-hidden className={cn("flex flex-col overflow-hidden rounded-[40px] border-[6px] border-ink bg-paper", className)}>
      <div className="relative flex shrink-0 items-center justify-between px-5 pt-2.5 pb-2 text-[12px] font-semibold text-ui-ink tabular-nums">
        <motion.span>{time}</motion.span>
        <span className="absolute top-2 left-1/2 h-[22px] w-[34%] max-w-[76px] -translate-x-1/2 rounded-full bg-ink" />
        <span className="flex items-end gap-[2px]">
          {[4, 6, 8, 10].map((h) => (
            <i key={h} className="w-[3px] rounded-[1px] bg-ui-ink" style={{ height: h }} />
          ))}
          <i className="ml-1.5 h-[10px] w-5 rounded-[3px] border border-ui-ink p-px">
            <i className="block h-full w-3/4 rounded-[1px] bg-ui-ink" />
          </i>
        </span>
      </div>
      {children}
    </div>
  );
}
