"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { useReducedMotionSafe } from "@/lib/use-reduced-motion";

/** Line drawings for each plate's face, in a 100×100 box. */
const FACES: ReactNode[] = [
  // Interface: an app window
  <g key="ui">
    <rect x="14" y="14" width="72" height="72" rx="6" />
    <path d="M14 26h72M34 26v60" />
    <rect x="42" y="34" width="18" height="12" rx="2" />
    <rect x="62" y="34" width="18" height="12" rx="2" />
    <path d="M42 56h38M42 64h30M42 72h34" />
  </g>,
  // API: request lines
  <g key="api">
    <path d="M18 24h22M18 36h40M26 48h30M26 60h44M18 72h26" />
    <path d="M78 24l6 6-6 6M84 60l-6 6 6 6" />
  </g>,
  // AI models: a small network
  <g key="ai">
    <path d="M22 30L50 22M22 30L50 50M22 70L50 50M22 70L50 78M50 22L78 50M50 50L78 50M50 78L78 50" />
    <circle cx="22" cy="30" r="4" />
    <circle cx="22" cy="70" r="4" />
    <circle cx="50" cy="22" r="4" />
    <circle cx="50" cy="50" r="4" />
    <circle cx="50" cy="78" r="4" />
    <circle cx="78" cy="50" r="5" />
  </g>,
  // Data: a table
  <g key="data">
    <rect x="16" y="18" width="68" height="64" rx="4" />
    <path d="M16 34h68M16 50h68M16 66h68M40 18v64M62 18v64" />
  </g>,
  // Hosting: a rack
  <g key="host">
    <rect x="18" y="18" width="64" height="16" rx="3" />
    <rect x="18" y="42" width="64" height="16" rx="3" />
    <rect x="18" y="66" width="64" height="16" rx="3" />
    <path d="M26 26h20M26 50h20M26 74h20" />
    <circle cx="72" cy="26" r="2" />
    <circle cx="72" cy="50" r="2" />
    <circle cx="72" cy="74" r="2" />
  </g>,
];

const LAYERS = [
  { name: "Interface", note: "Web and mobile app" },
  { name: "API", note: "Your endpoints" },
  { name: "AI models", note: "Your keys and prompts" },
  { name: "Data", note: "Your database" },
  { name: "Hosting", note: "Your cloud account" },
];

/**
 * Five plates drawn in CSS isometric (no images). Scroll in → they separate past their resting gap, labels draw
 * in on leader lines, then the stack settles. Sizes live in CSS vars so phone and desktop share the maths.
 */
export function ExplodedStack() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.9", "center 0.5"] });
  const spread = useTransform(scrollYProgress, [0, 0.72, 1], [0, 1.14, 1]);

  return (
    <motion.div
      ref={ref}
      aria-hidden
      className="relative h-[300px] [--g0:10px] [--g1:46px] [--ph:calc(var(--plate)*0.7071)] [--plate:132px] [--pw:calc(var(--plate)*1.4142)] md:h-[540px] md:[--g0:16px] md:[--g1:80px] md:[--plate:218px]"
      style={{ "--s": reduce ? 1 : spread } as unknown as MotionStyle}
    >
      {LAYERS.map((layer, i) => (
        <div
          key={layer.name}
          className="absolute top-0 left-0 flex h-(--ph) items-center"
          style={{ zIndex: 10 - i, transform: `translateY(calc(${i} * (var(--g0) + (var(--g1) - var(--g0)) * var(--s))))` }}
        >
          <div className="grid h-(--ph) w-(--pw) shrink-0 place-items-center">
            <div className="size-(--plate) shrink-0 rounded-panel border border-paper/15 bg-night-2 shadow-[-7px_7px_0_0_#0b0a1d] [transform:rotateX(60deg)_rotateZ(-45deg)]">
              <svg viewBox="0 0 100 100" className="size-full fill-none stroke-paper/30" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
                {FACES[i]}
              </svg>
            </div>
          </div>
          <Label progress={scrollYProgress} index={i} still={reduce} {...layer} />
        </div>
      ))}
    </motion.div>
  );
}

function Label({ progress, index, still, name, note }: { progress: MotionValue<number>; index: number; still: boolean; name: string; note: string }) {
  const p = useTransform(progress, [0.45 + index * 0.06, 0.68 + index * 0.06], [0, 1]);
  const textOpacity = useTransform(p, [0.5, 1], [0, 1]);
  return (
    <div className="ml-1 flex items-center gap-2.5">
      <motion.span className="h-px w-6 origin-left bg-paper/35 md:w-14" style={{ scaleX: still ? 1 : p }} />
      <motion.span className="size-1.5 shrink-0 rounded-full bg-paper/40" style={{ opacity: still ? 1 : p }} />
      <motion.span className="whitespace-nowrap" style={{ opacity: still ? 1 : textOpacity }}>
        <span className="block text-[14px] leading-tight text-paper md:text-[15px]">{name}</span>
        <span className="hidden font-mono text-[11px] tracking-[0.08em] text-night-mute uppercase md:block">{note}</span>
      </motion.span>
    </div>
  );
}
