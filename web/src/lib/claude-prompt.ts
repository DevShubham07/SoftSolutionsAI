import type { BoardCard } from "@/lib/client-storage";

export const CLAUDE_APP_URI = "claude://";

export function buildClaudeChatUrl(prompt: string): string {
  return `https://claude.ai/new?${new URLSearchParams({ q: prompt }).toString()}`;
}

export function buildClaudeCliUrl(prompt: string): string {
  return `claude-cli://open?${new URLSearchParams({ q: prompt }).toString()}`;
}

export function buildClaudeCodeUrl(prompt: string): string {
  const params = new URLSearchParams({ prompt });
  const repo = process.env.NEXT_PUBLIC_CLAUDE_REPO?.trim();
  if (repo) params.set("repositories", repo);
  return `https://claude.ai/code?${params.toString()}`;
}

export function buildTaskClaudePrompt(input: {
  boardId: string;
  boardName: string;
  ticketKey?: string;
  card: BoardCard;
  url?: string;
}): string {
  const { boardId, boardName, ticketKey, card, url } = input;
  const lines = [
    `# SoftSolutionsAI Task: ${ticketKey ? `${ticketKey} — ` : ""}${card.title}`,
    "",
    `- **Board:** ${boardName} (\`${boardId}\`)`,
    `- **Card ID:** \`${card.id}\``,
    `- **Status:** ${card.list}`,
    `- **Priority:** ${card.priority || "Medium"}`,
    `- **Assignee:** ${card.assignee?.name || "Unassigned"}`,
    card.dueDate
      ? `- **Due Date:** ${card.dueDate}${card.dueLabel ? ` (${card.dueLabel})` : ""}`
      : null,
    url ? `- **Direct Link:** ${url}` : null,
    "",
    "## Description",
    card.description?.trim() || "_No description provided._",
  ].filter((l): l is string => l !== null);

  const recentComments = (card.comments || []).slice(-8);
  if (recentComments.length > 0) {
    lines.push("", "## Recent Comments");
    for (const c of recentComments) {
      lines.push(`- **${c.authorName}** (${c.authorRole}): ${c.body}`);
    }
  }

  lines.push(
    "",
    "Please help analyze or work on this task. If the `softsolutionsai` MCP server is connected, you can also read or update it using `get_task`, `move_task`, or `add_comment`."
  );

  return lines.join("\n");
}

export function buildBoardClaudePrompt(input: {
  boardId: string;
  boardName: string;
  lists: string[];
  cards: BoardCard[];
  url?: string;
}): string {
  const { boardId, boardName, lists, cards, url } = input;
  const active = cards.filter((c) => !c.archived);
  const lines = [
    `# SoftSolutionsAI Board: ${boardName} (\`${boardId}\`)`,
    url ? `Direct Link: ${url}` : "",
    "",
    `Total active tasks: ${active.length}`,
    "",
  ].filter(Boolean);

  for (const list of lists) {
    const inList = active.filter((c) => c.list === list);
    lines.push(`## ${list} (${inList.length})`);
    if (inList.length === 0) {
      lines.push("_No tasks_");
    } else {
      for (const c of inList.slice(0, 15)) {
        const meta = [
          c.priority || "Medium",
          c.assignee?.name || "Unassigned",
          c.dueDate ? `Due ${c.dueDate}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        lines.push(`- **${c.title}** (\`${c.id}\`) — ${meta}`);
      }
      if (inList.length > 15) lines.push(`- _…and ${inList.length - 15} more_`);
    }
    lines.push("");
  }

  lines.push(
    "If the `softsolutionsai` MCP server is connected, you can query or update any of these tasks directly."
  );

  return lines.join("\n");
}

export function buildAdminClaudePrompt(input: {
  boards: { boardId: string; clientName: string; totalCards: number; completedCards: number; overdueCards: number }[];
  tickets: { ticketKey: string; title: string; clientName: string; list: string; priority?: string; dueDate: string | null }[];
  url?: string;
}): string {
  const { boards, tickets, url } = input;
  const lines = [
    "# SoftSolutionsAI Admin Console Summary",
    url ? `Direct Link: ${url}` : "",
    "",
    `Boards: ${boards.length} · Active issues: ${tickets.length}`,
    "",
    "## Client Boards",
    ...boards.map(
      (b) =>
        `- **${b.clientName}** (\`${b.boardId}\`) — ${b.totalCards} open, ${b.completedCards} done, ${b.overdueCards} overdue`
    ),
    "",
    "## Active Issues",
    ...tickets.slice(0, 20).map(
      (t) =>
        `- **${t.ticketKey} ${t.title}** (${t.clientName}) — ${t.list} · ${t.priority || "Medium"}${t.dueDate ? ` · Due ${t.dueDate}` : ""}`
    ),
    tickets.length > 20 ? `- _…and ${tickets.length - 20} more_` : "",
    "",
    "If the `softsolutionsai` MCP server is connected, you can inspect or update any board and task directly.",
  ].filter((l) => l !== undefined);

  return lines.join("\n");
}
