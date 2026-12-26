"use client";

import { type Editor, type JSONContent, type Range, Extension, Node, mergeAttributes } from "@tiptap/core";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { type NodeViewProps, NodeViewWrapper, ReactNodeViewRenderer } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import { PluginKey } from "@tiptap/pm/state";
import { Suggestion } from "@tiptap/suggestion";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { ImagePlus, Trash2 } from "lucide-react";
import { IssueChip, type MentionItem, PersonChip, findMentions } from "@/components/client/mentions";
import { type Artifact, ArtifactTile, artifactLine, parseArtifactLine } from "./artifact";
import type { SlashController } from "./slash-menu";

/*
 * What a docs page can hold. Pages are stored as Markdown (search, history and the Claude tools read it),
 * so every block here says how it is written and read back. Three are our own:
 *   panel     "> [!INFO]" followed by quoted lines (the same syntax GitHub uses)
 *   artifact  a line holding only a claude.ai artifact link, see ./artifact
 *   mention   "[@Name](user:id)" or "[SOFT-2](/client/board?boardId=…&cardId=…)"
 */

export const PANELS = ["info", "note", "success", "warning", "error"] as const;
export type PanelKind = (typeof PANELS)[number];

const PANEL_ALIASES: Record<string, PanelKind> = { tip: "success", important: "note", caution: "error" };

function panelKind(raw: string): PanelKind {
  const k = raw.toLowerCase();
  return (PANELS as readonly string[]).includes(k) ? (k as PanelKind) : (PANEL_ALIASES[k] ?? "info");
}

const PANEL_SRC = /^> ?\[!(\w+)\][^\n]*(?:\n|$)((?:>[^\n]*(?:\n|$))*)/;

export const Panel = Node.create({
  name: "panel",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "info",
        parseHTML: (el) => panelKind(el.getAttribute("data-panel") ?? "info"),
        renderHTML: (attrs) => ({ "data-panel": attrs.kind as string }),
      },
    };
  },
  parseHTML: () => [{ tag: "div[data-panel]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes), 0],

  markdownTokenName: "panel",
  markdownTokenizer: {
    name: "panel",
    level: "block",
    start: (src) => src.search(/^> ?\[!\w+\]/m),
    tokenize: (src, _tokens, lexer) => {
      const m = src.match(PANEL_SRC);
      if (!m) return undefined;
      const inner = m[2].replace(/^> ?/gm, "");
      return { type: "panel", raw: m[0], kind: panelKind(m[1]), tokens: lexer.blockTokens(inner) };
    },
  },
  parseMarkdown: (token, helpers) => {
    const content = helpers.parseChildren(token.tokens ?? []);
    return helpers.createNode("panel", { kind: token.kind }, content.length ? content : [{ type: "paragraph" }]);
  },
  renderMarkdown: (node, helpers) => {
    const inner = helpers.renderChildren(node.content ?? [], "\n\n");
    const quoted = inner
      .split("\n")
      .map((l) => (l ? `> ${l}` : ">"))
      .join("\n");
    return `> [!${String(node.attrs?.kind ?? "info").toUpperCase()}]\n${quoted}`;
  },
});

export type EditArtifact = (current: Artifact, save: (next: Artifact) => void) => void;

function ArtifactView({ node, editor, extension, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const artifact = node.attrs as Artifact;
  const onEdit = (extension.options as { onEdit: EditArtifact | null }).onEdit;
  return (
    <NodeViewWrapper className="doc-artifact" data-selected={selected && editor.isEditable ? "" : undefined}>
      <div contentEditable={false} className="relative">
        <ArtifactTile artifact={artifact} />
        {editor.isEditable && (
          <div className="absolute top-2 right-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => onEdit?.(artifact, (next) => updateAttributes(next))}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 text-[12px] font-medium text-[#27272A] shadow ring-1 ring-[#E4E4E7] hover:bg-[#F4F4F5]"
            >
              <ImagePlus size={13} /> Title & picture
            </button>
            <button
              type="button"
              aria-label="Remove artifact"
              onClick={() => deleteNode()}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-white text-[#52525B] shadow ring-1 ring-[#E4E4E7] hover:text-[#B91C1C]"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const ArtifactNode = Node.create<{ onEdit: EditArtifact | null }>({
  name: "artifact",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addOptions: () => ({ onEdit: null }),
  addAttributes: () => ({ url: { default: "" }, title: { default: null }, thumb: { default: null } }),
  parseHTML: () => [
    {
      tag: "div[data-artifact]",
      getAttrs: (el) => parseArtifactLine(el.getAttribute("data-artifact") ?? "") ?? false,
    },
  ],
  renderHTML: ({ node }) => ["div", { "data-artifact": artifactLine(node.attrs as Artifact) }],
  addNodeView: () => ReactNodeViewRenderer(ArtifactView),

  markdownTokenName: "artifact",
  markdownTokenizer: {
    name: "artifact",
    level: "block",
    start: (src) => src.search(/^[ \t]*(?:\[[^\]\n]+\]\(|<)?https:\/\/claude\.(?:ai|site)\//m),
    tokenize: (src) => {
      const line = src.match(/^[^\n]+(?:\n+|$)/)?.[0];
      const artifact = line && parseArtifactLine(line);
      return artifact ? { type: "artifact", raw: line, artifact } : undefined;
    },
  },
  parseMarkdown: (token, helpers) => helpers.createNode("artifact", token.artifact as Artifact),
  renderMarkdown: (node) => artifactLine(node.attrs as Artifact),
});

export interface SlashItem {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  run: (editor: Editor, range: Range) => void;
}

const SlashCommands = Extension.create<{ controller: SlashController<SlashItem> | null; items: SlashItem[] }>({
  name: "slashCommands",
  addOptions: () => ({ controller: null, items: [] }),
  addProseMirrorPlugins() {
    const { controller, items } = this.options;
    if (!controller) return [];
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        char: "/",
        allow: ({ editor }) => editor.isEditable && !editor.isActive("codeBlock"),
        items: ({ query }) => {
          const q = query.toLowerCase();
          return items.filter((i) => `${i.label} ${i.keywords}`.toLowerCase().includes(q));
        },
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => ({
          onStart: (p) => controller.show(p.items, p.clientRect?.() ?? null, p.command),
          onUpdate: (p) => controller.show(p.items, p.clientRect?.() ?? null, p.command),
          onKeyDown: (p) => controller.key(p.event),
          onExit: () => controller.hide(),
        }),
      }),
    ];
  },
});

type MentionAttrs = { userId: string | null; boardId: string | null; cardId: string | null; label: string };

const USER_MENTION = /^\[@([^\]\n]+)\]\(user:([A-Za-z0-9_-]+)\)/;
const ISSUE_MENTION = /^\[([A-Z0-9]+-\d+)\]\(\/client\/board\?boardId=([^&)\s]+)&cardId=([^&)\s]+)\)/;

function parseMention(src: string): { raw: string; attrs: MentionAttrs } | null {
  const user = src.match(USER_MENTION);
  if (user) return { raw: user[0], attrs: { userId: user[2], boardId: null, cardId: null, label: user[1] } };
  const issue = src.match(ISSUE_MENTION);
  if (!issue) return null;
  try {
    const [boardId, cardId] = [decodeURIComponent(issue[2]), decodeURIComponent(issue[3])];
    return { raw: issue[0], attrs: { userId: null, boardId, cardId, label: issue[1] } };
  } catch {
    return null;
  }
}

function mentionMarkdown({ userId, boardId, cardId, label }: MentionAttrs): string {
  if (userId) return `[@${label}](user:${userId})`;
  return `[${label}](/client/board?boardId=${encodeURIComponent(boardId ?? "")}&cardId=${encodeURIComponent(cardId ?? "")})`;
}

function MentionView({ node, editor }: NodeViewProps) {
  const { userId, boardId, cardId, label } = node.attrs as MentionAttrs;
  return (
    <NodeViewWrapper as="span">
      {userId ? (
        <PersonChip>@{label}</PersonChip>
      ) : (
        <IssueChip label={label} boardId={boardId ?? ""} cardId={cardId ?? ""} still={editor.isEditable} />
      )}
    </NodeViewWrapper>
  );
}

const Mention = Node.create<{ controller: SlashController<MentionItem> | null }>({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addOptions: () => ({ controller: null }),
  addAttributes: () => ({
    userId: { default: null, rendered: false },
    boardId: { default: null, rendered: false },
    cardId: { default: null, rendered: false },
    label: { default: "", rendered: false },
  }),
  parseHTML: () => [
    { tag: "span[data-mention]", getAttrs: (el) => parseMention(el.getAttribute("data-mention") ?? "")?.attrs ?? false },
  ],
  renderHTML: ({ node }) => {
    const attrs = node.attrs as MentionAttrs;
    return ["span", { "data-mention": mentionMarkdown(attrs) }, `${attrs.userId ? "@" : ""}${attrs.label}`];
  },
  renderText: ({ node }) => `${node.attrs.userId ? "@" : ""}${node.attrs.label}`,
  addNodeView: () => ReactNodeViewRenderer(MentionView, { as: "span" }),

  markdownTokenName: "mention",
  markdownTokenizer: {
    name: "mention",
    level: "inline",
    start: (src) => src.search(/\[(?:@[^\]\n]+\]\(user:|[A-Z0-9]+-\d+\]\(\/client\/board\?)/),
    tokenize: (src) => {
      const found = parseMention(src);
      return found ? { type: "mention", ...found } : undefined;
    },
  },
  parseMarkdown: (token, helpers) => helpers.createNode("mention", token.attrs as MentionAttrs),
  renderMarkdown: (node) => mentionMarkdown(node.attrs as MentionAttrs),

  addProseMirrorPlugins() {
    const { controller } = this.options;
    if (!controller) return [];
    return [
      Suggestion<MentionItem, MentionItem>({
        editor: this.editor,
        pluginKey: new PluginKey("mention"),
        char: "@",
        allow: ({ editor }) => editor.isEditable && !editor.isActive("codeBlock"),
        items: ({ query }) => findMentions(query),
        command: ({ editor, range, props }) => {
          const attrs: MentionAttrs =
            props.kind === "user"
              ? { userId: props.user.id, boardId: null, cardId: null, label: props.user.name.replace(/[[\]\n]/g, "") }
              : { userId: null, boardId: props.issue.boardId, cardId: props.issue.cardId, label: props.issue.key };
          editor
            .chain()
            .focus()
            .insertContentAt(range, [{ type: "mention", attrs }, { type: "text", text: " " }])
            .run();
        },
        render: () => ({
          onStart: (p) => controller.show(p.items, p.clientRect?.() ?? null, p.command),
          onUpdate: (p) => controller.show(p.items, p.clientRect?.() ?? null, p.command),
          onKeyDown: (p) => controller.key(p.event),
          onExit: () => controller.hide(),
        }),
      }),
    ];
  },
});

/** An empty document's JSON, used when a page has no text yet. */
export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

export function docExtensions(opts?: {
  onEditArtifact?: EditArtifact;
  slash?: { controller: SlashController<SlashItem>; items: SlashItem[] };
  mentions?: SlashController<MentionItem>;
  /** Reading: a checkbox was clicked. Return false to undo the click. */
  onTask?: (node: ProseNode, checked: boolean) => boolean;
}) {
  return [
    // Underline has no Markdown form that other readers (Claude, search) understand.
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      underline: false,
      link: { openOnClick: false, defaultProtocol: "https", HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" } },
    }),
    TaskList,
    TaskItem.configure({ nested: true, onReadOnlyChecked: opts?.onTask }),
    TableKit.configure({ table: { resizable: false } }),
    Image,
    Panel,
    Mention.configure({ controller: opts?.mentions ?? null }),
    ArtifactNode.configure({ onEdit: opts?.onEditArtifact ?? null }),
    ...(opts?.slash
      ? [
          Placeholder.configure({
            placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : "Write something, / to insert, @ to mention"),
          }),
          SlashCommands.configure(opts.slash),
        ]
      : []),
    Markdown,
  ];
}
