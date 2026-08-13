"use client";

import { useEffect, useState } from "react";

export const ZOOM_LEVELS = [
  { label: "100%", cols: "grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-5" },
  { label: "125%", cols: "grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" },
  { label: "175%", cols: "grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" },
  { label: "250%", cols: "grid-cols-1 gap-3 sm:grid-cols-2" },
];

export function useCardZoom(storageKey: string, initial = 2) {
  const [zoom, setZoom] = useState(initial);

  useEffect(() => {
    const raw = localStorage.getItem(storageKey);
    if (raw != null) {
      const savedZoom = Number(raw);
      if (Number.isInteger(savedZoom) && savedZoom >= 0 && savedZoom < ZOOM_LEVELS.length) {
        setZoom(savedZoom);
      }
    }
  }, [storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey, String(zoom));
  }, [zoom, storageKey]);

  return {
    zoom,
    setZoom,
    level: ZOOM_LEVELS[zoom],
    zoomOut: () => setZoom((z) => Math.max(0, z - 1)),
    zoomIn: () => setZoom((z) => Math.min(ZOOM_LEVELS.length - 1, z + 1)),
  };
}

export function CardZoomBar({
  label,
  level,
  onOut,
  onIn,
}: {
  label: string;
  level: number;
  onOut: () => void;
  onIn: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onOut}
          disabled={level === 0}
          aria-label="Make cards smaller"
          className="h-7 w-7 rounded border border-line text-sm text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
        >
          −
        </button>
        <span className="w-12 text-center text-xs font-semibold text-ink">{ZOOM_LEVELS[level].label}</span>
        <button
          type="button"
          onClick={onIn}
          disabled={level === ZOOM_LEVELS.length - 1}
          aria-label="Make cards bigger"
          className="h-7 w-7 rounded border border-line text-sm text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
        >
          +
        </button>
      </div>
      <span className="text-[10px] uppercase tracking-wider text-faint">{label}</span>
    </div>
  );
}
