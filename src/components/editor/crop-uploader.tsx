"use client";

import { withBasePath } from "@/lib/base-path";

import { useEffect, useRef, useState } from "react";

import type { DraftArtwork } from "@/lib/editor-draft";
import { setArtUrl, uploadArt } from "@/db/actions";

export type CropBox = { x: number; y: number; w: number; h: number };

type PxBox = { x: number; y: number; w: number; h: number };
type PxPoint = { x: number; y: number };

const MOVE_THRESHOLD = 6;
const MAX_ZOOM = 4;
const HANDLE_HIT = 12;
const HANDLE = 10;
const MAX_SURFACE_H = 560;

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function CropUploader({
  sessionId,
  resetToken,
  artUrl,
  crop,
  onPreview,
  onCommit,
  onMetadata,
  onBusyChange,
  artWindow,
}: {
  sessionId: string;
  resetToken: number;
  artUrl: string | null;
  crop: CropBox | null;
  onPreview: (art: DraftArtwork | null) => void;
  onCommit: (art: DraftArtwork, label: string) => void;
  onMetadata: (art: DraftArtwork) => void;
  onBusyChange: (busy: boolean) => void;
  artWindow: { w: number; h: number };
}) {
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [imageInfo, setImageInfo] = useState<{ url: string | null; size: { w: number; h: number } } | null>(null);
  const nat = imageInfo?.url === artUrl ? imageInfo?.size ?? null : null;
  const pending = useRef<DraftArtwork | null>(null);
  const [hover, setHover] = useState<"move" | "nw" | "ne" | "sw" | "se" | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{
    mode: "draw" | "move" | "trim";
    corner: "nw" | "ne" | "sw" | "se";
    anchor: PxPoint;
    start: PxPoint;
    startDisp: PxPoint;
    committed: PxBox;
    active: boolean;
  } | null>(null);

  const aspect = artWindow.w / artWindow.h;

  const containMax = (sw: number, sh: number): CropBox => {
    const w = Math.min(sw, sh * aspect);
    const h = w / aspect;
    return { x: (sw - w) / 2 / sw, y: (sh - h) / 2 / sh, w: w / sw, h: h / sh };
  };

  const cropToPx = (c: CropBox): PxBox => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    return { x: c.x * sw, y: c.y * sh, w: c.w * sw, h: c.h * sh };
  };

  const pxToCrop = (b: PxBox): CropBox => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    return { x: b.x / sw, y: b.y / sh, w: b.w / sw, h: b.h / sh };
  };

  const view = (): { vx0: number; vy0: number; vw: number; vh: number } => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    const vw = Math.min(sw, sh * aspect);
    const vh = vw / aspect;
    return { vx0: (sw - vw) / 2, vy0: (sh - vh) / 2, vw, vh };
  };

  const fitBox = (c: CropBox): PxBox => {
    const b = cropToPx(c);
    const { vw } = view();
    const w = Math.min(b.w, vw);
    const h = w / aspect;
    const cx = clamp(b.x + b.w / 2, w / 2, Math.max(w / 2, (nat?.w ?? 1) - w / 2));
    const cy = clamp(b.y + b.h / 2, h / 2, Math.max(h / 2, (nat?.h ?? 1) - h / 2));
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  };

  const floorW = () => (nat ? Math.min((nat.w ?? 1), artWindow.w / MAX_ZOOM) : 0);

  const dispToPx = (dispX: number, dispY: number, rect: { width: number; height: number }): PxPoint => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    const scale = Math.max(rect.width / sw, rect.height / sh);
    return {
      x: (dispX - (rect.width - sw * scale) / 2) / scale,
      y: (dispY - (rect.height - sh * scale) / 2) / scale,
    };
  };

  const viewPoint = (c: PxPoint, rect: { width: number; height: number }) => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    return { x: (c.x / sw) * rect.width, y: (c.y / sh) * rect.height };
  };

  const solve = (anchor: PxPoint, ptr: PxPoint): PxBox => {
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    const dx = ptr.x - anchor.x;
    const dy = ptr.y - anchor.y;
    let w = Math.abs(dx);
    let h = Math.abs(dy);
    if (w / aspect >= h) {
      h = w / aspect;
    } else {
      w = h * aspect;
    }
    const availX = dx >= 0 ? sw - anchor.x : anchor.x;
    const availY = dy >= 0 ? sh - anchor.y : anchor.y;
    w = Math.min(w, availX);
    h = Math.min(h, availY);
    w = Math.min(w, h * aspect);
    h = Math.min(h, w / aspect);
    w = Math.max(w, Math.min(floorW(), availX));
    if (w / aspect > availY) {
      w = availY * aspect;
    }
    h = w / aspect;
    return {
      x: dx >= 0 ? anchor.x : anchor.x - w,
      y: dy >= 0 ? anchor.y : anchor.y - h,
      w,
      h,
    };
  };

  const commit = (b: PxBox) => {
    if (!nat) return;
    pending.current = { url: artUrl, crop: pxToCrop(b), size: nat };
    onPreview(pending.current);
  };

  const cancelDrag = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    pending.current = null;
    onPreview(null);
  };

  const cancelDragRef = useRef<() => void>(() => {});
  useEffect(() => {
    cancelDragRef.current = cancelDrag;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancelDragRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => { drag.current = null; pending.current = null; }, [resetToken, artUrl]);

  const recordSize = () => {
    const img = imgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const s = { w: img.naturalWidth, h: img.naturalHeight };
    setImageInfo({ url: artUrl, size: s });
    onMetadata({ url: artUrl, crop: crop ?? containMax(s.w, s.h), size: s });
  };

  useEffect(() => {
    recordSize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artUrl, artWindow.w, artWindow.h]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!artUrl || !nat) return;
    const rect = surfaceRef.current!.getBoundingClientRect();
    const p = dispToPx(e.clientX - rect.left, e.clientY - rect.top, rect);
    const dispX = e.clientX - rect.left;
    const dispY = e.clientY - rect.top;
    const box = fitBox(crop ?? containMax(nat.w, nat.h));
    const corners: Record<string, PxPoint> = {
      nw: { x: box.x, y: box.y },
      ne: { x: box.x + box.w, y: box.y },
      sw: { x: box.x, y: box.y + box.h },
      se: { x: box.x + box.w, y: box.y + box.h },
    };
    const opposite: Record<string, PxPoint> = {
      nw: { x: box.x + box.w, y: box.y + box.h },
      ne: { x: box.x, y: box.y + box.h },
      sw: { x: box.x + box.w, y: box.y },
      se: { x: box.x, y: box.y },
    };
    let corner: "nw" | "ne" | "sw" | "se" | null = null;
    for (const k of ["nw", "ne", "sw", "se"] as const) {
      const v = viewPoint(corners[k], rect);
      if (Math.hypot(dispX - v.x, dispY - v.y) <= HANDLE_HIT) {
        corner = k;
        break;
      }
    }
    if (corner) {
      drag.current = {
        mode: "trim",
        corner,
        anchor: opposite[corner],
        start: p,
        startDisp: { x: dispX, y: dispY },
        committed: box,
        active: false,
      };
    } else if (p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h) {
      drag.current = { mode: "move", corner: "se", anchor: box, start: p, startDisp: { x: dispX, y: dispY }, committed: box, active: false };
    } else {
      drag.current = { mode: "draw", corner: "se", anchor: p, start: p, startDisp: { x: dispX, y: dispY }, committed: box, active: false };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = surfaceRef.current!.getBoundingClientRect();
    const p = dispToPx(e.clientX - rect.left, e.clientY - rect.top, rect);
    const d = drag.current;
    if (!d) {
      if (!artUrl || !nat) return;
      const box = fitBox(crop ?? containMax(nat.w, nat.h));
      const dispX = e.clientX - rect.left;
      const dispY = e.clientY - rect.top;
      const onCorner = (c: PxPoint) => {
        const v = viewPoint(c, rect);
        return Math.hypot(dispX - v.x, dispY - v.y) <= HANDLE_HIT;
      };
      let zone: "move" | "nw" | "ne" | "sw" | "se" | null = null;
      if (onCorner({ x: box.x, y: box.y })) zone = "nw";
      else if (onCorner({ x: box.x + box.w, y: box.y })) zone = "ne";
      else if (onCorner({ x: box.x, y: box.y + box.h })) zone = "sw";
      else if (onCorner({ x: box.x + box.w, y: box.y + box.h })) zone = "se";
      else if (p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h) zone = "move";
      setHover(zone);
      return;
    }
    const rect2 = surfaceRef.current!.getBoundingClientRect();
    const pp = dispToPx(e.clientX - rect2.left, e.clientY - rect2.top, rect2);
    if (!d.active) {
      const dist = Math.hypot(e.clientX - rect.left - d.startDisp.x, e.clientY - rect.top - d.startDisp.y);
      if (dist < MOVE_THRESHOLD) return;
      d.active = true;
    }
    const sw = nat?.w ?? 1;
    const sh = nat?.h ?? 1;
    if (d.mode === "move") {
      const b = d.committed;
      commit({
        x: clamp(b.x + pp.x - d.start.x, 0, sw - b.w),
        y: clamp(b.y + pp.y - d.start.y, 0, sh - b.h),
        w: b.w,
        h: b.h,
      });
    } else {
      const b = solve(d.anchor, pp);
      commit(b);
    }
  };

  const endDrag = () => {
    if (pending.current) onCommit(pending.current, "Reframe artwork");
    drag.current = null; pending.current = null;
  };

  const prepare = async (load: () => ReturnType<typeof uploadArt>, label: string) => {
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      const result = await load();
      if (!result.ok) { setError(result.error); return; }
      onCommit({ url: result.artUrl ?? null, crop: null, size: null }, label);
    } catch {
      setError("Could not load this artwork. Please try again.");
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    return prepare(() => uploadArt(sessionId, fd), "Replace artwork");
  };

  const onUrl = () => {
    const url = urlDraft.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError("Enter an image URL starting with http:// or https://");
      return;
    }
    return prepare(() => setArtUrl(url), "Use artwork URL");
  };

  const fitted = artUrl && nat ? fitBox(crop ?? containMax(nat.w, nat.h)) : null;
  const sw = nat?.w ?? 1;
  const sh = nat?.h ?? 1;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <div
          data-dropzone="art"
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragOver(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
            e.preventDefault();
            setDragOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!busy) onFile(e.dataTransfer.files?.[0]);
          }}
          onPaste={(e) => {
            const f = e.clipboardData?.files?.[0];
            if (f && (f.type === "image/png" || f.type === "image/jpeg" || f.type === "image/webp") && !busy) {
              e.preventDefault();
              void onFile(f);
            }
          }}
          className={`cursor-pointer rounded-md border border-dashed px-3 py-1.5 text-sm transition ${
            busy
              ? "border-line text-mute"
              : dragOver
                ? "border-line-strong bg-panel-hi text-ink"
                : "border-line bg-panel-hi text-ink hover:bg-panel-hi"
          }`}
        >
          {busy ? "Uploading…" : artUrl ? "Drop to replace artwork" : "Drop artwork here"}
        </div>
        {artUrl && (
          <button
            type="button"
            onClick={() => onCommit({ url: null, crop: null, size: null }, "Remove artwork")}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:bg-panel-hi"
          >
            Remove art
          </button>
        )}
        {artUrl && (
          <button
            type="button"
            onClick={() => onCommit({ url: artUrl, crop: nat ? containMax(nat.w, nat.h) : null, size: nat }, "Reset crop")}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:bg-panel-hi"
          >
            Reset crop
          </button>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          data-editor-transient
          type="url"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void onUrl();
            }
          }}
          placeholder="Paste an image URL"
          className="w-full rounded-md border border-line bg-panel-hi px-3 py-1.5 text-sm text-ink placeholder:text-mute"
        />
        <button
          type="button"
          onClick={() => void onUrl()}
          disabled={busy}
          className="shrink-0 rounded-md border border-line bg-panel-hi px-3 py-1.5 text-sm text-ink hover:bg-panel-hi disabled:opacity-50"
        >
          Use URL
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {artUrl && (
        <div className="mt-3">
          <p className="mb-1 text-xs text-mute">Drag outside the frame to reframe. Drag a corner to crop. Drag inside to move.</p>
          <div
            ref={surfaceRef}
            style={{
              aspectRatio: String(nat ? nat.w / nat.h : aspect),
              width: `min(100%, ${(MAX_SURFACE_H * (nat ? nat.w / nat.h : aspect)).toFixed(1)}px)`,
              marginInline: "auto",
            }}
            className={`relative w-full select-none touch-none overflow-hidden rounded-lg border border-line bg-black ${
              hover ? (hover === "move" ? "cursor-grab" : hover === "nw" || hover === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize") : "cursor-crosshair"
            }`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={cancelDrag}
            onPointerLeave={() => setHover(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={withBasePath(artUrl)}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
              onLoad={recordSize}
            />
            {fitted && (
              <>
                <div
                  className="absolute bg-black/60"
                  style={{ left: 0, top: 0, width: "100%", height: `${(fitted.y / (nat?.h ?? 1)) * 100}%` }}
                />
                <div
                  className="absolute bg-black/60"
                  style={{ left: 0, bottom: 0, width: "100%", height: `${((nat?.h ?? 1) - (fitted.y + fitted.h)) / (nat?.h ?? 1) * 100}%` }}
                />
                <div
                  className="absolute bg-black/60"
                  style={{ left: 0, top: `${(fitted.y / (nat?.h ?? 1)) * 100}%`, width: `${(fitted.x / (nat?.w ?? 1)) * 100}%`, height: `${(fitted.h / (nat?.h ?? 1)) * 100}%` }}
                />
                <div
                  className="absolute bg-black/60"
                  style={{ right: 0, top: `${(fitted.y / (nat?.h ?? 1)) * 100}%`, width: `${((nat?.w ?? 1) - (fitted.x + fitted.w)) / (nat?.w ?? 1) * 100}%`, height: `${(fitted.h / (nat?.h ?? 1)) * 100}%` }}
                />
                <div
                  className="absolute border-2 border-white"
                  style={{
                    left: `${(fitted.x / sw) * 100}%`,
                    top: `${(fitted.y / sh) * 100}%`,
                    width: `${(fitted.w / sw) * 100}%`,
                    height: `${(fitted.h / sh) * 100}%`,
                  }}
                />
                {(
                  [
                    ["nw", `${(fitted.x / sw) * 100}%`, `${(fitted.y / sh) * 100}%`],
                    ["ne", `${((fitted.x + fitted.w) / sw) * 100}%`, `${(fitted.y / sh) * 100}%`],
                    ["sw", `${(fitted.x / sw) * 100}%`, `${((fitted.y + fitted.h) / sh) * 100}%`],
                    ["se", `${((fitted.x + fitted.w) / sw) * 100}%`, `${((fitted.y + fitted.h) / sh) * 100}%`],
                  ] as const
                ).map(([k, l, t]) => (
                  <div
                    key={k}
                    className="absolute border-[1.5px] border-[#1d2126] bg-white"
                    style={{
                      left: l,
                      top: t,
                      width: HANDLE,
                      height: HANDLE,
                      transform: "translate(-50%, -50%)",
                    }}
                  />
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
