"use client";

import { ArrowRightLeft, CheckCircle2, GripVertical, Inbox, Plus, Trash2, X } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BoardCardTile, UI, listTheme } from "@/components/client/board-ui";
import { QuickMoveDock } from "@/components/client/quick-move-dock";
import type { BoardCard } from "@/lib/client-storage";

const DEFAULT_LISTS = ["To do", "In progress", "In review", "Done"] as const;

interface CardActions {
  open: (cardId: string) => void;
  moveSheet: (cardId: string) => void;
  dragStart: (e: DragEvent, cardId: string) => void;
  dragEnd: () => void;
  dragOver: (e: DragEvent, cardId: string, listName: string, index: number) => void;
}

interface ColumnCardProps {
  card: BoardCard;
  cardKey: string;
  projectName?: string;
  today: string;
  isDone: boolean;
  index: number;
  listName: string;
  canEdit: boolean;
  isDragging: boolean;
  dropLine: "before" | "after" | null;
  /** Never changes, so a card is only drawn again when something it shows has changed. */
  actions: CardActions;
}

const ColumnCard = memo(function ColumnCard({ card, listName, canEdit, actions, ...tile }: ColumnCardProps) {
  return (
    <BoardCardTile
      {...tile}
      card={card}
      // Cards only need measuring for the move animation when their place changes.
      layoutDependency={`${listName}/${tile.index}`}
      draggable={canEdit}
      showDropLine={false}
      onOpen={() => actions.open(card.id)}
      footerAction={
        canEdit && !card.archived ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              actions.moveSheet(card.id);
            }}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label={`Move ${tile.cardKey || "issue"} to another list`}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 text-[11px] font-semibold text-[#52525B] transition active:scale-95 md:hidden"
          >
            <ArrowRightLeft size={12} />
            Move
          </button>
        ) : undefined
      }
      onDragStart={(e) => actions.dragStart(e, card.id)}
      onDragEnd={actions.dragEnd}
      onDragOver={(e) => actions.dragOver(e, card.id, listName, tile.index)}
    />
  );
});

/**
 * The columns of the Board view. Dragging, quick add and renaming a list keep their state here,
 * so they don't redraw the rest of the page.
 */
export function BoardColumns({
  lists,
  cards,
  scopeCards,
  boardCards,
  clientBoards,
  combined,
  doneList,
  today,
  staff,
  saving,
  filtersActive,
  cardKeys,
  boardNames,
  mobileList,
  onMobileList,
  onOpenCard,
  onMoveCard,
  onMoveAll,
  onMoveSheet,
  onRenameList,
  onDeleteList,
  onCreateIn,
}: {
  lists: string[];
  /** Cards that pass the page's filters. */
  cards: BoardCard[];
  /** Every card in view before filtering. */
  scopeCards: BoardCard[];
  /** Cards of the open board alone. */
  boardCards: BoardCard[];
  clientBoards: { cards: BoardCard[] }[] | null;
  combined: boolean;
  doneList: string;
  today: string;
  staff: boolean;
  saving: boolean;
  filtersActive: boolean;
  cardKeys: Map<string, string>;
  boardNames: Map<string, string>;
  mobileList: string;
  onMobileList: (list: string) => void;
  onOpenCard: (cardId: string) => void;
  onMoveCard: (cardId: string, list: string, position?: number) => Promise<void>;
  onMoveAll: (sourceList: string, targetList: string) => Promise<void>;
  onMoveSheet: (cardId: string) => void;
  onRenameList: (oldName: string, newName: string) => Promise<void>;
  onDeleteList: (name: string) => Promise<void>;
  /** Opens Create issue for a list, with the title typed so far. */
  onCreateIn: (list: string, title: string) => void;
}) {
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const [addingInList, setAddingInList] = useState<string | null>(null);
  const [addTitle, setAddTitle] = useState("");
  const [renamingList, setRenamingList] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragSourceList, setDragSourceList] = useState<string | null>(null);
  const [dropTargetList, setDropTargetList] = useState<string | null>(null);
  // Where a dragged issue would land: a slot index in a column (0 = top).
  const [dragSlot, setDragSlot] = useState<{ list: string; index: number } | null>(null);

  const activeMobileList = lists.includes(mobileList) ? mobileList : lists[0];
  const byList = useMemo(() => {
    const map = new Map<string, BoardCard[]>();
    for (const c of cards) {
      const column = map.get(c.list);
      if (column) column.push(c);
      else map.set(c.list, [c]);
    }
    map.forEach((column) => column.sort((a, b) => a.position - b.position));
    return map;
  }, [cards]);

  function handleDragEnd() {
    setDragCardId(null);
    setDragSourceList(null);
    setDropTargetList(null);
    setDragSlot(null);
  }

  function handleListDragStart(e: DragEvent, listName: string) {
    setDragCardId(null);
    setDragSourceList(listName);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", `list:${listName}`);
  }

  async function submitRename(e: FormEvent, oldName: string) {
    e.preventDefault();
    const name = renameValue.trim();
    if (name && name !== oldName) await onRenameList(oldName, name);
    setRenamingList(null);
  }

  function addIssue(listName: string) {
    setAddingInList(null);
    onCreateIn(listName, addTitle);
  }

  // The cards get one set of handlers for good; these always run the newest version of each.
  const newest: CardActions = {
    open: onOpenCard,
    moveSheet: onMoveSheet,
    dragStart: (e, cardId) => {
      e.stopPropagation();
      setDragSourceList(null);
      setDragCardId(cardId);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", `card:${cardId}`);
    },
    dragEnd: handleDragEnd,
    dragOver: (e, cardId, listName, cardIdx) => {
      if (!dragCardId) return;
      e.preventDefault();
      if (dragCardId === cardId) {
        if (dragSlot) setDragSlot(null); // over itself: it wouldn't move
        return;
      }
      // Top half: slot before this card. Bottom half: after it.
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const index = cardIdx + (e.clientY > r.top + r.height / 2 ? 1 : 0);
      if (dragSlot?.list !== listName || dragSlot.index !== index) setDragSlot({ list: listName, index });
    },
  };
  const latest = useRef(newest);
  useLayoutEffect(() => {
    latest.current = newest;
  });
  const [actions] = useState<CardActions>(() => ({
    open: (id) => latest.current.open(id),
    moveSheet: (id) => latest.current.moveSheet(id),
    dragStart: (e, id) => latest.current.dragStart(e, id),
    dragEnd: () => latest.current.dragEnd(),
    dragOver: (e, id, list, i) => latest.current.dragOver(e, id, list, i),
  }));

  return (
    <>
      {/* Mobile column switcher */}
      <div className="sticky top-14 z-20 -mx-4 border-b border-[#E4E4E7] bg-[#FAFAFA]/95 backdrop-blur-md sm:-mx-6 md:hidden">
        <div
          role="tablist"
          aria-label="Board columns"
          className="flex overflow-x-auto px-2 [scrollbar-width:none] sm:px-4 [&::-webkit-scrollbar]:hidden"
        >
          {lists.map((listName) => {
            const count = byList.get(listName)?.length ?? 0;
            const active = activeMobileList === listName;
            const theme = listTheme(listName);
            return (
              <button
                key={listName}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  onMobileList(listName);
                  e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                }}
                className="relative flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3 py-3 text-[13.5px] font-semibold transition-colors"
                style={{ color: active ? UI.ink : UI.ink2 }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: theme.color }} />
                {listName}
                <span
                  className="rounded-full px-1.5 text-[11px] tabular-nums"
                  style={active ? { background: theme.soft, color: theme.text } : { background: "#F0F0F2", color: UI.ink2 }}
                >
                  {count}
                </span>
                {active && (
                  <motion.span
                    layoutId="mobile-col-underline"
                    className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full"
                    style={{ background: theme.color }}
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Columns */}
      <LayoutGroup>
        <div
          className="flex items-stretch gap-4 pb-4 md:-mx-6 md:overflow-x-auto md:px-6"
          onTouchStart={(e) => {
            const t = e.touches[0];
            swipeStart.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            const start = swipeStart.current;
            swipeStart.current = null;
            if (!start || window.innerWidth >= 768) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - start.x;
            const dy = t.clientY - start.y;
            if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            const i = lists.indexOf(activeMobileList);
            const next = lists[i + (dx < 0 ? 1 : -1)];
            if (next) onMobileList(next);
          }}
        >
          {lists.map((listName, colIdx) => {
            const columnCards = byList.get(listName) ?? [];
            const isDropTarget = dropTargetList === listName;
            const theme = listTheme(listName);
            const isDoneCol = listName === doneList;

            // Drop slot for this column, hidden where dropping wouldn't move the issue.
            const draggedIdx = dragCardId ? columnCards.findIndex((c) => c.id === dragCardId) : -1;
            const rawSlot = dragCardId && dragSlot?.list === listName ? dragSlot.index : null;
            const slotIndex =
              rawSlot !== null && draggedIdx >= 0 && (rawSlot === draggedIdx || rawSlot === draggedIdx + 1)
                ? null
                : rawSlot;
            // Line position -> the index the server expects: among the dragged issue's board's
            // issues in this list (not archived, not counting the dragged one), place it just
            // above the first of them that sits below the line. Uses the full list, so hidden
            // (filtered-out) issues don't throw the position off.
            const positionAt = (slot: number) => {
              const ownerCards =
                clientBoards?.find((b) => b.cards.some((c) => c.id === dragCardId))?.cards || boardCards;
              const full = ownerCards
                .filter((c) => c.list === listName && !c.archived && c.id !== dragCardId)
                .sort((a, b) => a.position - b.position);
              const inFull = (id: string) => full.findIndex((f) => f.id === id);
              const next = columnCards.slice(slot).find((c) => inFull(c.id) >= 0);
              if (next) return inFull(next.id);
              const prev = [...columnCards.slice(0, slot)].reverse().find((c) => inFull(c.id) >= 0);
              return prev ? inFull(prev.id) + 1 : full.length;
            };
            // Every drop in this column lands at the line.
            const dropHere = (e: DragEvent) => {
              e.preventDefault();
              e.stopPropagation();
              const cardId = dragCardId;
              const source = dragSourceList;
              handleDragEnd();
              if (cardId) {
                // Line hidden because the issue is already there: nothing to do.
                if (slotIndex === null && rawSlot !== null) return;
                void onMoveCard(cardId, listName, positionAt(slotIndex ?? columnCards.length));
              } else if (source && source !== listName) {
                void onMoveAll(source, listName); // "Move all" from another column
              }
            };

            return (
              <motion.section
                key={listName}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: colIdx * 0.05, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dropTargetList !== listName) setDropTargetList(listName);
                  // Below the last card or in empty space: the slot goes at the end.
                  if (dragCardId && !(e.target as Element).closest?.("[data-drop-item]")) {
                    const end = columnCards.length;
                    if (dragSlot?.list !== listName || dragSlot.index !== end) {
                      setDragSlot({ list: listName, index: end });
                    }
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDropTargetList(null);
                    if (dragSlot?.list === listName) setDragSlot(null);
                  }
                }}
                onDrop={dropHere}
                aria-label={`${listName} column`}
                className={`${
                  activeMobileList === listName ? "flex" : "hidden md:flex"
                } group/col w-full min-w-0 shrink-0 flex-col rounded-xl transition-[background-color,box-shadow] duration-200 md:w-[300px] md:[background:var(--col-bg)] xl:w-auto xl:min-w-[240px] xl:flex-1`}
                style={
                  {
                    "--col-bg": isDropTarget
                      ? theme.soft
                      : dragCardId && draggedIdx < 0
                        ? `${theme.soft}80`
                        : UI.column,
                    boxShadow: isDropTarget
                      ? `0 0 0 2px ${theme.color}`
                      : dragCardId && draggedIdx < 0
                        ? `0 0 0 1.5px ${theme.color}55`
                        : undefined,
                  } as CSSProperties
                }
              >
                <div
                  className="hidden h-1 rounded-t-xl md:block"
                  style={{ background: theme.color }}
                  aria-hidden
                />
                {/* Column header (phones use the tab bar above instead) */}
                <div className="hidden items-center justify-between gap-2 px-3 pt-3 pb-2 md:flex">
                  {renamingList === listName ? (
                    <form
                      onSubmit={(e) => submitRename(e, listName)}
                      className="flex flex-1 gap-1.5"
                    >
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onBlur={() => setRenamingList(null)}
                        onKeyDown={(e) => e.key === "Escape" && setRenamingList(null)}
                        className="w-full rounded-md border-2 border-[#388BFF] bg-white px-2 py-1 text-sm font-semibold text-[#09090B] outline-none"
                        autoFocus
                      />
                    </form>
                  ) : (
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: theme.color }}
                      />
                      <div className="group/title relative min-w-0">
                        <h2
                          onDoubleClick={() => {
                            if (combined) return; // lists belong to one board
                            setRenamingList(listName);
                            setRenameValue(listName);
                          }}
                          title={combined ? listName : `${listName} · Double-click to rename`}
                          className="-mx-1 cursor-text truncate rounded-md px-1 py-0.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 group-hover/title:bg-white/80"
                          style={{ color: theme.text }}
                        >
                          {listName}
                        </h2>
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute top-full left-0 z-30 mt-2 -translate-y-1 scale-95 whitespace-nowrap rounded-lg bg-[#18181B] px-2.5 py-1.5 text-[11px] font-medium normal-case tracking-normal text-white opacity-0 shadow-lg transition-all duration-150 ease-out group-hover/title:translate-y-0 group-hover/title:scale-100 group-hover/title:opacity-100"
                        >
                          <span
                            aria-hidden
                            className="absolute -top-1 left-3 h-2 w-2 rotate-45 bg-[#18181B]"
                          />
                          <span className="relative">{listName}</span>
                        </span>
                      </div>
                      <motion.span
                        key={columnCards.length}
                        initial={{ scale: 1.4 }}
                        animate={{ scale: 1 }}
                        className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                        style={{ background: "white", color: theme.text }}
                      >
                        {columnCards.length}
                      </motion.span>
                      {isDoneCol && columnCards.length > 0 && (
                        <CheckCircle2 size={16} style={{ color: theme.color }} />
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-0.5 opacity-70 transition group-hover/col:opacity-100">
                    {columnCards.length > 0 && !combined && (
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => handleListDragStart(e, listName)}
                        onDragEnd={handleDragEnd}
                        title={`Drag onto another column to move all ${columnCards.length} issues`}
                        aria-label={`Move all issues in ${listName}`}
                        className="hidden h-7 cursor-grab items-center gap-1 rounded-md px-1.5 text-xs font-semibold text-[#52525B] transition hover:bg-white active:cursor-grabbing md:flex"
                      >
                        <GripVertical size={15} />
                        <span className="hidden 2xl:inline">Move all</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAddingInList(listName);
                        setAddTitle("");
                      }}
                      title={`Add issue to ${listName}`}
                      aria-label={`Add issue to ${listName}`}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#52525B] transition hover:bg-white"
                    >
                      <Plus size={16} />
                    </button>
                    {!combined && !(DEFAULT_LISTS as readonly string[]).includes(listName) && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          const msg =
                            columnCards.length > 0
                              ? `Delete custom list "${listName}"? Its ${columnCards.length} task(s) will be moved to "${lists[0]}".`
                              : `Delete custom list "${listName}"?`;
                          if (window.confirm(msg)) {
                            void onDeleteList(listName);
                          }
                        }}
                        title={`Delete list "${listName}"`}
                        aria-label={`Delete list ${listName}`}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#C9372C] transition hover:bg-[#FFECEB] disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {isDropTarget && dragSourceList && dragSourceList !== listName && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mx-2 mb-2 overflow-hidden"
                    >
                      <div
                        className="rounded-lg border-2 border-dashed bg-white/70 px-3 py-3 text-center text-sm font-semibold"
                        style={{ borderColor: theme.color, color: theme.text }}
                      >
                        Drop to move every issue from &ldquo;{dragSourceList}&rdquo;
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Cards */}
                <div className="flex min-h-[72px] flex-col gap-2.5 pb-1 md:gap-2 md:px-2">
                  {/* No exit animations: a search can hide a hundred cards at once. Moves still glide (layoutId). */}
                    {columnCards.map((card, cardIdx) => (
                      <ColumnCard
                        key={card.id}
                        card={card}
                        cardKey={cardKeys.get(card.id) || ""}
                        projectName={combined ? boardNames.get(card.id) : undefined}
                        today={today}
                        isDone={isDoneCol}
                        index={cardIdx}
                        listName={listName}
                        canEdit={staff || card.clientEditable !== false}
                        isDragging={dragCardId === card.id}
                        dropLine={
                          slotIndex === cardIdx
                            ? "before"
                            : slotIndex === columnCards.length && cardIdx === columnCards.length - 1
                              ? "after"
                              : null
                        }
                        actions={actions}
                      />
                    ))}
                  {columnCards.length === 0 && slotIndex === 0 && (
                    <div aria-hidden className="pointer-events-none flex items-center">
                      <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                      <span className="h-[3px] flex-1 rounded-full bg-[#18181B]" />
                      <span className="h-2 w-2 shrink-0 rounded-full border-2 border-[#18181B] bg-white" />
                    </div>
                  )}

                  {columnCards.length === 0 && addingInList !== listName && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#E4E4E7] px-3 py-6 text-center"
                    >
                      <Inbox size={22} className="text-[#B3B9C4]" />
                      <p className="mt-1.5 text-sm text-[#71717A]">
                        {filtersActive ? (
                          "No matching issues"
                        ) : (
                          <>
                            <span className="md:hidden">No issues here yet</span>
                            <span className="hidden md:inline">Drop issues here</span>
                          </>
                        )}
                      </p>
                    </motion.div>
                  )}
                </div>

                {/* Quick add */}
                <div className="py-2 md:p-2">
                  <AnimatePresence mode="wait" initial={false}>
                    {addingInList === listName ? (
                      <motion.form
                        key="form"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!addTitle.trim()) return;
                          addIssue(listName);
                        }}
                        className="space-y-2"
                      >
                        <textarea
                          value={addTitle}
                          onChange={(e) => setAddTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              if (!addTitle.trim()) return;
                              addIssue(listName);
                            }
                            if (e.key === "Escape") setAddingInList(null);
                          }}
                          placeholder="Enter title, then edit details…"
                          rows={2}
                          className="w-full resize-none rounded-lg border-2 border-[#388BFF] bg-white px-3 py-2 text-sm text-[#09090B] shadow-sm outline-none placeholder:text-[#A1A1AA]"
                          autoFocus
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={!addTitle.trim()}
                            className="cursor-pointer rounded-lg bg-[#18181B] px-3.5 py-1.5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#27272A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Continue →
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingInList(null);
                              setAddTitle("");
                            }}
                            aria-label="Cancel"
                            className="cursor-pointer rounded-lg p-1.5 text-[#52525B] transition hover:bg-[#E4E4E7]"
                          >
                            <X size={18} />
                          </button>
                          <span className="ml-auto hidden text-xs text-[#71717A] sm:inline">
                            Enter for details
                          </span>
                        </div>
                      </motion.form>
                    ) : (
                      <motion.button
                        key="btn"
                        type="button"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => {
                          setAddingInList(listName);
                          setAddTitle("");
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[#52525B] transition hover:bg-[#E4E4E7]/70 hover:text-[#09090B]"
                      >
                        <Plus size={17} />
                        Create issue
                      </motion.button>
                    )}
                  </AnimatePresence>
                </div>
              </motion.section>
            );
          })}

        </div>
      </LayoutGroup>

      <QuickMoveDock
        active={Boolean(dragCardId)}
        lists={lists}
        currentList={
          dragCardId
            ? scopeCards.find((c) => c.id === dragCardId)?.list ?? null
            : null
        }
        getTheme={listTheme}
        onMoveTo={(targetList) => {
          if (!dragCardId) return;
          const cardId = dragCardId;
          handleDragEnd();
          void onMoveCard(cardId, targetList);
        }}
      />
    </>
  );
}
