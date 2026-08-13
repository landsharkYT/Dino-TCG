"use client";

import { useEffect, useRef, useState } from "react";

const HEX_RE = /^#[0-9a-f]{6}$/i;

export function ColorPickerButton({
  value,
  presets,
  onSelect,
}: {
  value: string;
  presets: string[];
  onSelect: (hex: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || "");
  const [invalid, setInvalid] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(value), [value]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const commit = (hex: string) => {
    const h = hex.trim();
    if (!HEX_RE.test(h)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setOpen(false);
    if (h.toLowerCase() !== value) onSelect(h.toLowerCase());
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Custom color"
        className="h-7 w-7 rounded-full border-2 border-line-strong"
        style={{ background: value || "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
      />
      {open && (
        <div role="group" aria-label="Color picker" className="absolute left-0 top-full z-20 mt-1 w-max rounded-md border border-line bg-panel p-2 shadow-lg">
          <div className="grid grid-cols-6 gap-1">
            {presets.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setInvalid(false);
                  commit(hex);
                }}
                aria-label={`Color ${hex}`}
                className={`h-6 w-6 rounded-full border-2 ${value === hex ? "border-white" : "border-transparent"}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commit(draft);
            }}
            className="mt-2"
          >
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (invalid) setInvalid(false);
              }}
              placeholder="#rrggbb"
              spellCheck={false}
              aria-label="Custom color hex"
              className={`w-full rounded border bg-field px-2 py-1 font-mono text-xs text-ink placeholder-faint focus:outline-none ${
                invalid ? "border-danger" : "border-line focus:border-line-strong"
              }`}
            />
          </form>
        </div>
      )}
    </div>
  );
}