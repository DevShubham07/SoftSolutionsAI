import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Two-tone headline: line 1 Ink, line 2 Mute (Paper / night-mute on Night bands). Line 2 is large text, so it keeps the light display Mute. */
export function TwoTone({
  first,
  second,
  as: Tag = "h2",
  size = "h2",
  tone = "light",
  className,
}: {
  first: ReactNode;
  second: ReactNode;
  as?: "h1" | "h2" | "h3";
  size?: "display" | "h2";
  tone?: "light" | "night";
  className?: string;
}) {
  return (
    <Tag className={cn(size === "display" ? "t-display" : "t-h2", className)}>
      <span className={cn("block", tone === "night" ? "text-paper" : "text-ink")}>{first}</span>{" "}
      <span className={cn("block", tone === "night" ? "text-night-mute" : "text-mute-display")}>{second}</span>
    </Tag>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("t-eyebrow text-mute", className)}>{children}</p>;
}

/** Section header: two-tone H2 on the left, a short Graphite lede on the right sharing its baseline from lg; stacked below. */
export function SectionHeader({
  eyebrow,
  first,
  second,
  lede,
  className,
}: {
  eyebrow?: ReactNode;
  first: ReactNode;
  second: ReactNode;
  lede: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-6 lg:grid-cols-12 lg:items-end", className)}>
      <div className="lg:col-span-8">
        {eyebrow && <Eyebrow className="mb-4">{eyebrow}</Eyebrow>}
        <TwoTone first={first} second={second} />
      </div>
      <p className="t-body max-w-[420px] text-graphite lg:col-span-4 lg:col-start-9 lg:pb-1">{lede}</p>
    </div>
  );
}
