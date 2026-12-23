"use client";

import { ArrowUpRight, ImagePlus, X } from "lucide-react";
import { type ClipboardEvent, type DragEvent, type FormEvent, useEffect, useRef, useState } from "react";
import { ClaudeLogo } from "@/components/client/claude-logo";

/*
 * Claude artifacts in Docs pages. claude.ai refuses to be framed by other sites (its
 * Content-Security-Policy allows only claude.ai itself as a frame ancestor), and its link preview is the
 * same generic image for every artifact. So an artifact shows here as a tile: a thumbnail someone saved
 * when embedding it (a screenshot), its title, and a click that opens it on claude.ai in a new tab.
 *
 * In the page text it stays one Markdown line:
 *   [Title](https://claude.ai/artifact/ID "thumb:asset_…")   (the thumb part is optional)
 */

const ARTIFACT_URL = /^https:\/\/(?:claude\.ai\/(?:artifact|public\/artifacts)\/|claude\.site\/artifacts\/)[A-Za-z0-9_-]+\/?(?:[?#][^\s)"]*)?$/;
const LINE = /^\[([^\]]+)\]\((\S+?)(?:\s+"thumb:([A-Za-z0-9_]+)")?\)$/;

export function isArtifactUrl(url: string): boolean {
  return ARTIFACT_URL.test(url.trim());
}

export type Artifact = { url: string; title: string | null; thumb: string | null };

/** A line that is only an artifact link: "[Title](url)", "[Title](url "thumb:id")", "<url>" or a bare url. */
export function parseArtifactLine(line: string): Artifact | null {
  const t = line.trim();
  const md = t.match(LINE);
  if (md && isArtifactUrl(md[2])) return { url: md[2], title: md[1].trim(), thumb: md[3] ?? null };
  const bare = t.replace(/^<(.+)>$/, "$1");
  if (isArtifactUrl(bare)) return { url: bare, title: null, thumb: null };
  return null;
}

/** The Markdown line for an artifact. */
export function artifactLine(a: Artifact): string {
  const title = (a.title || "Claude artifact").replace(/[[\]]/g, "");
  return `[${title}](${a.url}${a.thumb ? ` "thumb:${a.thumb}"` : ""})`;
}

const thumbSrc = (assetId: string) => `/api/docs?asset=${encodeURIComponent(assetId)}`;

export function ArtifactTile({ artifact, localThumb }: { artifact: Artifact; localThumb?: string }) {
  const { url, title } = artifact;
  const src = localThumb ?? (artifact.thumb ? thumbSrc(artifact.thumb) : null);
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="Opens on claude.ai in a new tab"
      className="group/art block overflow-hidden rounded-xl border border-[#E4E4E7] bg-white transition hover:border-[#D97757]/60 hover:shadow-[0_8px_28px_-12px_rgba(217,119,87,0.5)]"
    >
      <span className="relative block aspect-[16/10] overflow-hidden border-b border-[#E4E4E7] bg-[#FBF1EC]">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, auth-checked image; next/image can't proxy it
          <img
            src={src}
            alt={title ? `Preview of ${title}` : "Artifact preview"}
            loading="lazy"
            className="h-full w-full object-cover object-top transition duration-300 group-hover/art:scale-[1.02]"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#A1574A]">
            <ClaudeLogo size={40} />
            <span className="text-[12px] font-medium">No preview saved</span>
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-[#09090B]/0 opacity-0 transition group-hover/art:bg-[#09090B]/35 group-hover/art:opacity-100">
          <span className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3.5 text-[13px] font-semibold text-[#09090B] shadow">
            Open in Claude <ArrowUpRight size={14} />
          </span>
        </span>
      </span>
      <span className="flex items-center gap-3 px-4 py-3">
        <ClaudeLogo size={18} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-[#09090B]">{title || "Claude artifact"}</span>
          <span className="block truncate text-[12px] text-[#71717A]">claude.ai · opens in a new tab</span>
        </span>
        <ArrowUpRight size={16} className="shrink-0 text-[#71717A] transition group-hover/art:text-[#09090B]" />
      </span>
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Embed dialog                                                         */
/* ------------------------------------------------------------------ */

/** Shrinks an image to at most 1280px wide as JPEG, small enough to store. `crop` keeps only the top of tall screenshots. */
async function shrinkImage(file: Blob, crop: boolean): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / bitmap.width, crop ? 1 : 4000 / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(crop ? Math.min(bitmap.height * scale, canvas.width * 1.25) : bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't read that image");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, bitmap.width * scale, bitmap.height * scale);
  bitmap.close();
  for (const q of [0.85, 0.72, 0.6, 0.45]) {
    const url = canvas.toDataURL("image/jpeg", q);
    if (url.length * 0.75 < 650_000) return url;
  }
  throw new Error("That image is too large");
}

/** Saves a shrunk image and returns its id. */
async function uploadDataUrl(dataUrl: string): Promise<string> {
  const res = await fetch("/api/docs", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "uploadAsset", dataUrl }),
  });
  const json = (await res.json().catch(() => ({}))) as { assetId?: string; error?: string };
  if (!res.ok || !json.assetId) throw new Error(json.error || "Couldn't save the image");
  return json.assetId;
}

/** Uploads a picture for the page text and returns the address to show it from. */
export async function uploadDocImage(file: Blob): Promise<string> {
  return thumbSrc(await uploadDataUrl(await shrinkImage(file, false)));
}

export function EmbedArtifactDialog({
  initial,
  onClose,
  onSave,
}: {
  initial?: Artifact;
  onClose: () => void;
  onSave: (artifact: Artifact) => void;
}) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [savedThumb, setSavedThumb] = useState(initial?.thumb ?? null);
  const [thumb, setThumb] = useState<string | null>(null); // data URL, uploaded on insert
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const clean = url.trim();
  const valid = isArtifactUrl(clean);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function takeImage(file: Blob | null | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    setError("");
    try {
      setThumb(await shrinkImage(file, true));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  function onPaste(e: ClipboardEvent) {
    const item = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"));
    if (item) {
      e.preventDefault();
      void takeImage(item.getAsFile());
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    void takeImage(e.dataTransfer.files[0]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError("");
    try {
      onSave({ url: clean, title: title.trim() || null, thumb: thumb ? await uploadDataUrl(thumb) : savedThumb });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const field =
    "h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-[16px] text-[#09090B] outline-none transition placeholder:text-[#A1A1AA] focus:border-[#18181B] sm:text-[14px]";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#09090B]/40 backdrop-blur-[2px]" onClick={onClose} />
      <form
        onSubmit={submit}
        onPaste={onPaste}
        role="dialog"
        aria-modal="true"
        aria-label="Claude artifact"
        className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-2xl"
        data-lenis-prevent
      >
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <ClaudeLogo size={16} /> Claude artifact
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#71717A] hover:bg-[#F4F4F5]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Artifact link</span>
            <input
              autoFocus
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://claude.ai/artifact/…"
              className={field}
            />
            {clean && !valid && (
              <span className="mt-1 block text-xs text-[#B91C1C]">Paste a link that starts with https://claude.ai/artifact/</span>
            )}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="e.g. Pricing calculator"
              className={field}
            />
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#52525B]">Thumbnail</span>
            {thumb || savedThumb ? (
              <div className="flex items-center gap-2 text-xs text-[#52525B]">
                <span className="flex-1">Screenshot added. It shows on the tile below.</span>
                <button type="button" onClick={() => fileRef.current?.click()} className="cursor-pointer font-medium underline">
                  Replace
                </button>
                <button type="button" onClick={() => {
                    setThumb(null);
                    setSavedThumb(null);
                  }} className="cursor-pointer font-medium underline">
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                className="flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#D4D4D8] bg-[#FAFAFA] px-4 py-5 text-center text-[13px] text-[#52525B] transition hover:border-[#A1A1AA] hover:bg-white"
              >
                <ImagePlus size={18} className="text-[#71717A]" />
                <span>
                  <b className="font-semibold text-[#09090B]">Paste a screenshot</b> (Ctrl+V), drop an image, or click to choose
                </span>
                <span className="text-xs text-[#71717A]">Open the artifact, take a screenshot, then paste it here</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void takeImage(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          {valid && (
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[#52525B]">How it will look</span>
              <ArtifactTile artifact={{ url: clean, title: title.trim() || null, thumb: savedThumb }} localThumb={thumb ?? undefined} />
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-[#B91C1C]">
              {error}
            </p>
          )}
          <p className="text-xs text-[#71717A]">
            Clicking the tile opens the artifact on claude.ai in a new tab, so share it with your readers there first.
          </p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-[#E4E4E7] bg-white px-3 text-[13px] font-medium text-[#27272A] hover:bg-[#F4F4F5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!valid || busy}
            className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-[#18181B] px-3.5 text-[13px] font-medium text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Saving…" : initial ? "Update" : "Add to page"}
          </button>
        </div>
      </form>
    </div>
  );
}
