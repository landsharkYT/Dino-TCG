"use client";

import { useEffect, useRef, useState } from "react";

import { clearArt, setArtUrl, uploadArt } from "@/db/actions";

export type CropBox = { x: number; y: number; w: number; h: number };

const FRAME_ASPECT = 1.7;

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function CropUploader({
  slug,
  artUrl,
  crop,
  onChange,
}: {
  slug: string | null;
  artUrl: string | null;
  crop: CropBox | null;
  onChange: (artUrl: string | null, crop: CropBox | null, size: { w: number; h: number } | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ mode: "draw" | "move"; startX: number; startY: number; box: CropBox } | null>(null);

  const recordSize = () => {
    const img = imgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const s = { w: img.naturalWidth, h: img.naturalHeight };
    setNat(s);
    onChange(artUrl, crop ?? { x: 0, y: 0, w: 1, h: 1 }, s);
  };

  useEffect(() => {
    recordSize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artUrl]);

  const toNorm = (dispX: number, dispY: number, size: { w: number; h: number }): { x: number; y: number } => {
    if (!nat) return { x: 0, y: 0 };
    const scale = Math.max(size.w / nat.w, size.h / nat.h);
    const offX = (size.w - nat.w * scale) / 2;
    const offY = (size.h - nat.h * scale) / 2;
    return {
      x: clamp((dispX - offX) / scale / nat.w, 0, 1),
      y: clamp((dispY - offY) / scale / nat.h, 0, 1),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!artUrl || !nat) return;
    const rect = boxRef.current!.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const p = toNorm(px, py, { w: rect.width, h: rect.height });
    const movable = crop && crop.w < 0.98 && crop.h < 0.98;
    if (movable && p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h) {
      drag.current = { mode: "move", startX: px, startY: py, box: crop };
    } else {
      drag.current = { mode: "draw", startX: px, startY: py, box: { x: p.x, y: p.y, w: 0, h: 0 } };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || !nat) return;
    const rect = boxRef.current!.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (d.mode === "move") {
      const dx = (px - d.startX) / rect.width;
      const dy = (py - d.startY) / rect.height;
      const box = {
        x: clamp(d.box.x + dx, 0, 1 - d.box.w),
        y: clamp(d.box.y + dy, 0, 1 - d.box.h),
        w: d.box.w,
        h: d.box.h,
      };
      onChange(artUrl, box, nat);
      return;
    }

    const p = toNorm(px, py, { w: rect.width, h: rect.height });
    let w = clamp(p.x - d.box.x, 0.05, 1 - d.box.x);
    let h = w / FRAME_ASPECT;
    h = Math.min(h, 1 - d.box.y);
    w = h * FRAME_ASPECT;
    onChange(artUrl, { x: d.box.x, y: d.box.y, w, h }, nat);
  };

  const onPointerUp = () => {
    drag.current = null;
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.append("file", file);
    const result = await uploadArt(slug, fd);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChange(result.artUrl ?? null, { x: 0, y: 0, w: 1, h: 1 }, nat);
  };

  const onUrl = async () => {
    const url = urlDraft.trim();
    if (!/^https?:\/\//i.test(url)) {
      setError("Enter an http(s) image URL");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await setArtUrl(slug, url);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChange(url, { x: 0, y: 0, w: 1, h: 1 }, nat);
  };

  return (
    <div>
      <div className="flex items-center gap-2">
        <label className="cursor-pointer rounded-md border border-line bg-panel-hi px-3 py-1.5 text-sm text-ink hover:bg-panel-hi">
          {busy ? "Uploading…" : artUrl ? "Replace art" : "Upload art"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={busy}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
        </label>
        {artUrl && (
          <button
            type="button"
            onClick={async () => {
              await clearArt(slug ?? "__none__");
              onChange(null, null, null);
            }}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:bg-panel-hi"
          >
            Remove art
          </button>
        )}
        {artUrl && (
          <button
            type="button"
            onClick={() => onChange(artUrl, { x: 0, y: 0, w: 1, h: 1 }, nat)}
            className="rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:bg-panel-hi"
          >
            Reset crop
          </button>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <input
          type="url"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void onUrl();
            }
          }}
          placeholder="…or paste an image URL (https://…)"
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
          <p className="mb-1 text-xs text-mute">Drag to frame the art (cropped to the card frame)</p>
          <div
            ref={boxRef}
            style={{ aspectRatio: String(FRAME_ASPECT) }}
            className="relative w-full cursor-crosshair touch-none select-none overflow-hidden rounded-lg border border-line bg-black"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={artUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
              onLoad={recordSize}
            />
            {crop && (
              <div
                className="absolute border-2 border-white/80 bg-white/10"
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}