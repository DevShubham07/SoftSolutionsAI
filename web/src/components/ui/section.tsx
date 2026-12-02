import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  paper: "bg-paper",
  stone: "bg-stone",
  night: "bg-night text-night-mute",
} as const;

/** Page section: tone background + section rhythm + 1280px shell. `bleed` skips the shell. */
export function Section({
  id,
  tone = "paper",
  bleed,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  id?: string;
  tone?: keyof typeof tones;
  bleed?: boolean;
  className?: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  return (
    <section id={id} aria-label={ariaLabel} className={cn(tone === "paper" ? "section-y" : "band-y", tones[tone], className)}>
      {bleed ? children : <div className="shell">{children}</div>}
    </section>
  );
}
