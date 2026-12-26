import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/client-auth";
import { DEFAULT_LISTS, boardsStamp, listAllBoards, listAllUsersForAdmin } from "@/lib/client-storage";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  try {
    const [allBoards, users] = await Promise.all([listAllBoards(), listAllUsersForAdmin()]);
    // Archived boards are left out of every list, count and chart; they are listed separately.
    const boards = allBoards.filter((b) => !b.archived);
    const archivedBoards = allBoards
      .filter((b) => b.archived)
      .map((b) => {
        const cards = b.cards || [];
        return {
          boardId: b.boardId,
          clientName: b.clientName,
          archivedAt: b.archivedAt || b.updatedAt,
          archivedBy: b.archivedBy || null,
          totalCards: cards.length,
          totalComments: cards.reduce((n, c) => n + (c.comments?.length || 0), 0),
        };
      })
      .sort((a, b) => String(b.archivedAt).localeCompare(String(a.archivedAt)));
    const today = new Date().toISOString().slice(0, 10);

    const boardSummaries = boards.map((b) => {
      const lists = Array.isArray(b.lists) && b.lists.length > 0 ? b.lists : [...DEFAULT_LISTS];
      const activeCards = (b.cards || []).filter((c) => !c.archived);
      const statusCounts: Record<string, number> = {};
      for (const l of lists) statusCounts[l] = 0;
      for (const c of activeCards) {
        statusCounts[c.list] = (statusCounts[c.list] || 0) + 1;
      }
      const doneList = lists.find((l) => l.toLowerCase() === "done") || "Done";
      const completedCards = statusCounts[doneList] || 0;
      const overdueCards = activeCards.filter(
        (c) => c.dueDate && c.dueDate < today && c.list !== doneList
      ).length;

      return {
        boardId: b.boardId,
        clientName: b.clientName,
        lists,
        totalCards: activeCards.length,
        completedCards,
        overdueCards,
        statusCounts,
        updatedAt: b.updatedAt,
      };
    });

    const tickets = boards.flatMap((b) => {
      const prefix = b.boardId
        .replace(/[^a-z0-9]/gi, "")
        .slice(0, 4)
        .toUpperCase() || "TASK";
      return (b.cards || []).map((c, idx) => ({
        ...c,
        boardId: b.boardId,
        clientName: b.clientName,
        boardLists: Array.isArray(b.lists) && b.lists.length > 0 ? b.lists : [...DEFAULT_LISTS],
        ticketKey: `${prefix}-${idx + 1}`,
      }));
    });

    return NextResponse.json({
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
      },
      stamp: boardsStamp(allBoards),
      boards: boardSummaries,
      archivedBoards,
      tickets,
      users,
    });
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
