"use client";

import { useSyncExternalStore } from "react";

export const ZOOM_LEVELS = [
  { label: "100%", name: "Small", minWidth: 180, cols: "grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-5" },
  { label: "125%", name: "Medium", minWidth: 230, cols: "grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" },
  { label: "175%", name: "Large", minWidth: 290, cols: "grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3" },
  { label: "250%", name: "Extra large", minWidth: 360, cols: "grid-cols-1 gap-3 sm:grid-cols-2" },
];

function subscribeZoom(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("dinotcg-card-size", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("dinotcg-card-size", onChange);
  };
}

export function useCardZoom(storageKey: string, initial = 2) {
  const raw = useSyncExternalStore(subscribeZoom, () => localStorage.getItem(storageKey), () => null);
  const saved = raw === null ? initial : Number(raw);
  const zoom = Number.isInteger(saved) && saved >= 0 && saved < ZOOM_LEVELS.length ? saved : initial;
  function change(delta: number) {
    localStorage.setItem(storageKey, String(Math.min(ZOOM_LEVELS.length - 1, Math.max(0, zoom + delta))));
    window.dispatchEvent(new Event("dinotcg-card-size"));
  }
  return {
    zoom,
    level: ZOOM_LEVELS[zoom],
    zoomOut: () => change(-1),
    zoomIn: () => change(1),
  };
}

export function CardZoomBar({
  label,
  level,
  onOut,
  onIn,
  densityNames = false,
}: {
  label: string;
  level: number;
  onOut: () => void;
  onIn: () => void;
  densityNames?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        {densityNames && <span className="mr-1 text-xs text-mute">{label}</span>}
        <button
          type="button"
          onClick={onOut}
          disabled={level === 0}
          aria-label="Make cards smaller"
          className="h-7 w-7 rounded border border-line text-sm text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
        >
          −
        </button>
        <span className={`${densityNames ? "w-20" : "w-12"} text-center text-xs font-semibold text-ink`}>{densityNames ? ZOOM_LEVELS[level].name : ZOOM_LEVELS[level].label}</span>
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
      {!densityNames && <span className="text-[10px] uppercase tracking-wider text-faint">{label}</span>}
    </div>
  );
}
