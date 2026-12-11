"use client";

import { useRef, useState } from "react";

export function ResizableTextarea({
  minHeight = 96,
  maxHeight = 600,
  className,
  ...props
}: {
  minHeight?: number;
  maxHeight?: number;
} & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startH: number } | null>(null);

  const onGripDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const ta = ref.current;
    if (!ta) return;
    e.preventDefault();
    drag.current = { startY: e.clientY, startH: ta.getBoundingClientRect().height };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onGripMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    e.preventDefault();
    const h = Math.min(maxHeight, Math.max(minHeight, drag.current.startH + (e.clientY - drag.current.startY)));
    setHeight(h);
  };

  const onGripEnd = () => {
    drag.current = null;
  };

  return (
    <div className="group relative">
      <textarea ref={ref} {...props} className={`${className ?? ""} resize-none`} style={height ? { height } : undefined} />
      <button
        type="button"
        aria-label="Resize text area"
        data-resize-grip
        onPointerDown={onGripDown}
        onPointerMove={onGripMove}
        onPointerUp={onGripEnd}
        onPointerCancel={onGripEnd}
        className="absolute bottom-0 right-1 flex h-4 w-4 cursor-ns-resize items-center justify-center rounded-sm text-faint opacity-0 transition-opacity hover:text-mute group-hover:opacity-100"
      >
        <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
          <path
            d="M0 9 L9 0 M0 5 L5 9 M4 0 L9 4"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
