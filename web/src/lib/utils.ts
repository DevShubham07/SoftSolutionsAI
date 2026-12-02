import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Which card of a horizontal scroll-snap strip is snapped at the start (the last one once scrolled to the end). */
export function snapIndex(strip: HTMLElement, count: number) {
  const first = strip.children[0] as HTMLElement;
  const step = first.offsetWidth + parseFloat(getComputedStyle(strip).columnGap || "0");
  const atEnd = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 2;
  return atEnd ? count - 1 : Math.round(strip.scrollLeft / step);
}
