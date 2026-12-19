"use client";

import { useState, type DragEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface ColumnTheme {
  color: string;
  soft: string;
  text: string;
}

interface QuickMoveDockProps {
  active: boolean;
  lists: string[];
  currentList?: string | null;
  getTheme: (listName: string) => ColumnTheme;
  onMoveTo: (targetList: string) => void;
}

/**
 * Floating bottom drop-zone dock that appears while dragging a Kanban card.
 * Lets users scrolled far down a long column drop directly onto any status column
 * without scrolling back to the top.
 */
export function QuickMoveDock({
  active,
  lists,
  currentList,
  getTheme,
  onMoveTo,
}: QuickMoveDockProps) {
  const [hoveredList, setHoveredList] = useState<string | null>(null);

  return (
    <AnimatePresence>
      {active && lists.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-5 left-1/2 z-50 hidden max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-[#E4E4E7] bg-white/95 px-3.5 py-2.5 shadow-[0_18px_45px_rgba(9,9,11,0.18)] backdrop-blur-md md:flex"
          role="region"
          aria-label="Quick move issue to column"
        >
          <span className="flex items-center gap-1.5 pr-1 text-[11px] font-semibold tracking-wider text-[#71717A] uppercase">
            <ArrowRight size={13} className="text-[#A1A1AA]" />
            Move to
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {lists.map((listName) => {
              const theme = getTheme(listName);
              const isCurrent = currentList === listName;
              const isHovered = hoveredList === listName && !isCurrent;

              const handleDragOver = (e: DragEvent) => {
                if (isCurrent) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = "move";
                if (hoveredList !== listName) setHoveredList(listName);
              };

              const handleDragLeave = (e: DragEvent) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  if (hoveredList === listName) setHoveredList(null);
                }
              };

              const handleDrop = (e: DragEvent) => {
                e.preventDefault();
                e.stopPropagation();
                setHoveredList(null);
                if (!isCurrent) onMoveTo(listName);
              };

              return (
                <div
                  key={listName}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  style={{
                    background: isCurrent
                      ? "#F4F4F5"
                      : isHovered
                        ? theme.soft
                        : `${theme.soft}`,
                    color: isCurrent ? "#A1A1AA" : theme.text,
                    borderColor: isCurrent
                      ? "#E4E4E7"
                      : isHovered
                        ? theme.color
                        : `${theme.color}70`,
                    boxShadow: isHovered
                      ? `0 0 0 2px ${theme.color}, 0 6px 16px -4px ${theme.color}50`
                      : undefined,
                  }}
                  className={`flex select-none items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    isCurrent
                      ? "cursor-default border-dashed opacity-60"
                      : isHovered
                        ? "scale-105 border-solid"
                        : "border-dashed opacity-95"
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: isCurrent ? "#A1A1AA" : theme.color }}
                  />
                  <span>{listName}</span>
                  {isCurrent && (
                    <span className="text-[10px] font-medium text-[#A1A1AA]">(current)</span>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
