"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const descriptions = [
  { status: "draft", text: "Hidden from public card lists." },
  { status: "playtest", text: "Public. Marked for testing." },
  { status: "final", text: "Public. Marked complete." },
];

export function HelpTooltip({ text, label, children = "?", className = "" }: {
  text: string;
  label: string;
  children?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; above: boolean } | null>(null);

  const show = () => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(240, window.innerWidth - 16);
    const above = rect.top > 80;
    setPosition({
      left: Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 8)),
      top: above ? rect.top - 8 : rect.bottom + 8,
      above,
    });
  };

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !trigger.current?.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position]);

  return <>
    <button ref={trigger} type="button" aria-label={`${label}: ${text}`} aria-describedby={position ? id : undefined}
      className={className || "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-xs text-mute hover:text-ink"}
      onPointerEnter={show} onPointerLeave={() => setPosition(null)} onFocus={show} onBlur={() => setPosition(null)} onClick={show}>
      {children}
    </button>
    {position && createPortal(<span id={id} role="tooltip"
      className="fixed z-[100] w-60 max-w-[calc(100vw-1rem)] rounded border border-line-strong bg-field px-3 py-2 text-xs font-normal text-ink shadow-lg"
      style={{ left: position.left, top: position.top, transform: position.above ? "translateY(-100%)" : undefined }}>
      {text}
    </span>, document.body)}
  </>;
}

export function StatusHelp({ status, badgeClassName }: { status: string; badgeClassName?: string }) {
  const description = descriptions.find(item => item.status === status);
  if (!description) return null;
  return <HelpTooltip label={`${status} status`} text={description.text} className={badgeClassName}>
    {badgeClassName ? status : "?"}
  </HelpTooltip>;
}
