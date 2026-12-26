"use client";

import type { Editor } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import {
  Bold,
  Code,
  ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Trash2,
  Undo2,
} from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { ClaudeLogo } from "@/components/client/claude-logo";
import { type MentionItem, useMentions } from "@/components/client/mentions";
import { type Artifact, EmbedArtifactDialog, isArtifactUrl, uploadDocImage } from "./artifact";
import "./doc-prose.css";
import { EMPTY_DOC, PANELS, type PanelKind, type SlashItem, docExtensions } from "./extensions";
import { MentionMenu, SlashController, SlashMenu } from "./slash-menu";

export interface DocHeading {
  level: number;
  text: string;
}

/**
 * The parser reads an empty list line ("- ") as a paragraph holding a dash, so give it an invisible
 * character to hold on to. The editor removes it again as soon as the page is loaded.
 */
const HOLD = "\u200B";
const fillEmptyItems = (md: string) => md.replace(/^((?:> ?)*[ \t]*(?:[-*+]|\d+\.)(?:[ \t]+\[[ xX]\])?)[ \t]*$/gm, `$1 ${HOLD}`);

const content = (body: string) =>
  body.trim() ? { content: fillEmptyItems(body), contentType: "markdown" as const } : { content: EMPTY_DOC };

/** The editor always keeps a blank last line to type on; it isn't part of the page. */
const tidy = (md: string) => md.replaceAll("\u200B", "").replace(/(?:\s|&nbsp;)+$/, "");

/* ------------------------------------------------------------------ */
/* Reading                                                              */
/* ------------------------------------------------------------------ */

type OnTask = (index: number, total: number, checked: boolean) => boolean;

/** The viewer is made once per page version; this passes clicks on its checkboxes to the newest handler. */
class TaskClicks {
  private doc: ProseNode | null = null;
  private handler: OnTask | undefined;

  show(doc: ProseNode) {
    this.doc = doc;
  }

  listen(handler: OnTask | undefined) {
    this.handler = handler;
  }

  click = (node: ProseNode, checked: boolean): boolean => {
    let index = -1;
    let total = 0;
    this.doc?.descendants((n) => {
      if (n.type.name !== "taskItem") return;
      if (n === node) index = total;
      total++;
    });
    return index >= 0 && Boolean(this.handler?.(index, total, checked));
  };
}

/** Shows a page's text. Give it a new `key` when the text changes. */
export function DocViewer({
  body,
  onHeadings,
  onTask,
}: {
  body: string;
  onHeadings?: (headings: DocHeading[]) => void;
  /** A checkbox was clicked: the nth of `total` on the page. Return false to undo the click. */
  onTask?: OnTask;
}) {
  const [tasks] = useState(() => new TaskClicks());
  useEffect(() => tasks.listen(onTask), [tasks, onTask]);
  const editor = useEditor({
    extensions: docExtensions({ onTask: tasks.click }),
    ...content(body),
    editable: false,
    immediatelyRender: false,
    editorProps: { attributes: { class: "doc-prose" } },
    onCreate: ({ editor: e }) => {
      tasks.show(e.state.doc);
      const found: DocHeading[] = [];
      e.state.doc.descendants((node) => {
        if (node.type.name === "heading") found.push({ level: Number(node.attrs.level), text: node.textContent });
      });
      onHeadings?.(found);
    },
  });
  return <EditorContent editor={editor} />;
}

/* ------------------------------------------------------------------ */
/* Writing                                                              */
/* ------------------------------------------------------------------ */

type ArtifactRequest = { initial?: Artifact; save: (a: Artifact) => void };

export function DocEditor({
  body,
  autoFocus,
  onChange,
  onError,
  title,
}: {
  body: string;
  autoFocus?: boolean;
  /** Called on every edit; `changed` is false when the text is back to where it started. */
  onChange: (markdown: string, changed: boolean) => void;
  onError: (message: string) => void;
  /** The page title field, drawn between the toolbar and the text. */
  title: ReactNode;
}) {
  const [request, setRequest] = useState<ArtifactRequest | null>(null);
  const [uploading, setUploading] = useState(false);
  const [controller] = useState(() => new SlashController<SlashItem>());
  const [mentions] = useState(() => new SlashController<MentionItem>());
  useMentions(); // ready before the first "@"
  const fileId = useId();
  const pickImage = () => document.getElementById(fileId)?.click();
  const started = useRef<string | null>(null);

  const insertArtifact = (e: Editor) =>
    setRequest({ save: (a) => e.chain().focus().insertContent({ type: "artifact", attrs: a }).run() });

  async function insertImage(e: Editor, file: Blob | null | undefined) {
    if (!file?.type.startsWith("image/")) return;
    setUploading(true);
    try {
      const src = await uploadDocImage(file);
      e.chain().focus().setImage({ src, alt: "Image" }).run();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setUploading(false);
    }
  }

  const editor = useEditor({
    extensions: docExtensions({
      onEditArtifact: (initial, save) => setRequest({ initial, save }),
      slash: { controller, items: slashItems(insertArtifact, pickImage) },
      mentions,
    }),
    ...content(body),
    autofocus: autoFocus ? "start" : false,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "doc-prose doc-editing", "aria-label": "Page text", role: "textbox", "aria-multiline": "true" },
      handlePaste: (view, event) => {
        const image = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (image && editor) {
          void insertImage(editor, image);
          return true;
        }
        // An artifact link pasted on an empty line becomes its tile, like a smart link.
        const text = event.clipboardData?.getData("text/plain").trim() ?? "";
        const { $from, empty } = view.state.selection;
        if (editor && empty && isArtifactUrl(text) && $from.parent.type.name === "paragraph" && !$from.parent.textContent) {
          editor.chain().insertContent({ type: "artifact", attrs: { url: text, title: null, thumb: null } }).run();
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const image = [...(event.dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (!image || !editor) return false;
        event.preventDefault();
        void insertImage(editor, image);
        return true;
      },
    },
    onCreate: ({ editor: e }) => {
      const tr = e.state.tr;
      e.state.doc.descendants((node, pos) => {
        if (node.isText && node.text === HOLD) tr.delete(tr.mapping.map(pos), tr.mapping.map(pos + 1));
      });
      if (tr.docChanged) e.view.dispatch(tr.setMeta("addToHistory", false));
      started.current = tidy(e.getMarkdown());
    },
    onUpdate: ({ editor: e }) => {
      const md = tidy(e.getMarkdown());
      onChange(md, started.current !== null && md !== started.current);
    },
  });

  return (
    <div>
      {editor ? (
        <Toolbar
          editor={editor}
          uploading={uploading}
          onImage={pickImage}
          onArtifact={() => insertArtifact(editor)}
        />
      ) : (
        <div className="h-12" />
      )}
      <div className="mx-auto max-w-3xl px-1 pt-12">
        {title}
        <EditorContent editor={editor} className="mt-5" />
      </div>
      <SlashMenu controller={controller} />
      <MentionMenu controller={mentions} />
      <input
        id={fileId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        aria-label="Choose an image"
        onChange={(e) => {
          if (editor) void insertImage(editor, e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {request && (
        <EmbedArtifactDialog
          initial={request.initial}
          onClose={() => setRequest(null)}
          onSave={(a) => {
            request.save(a);
            setRequest(null);
          }}
        />
      )}
    </div>
  );
}

const PANEL_LABEL: Record<PanelKind, string> = {
  info: "Info panel",
  note: "Note panel",
  success: "Success panel",
  warning: "Warning panel",
  error: "Error panel",
};

const panelJson = (kind: PanelKind) => ({ type: "panel", attrs: { kind }, content: [{ type: "paragraph" }] });

function slashItems(insertArtifact: (e: Editor) => void, pickImage: () => void): SlashItem[] {
  const item = (id: string, label: string, hint: string, keywords: string, run: SlashItem["run"]): SlashItem => ({
    id,
    label,
    hint,
    keywords,
    run,
  });
  return [
    item("h1", "Heading 1", "Big section title", "title h1", (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run()),
    item("h2", "Heading 2", "Section title", "title h2", (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run()),
    item("h3", "Heading 3", "Small section title", "title h3", (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run()),
    item("bullet", "Bullet list", "Simple list", "ul points", (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run()),
    item("number", "Numbered list", "Steps in order", "ol steps", (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run()),
    item("check", "Action items", "Checklist with tick boxes", "todo task checklist", (e, r) =>
      e.chain().focus().deleteRange(r).toggleTaskList().run()
    ),
    item("mention", "Mention", "A teammate or an issue, or type @", "person people user task issue at", (e, r) =>
      e.chain().focus().deleteRange(r).insertContent("@").run()
    ),
    item("table", "Table", "3 columns with a header row", "grid rows columns", (e, r) =>
      e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
    ),
    ...PANELS.map((kind) =>
      item(kind, PANEL_LABEL[kind], "Coloured box that stands out", "callout box highlight", (e, r) =>
        e.chain().focus().deleteRange(r).insertContent(panelJson(kind)).run()
      )
    ),
    item("image", "Image", "Upload a picture", "photo screenshot upload", (e, r) => {
      e.chain().focus().deleteRange(r).run();
      pickImage();
    }),
    item("artifact", "Claude artifact", "Picture tile that opens on claude.ai", "embed link claude", (e, r) => {
      e.chain().focus().deleteRange(r).run();
      insertArtifact(e);
    }),
    item("quote", "Quote", "Quoted text", "blockquote", (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run()),
    item("code", "Code block", "Commands or code", "snippet pre", (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run()),
    item("divider", "Divider", "Line between sections", "hr rule line", (e, r) =>
      e.chain().focus().deleteRange(r).setHorizontalRule().run()
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Toolbar                                                              */
/* ------------------------------------------------------------------ */

function Tool({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 text-[13px] transition disabled:cursor-default disabled:opacity-35 ${
        active ? "bg-[#DBEAFE] text-[#1D4ED8]" : "text-[#3F3F46] hover:bg-[#F4F4F5]"
      }`}
    >
      {children}
    </button>
  );
}

const Gap = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-[#E4E4E7]" />;

function Toolbar({
  editor,
  uploading,
  onImage,
  onArtifact,
}: {
  editor: Editor;
  uploading: boolean;
  onImage: () => void;
  onArtifact: () => void;
}) {
  const [link, setLink] = useState<string | null>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      style: ([1, 2, 3] as const).find((level) => e.isActive("heading", { level })) ?? 0,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      bullet: e.isActive("bulletList"),
      number: e.isActive("orderedList"),
      check: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      table: e.isActive("table"),
      panel: e.isActive("panel") ? (e.getAttributes("panel").kind as PanelKind) : null,
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();

  function submitLink(e: FormEvent) {
    e.preventDefault();
    const raw = (link ?? "").trim();
    setLink(null);
    if (!raw) {
      run().extendMarkRange("link").unsetLink().run();
      return;
    }
    const href = /^(https?:|mailto:|\/)/i.test(raw) ? raw : `https://${raw}`;
    if (editor.state.selection.empty && !s.link) {
      run().insertContent({ type: "text", text: raw, marks: [{ type: "link", attrs: { href } }] }).run();
    } else {
      run().extendMarkRange("link").setLink({ href }).run();
    }
  }

  return (
    <div className="sticky top-28 z-20 -mx-4 border-b border-[#E4E4E7] bg-white px-4 sm:-mx-8 sm:px-8">
      <div role="toolbar" aria-label="Formatting" className="flex h-12 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
        <Tool label="Undo" disabled={!s.undo} onClick={() => run().undo().run()}>
          <Undo2 size={15} />
        </Tool>
        <Tool label="Redo" disabled={!s.redo} onClick={() => run().redo().run()}>
          <Redo2 size={15} />
        </Tool>
        <Gap />
        <select
          aria-label="Text style"
          value={s.style}
          onChange={(e) => {
            const level = Number(e.target.value);
            if (level) run().setHeading({ level: level as 1 | 2 | 3 }).run();
            else run().setParagraph().run();
          }}
          className="h-8 shrink-0 cursor-pointer rounded-md bg-transparent px-1.5 text-[13px] font-medium text-[#27272A] outline-none hover:bg-[#F4F4F5]"
        >
          <option value={0}>Normal text</option>
          <option value={1}>Heading 1</option>
          <option value={2}>Heading 2</option>
          <option value={3}>Heading 3</option>
        </select>
        <Gap />
        <Tool label="Bold (Ctrl+B)" active={s.bold} onClick={() => run().toggleBold().run()}>
          <Bold size={15} />
        </Tool>
        <Tool label="Italic (Ctrl+I)" active={s.italic} onClick={() => run().toggleItalic().run()}>
          <Italic size={15} />
        </Tool>
        <Tool label="Strikethrough" active={s.strike} onClick={() => run().toggleStrike().run()}>
          <Strikethrough size={15} />
        </Tool>
        <Tool label="Code" active={s.code} onClick={() => run().toggleCode().run()}>
          <Code size={15} />
        </Tool>
        <Tool label="Link" active={s.link} onClick={() => setLink((editor.getAttributes("link").href as string) ?? "")}>
          <Link2 size={15} />
        </Tool>
        <Gap />
        <Tool label="Bullet list" active={s.bullet} onClick={() => run().toggleBulletList().run()}>
          <List size={15} />
        </Tool>
        <Tool label="Numbered list" active={s.number} onClick={() => run().toggleOrderedList().run()}>
          <ListOrdered size={15} />
        </Tool>
        <Tool label="Action items" active={s.check} onClick={() => run().toggleTaskList().run()}>
          <ListChecks size={15} />
        </Tool>
        <Tool label="Quote" active={s.quote} onClick={() => run().toggleBlockquote().run()}>
          <Quote size={15} />
        </Tool>
        <Gap />
        <Tool label="Table" onClick={() => run().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
          <Table2 size={15} />
        </Tool>
        <Tool label="Info panel" onClick={() => run().insertContent(panelJson("info")).run()}>
          <Info size={15} />
        </Tool>
        <Tool label="Image" disabled={uploading} onClick={onImage}>
          <ImageIcon size={15} />
          {uploading && "Uploading…"}
        </Tool>
        <Tool label="Divider" onClick={() => run().setHorizontalRule().run()}>
          <Minus size={15} />
        </Tool>
        <Tool label="Claude artifact" onClick={onArtifact}>
          <ClaudeLogo size={15} /> <span className="hidden md:inline">Artifact</span>
        </Tool>
      </div>

      {link !== null && (
        <form onSubmit={submitLink} className="flex items-center gap-2 border-t border-[#F4F4F5] py-2">
          <input
            autoFocus
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setLink(null)}
            placeholder="Paste or type a link"
            aria-label="Link address"
            className="h-8 min-w-0 flex-1 rounded-md border border-[#E4E4E7] px-2.5 text-[16px] outline-none focus:border-[#18181B] sm:max-w-sm sm:text-[13px]"
          />
          <button type="submit" className="h-8 cursor-pointer rounded-md bg-[#18181B] px-3 text-[13px] font-medium text-white">
            {link.trim() || !s.link ? "Apply" : "Remove link"}
          </button>
        </form>
      )}

      {(s.table || s.panel) && (
        // Floats over the gap above the title, so the page doesn't jump when it comes and goes.
        <div className="absolute inset-x-0 top-full mt-px flex items-center gap-1 overflow-x-auto border-b border-[#E4E4E7] bg-white px-4 py-1 text-[12px] [scrollbar-width:none] sm:px-8">
          {s.table && (
            <>
              <Tool label="Add row" onClick={() => run().addRowAfter().run()}>+ Row</Tool>
              <Tool label="Add column" onClick={() => run().addColumnAfter().run()}>+ Column</Tool>
              <Tool label="Delete row" onClick={() => run().deleteRow().run()}>− Row</Tool>
              <Tool label="Delete column" onClick={() => run().deleteColumn().run()}>− Column</Tool>
              <Tool label="Delete table" onClick={() => run().deleteTable().run()}>
                <Trash2 size={13} /> Table
              </Tool>
            </>
          )}
          {s.panel && (
            <>
              {PANELS.map((kind) => (
                <Tool
                  key={kind}
                  label={PANEL_LABEL[kind]}
                  active={s.panel === kind}
                  onClick={() => run().updateAttributes("panel", { kind }).run()}
                >
                  <span className="h-3 w-3 rounded-full" data-panel-dot={kind} />
                  <span className="capitalize">{kind}</span>
                </Tool>
              ))}
              <Tool label="Delete panel" onClick={() => run().deleteNode("panel").run()}>
                <Trash2 size={13} />
              </Tool>
            </>
          )}
        </div>
      )}
    </div>
  );
}
