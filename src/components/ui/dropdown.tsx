"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export type DropdownOption = { value: string; label: React.ReactNode };

const defaultTriggerCls =
  "flex w-full items-center justify-between gap-2 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink hover:bg-panel-hi";

const listCls =
  "absolute left-0 right-0 z-20 rounded-md border border-line bg-panel p-1 shadow-lg outline-none";

export function Dropdown({
  value,
  options,
  onChange,
  name,
  open,
  onOpenChange,
  footer,
  title,
  maxHeight = "max-h-52",
  triggerClassName,
}: {
  value: string;
  options: DropdownOption[];
  onChange?: (value: string) => void;
  name?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  footer?: React.ReactNode;
  title?: string;
  maxHeight?: string;
  triggerClassName?: string;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [internalValue, setInternalValue] = useState(value);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [above, setAbove] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const mouseDownInsideRef = useRef(false);
  const baseId = useId();

  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;
  const isFormMode = name !== undefined;
  const current = isFormMode ? internalValue : value;

  useEffect(() => {
    if (isFormMode) setInternalValue(value);
  }, [value, isFormMode]);

  const close = useCallback(() => {
    if (isControlled) onOpenChange?.(false);
    else setInternalOpen(false);
  }, [isControlled, onOpenChange]);

  const selected = options.findIndex((o) => o.value === current);
  const label = selected >= 0 ? options[selected].label : "";

  const optionId = (i: number) => `${baseId}-opt-${i}`;

  const pick = (v: string) => {
    if (isFormMode) {
      setInternalValue(v);
      if (hiddenRef.current) {
        hiddenRef.current.value = v;
        hiddenRef.current.form?.requestSubmit();
      }
    } else {
      onChange?.(v);
    }
    close();
  };

  const move = (dir: number) =>
    setActiveIdx((i) => {
      const n = options.length;
      if (n === 0) return -1;
      const next = i + dir;
      if (next < 0) return n - 1;
      if (next >= n) return 0;
      return next;
    });

  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) close();
    };
    const onUp = () => {
      mouseDownInsideRef.current = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen, close]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const list = listRef.current;
    if (!list) return;
    list.focus();
    setAbove(list.getBoundingClientRect().bottom > window.innerHeight - 8);
    const sel = options.findIndex((o) => o.value === current);
    setActiveIdx(sel >= 0 ? sel : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    optionRefs.current[activeIdx]?.scrollIntoView({ block: "nearest" });
  }, [activeIdx]);

  const onRootBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (e.relatedTarget) {
      if (!rootRef.current?.contains(e.relatedTarget as Node)) close();
    } else if (!mouseDownInsideRef.current) {
      close();
    }
  };

  const onTriggerKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) {
        if (isControlled) onOpenChange?.(true);
        else setInternalOpen(true);
      }
    }
  };

  const onListKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Home":
        e.preventDefault();
        setActiveIdx(0);
        break;
      case "End":
        e.preventDefault();
        setActiveIdx(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (activeIdx >= 0) pick(options[activeIdx].value);
        break;
      case "Escape":
        e.preventDefault();
        close();
        triggerRef.current?.focus();
        break;
      case "Tab":
        close();
        break;
    }
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={onRootBlur}
      onMouseDownCapture={() => (mouseDownInsideRef.current = true)}
    >
      <button
        type="button"
        ref={triggerRef}
        onClick={() => (isOpen ? close() : isControlled ? onOpenChange?.(true) : setInternalOpen(true))}
        onKeyDown={onTriggerKey}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        data-tip={title}
        className={triggerClassName ?? defaultTriggerCls}
      >
        <span className="min-w-0 flex-1 text-left">{label}</span>
        <span className="shrink-0 text-[10px] text-faint" aria-hidden="true">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>
      {isFormMode && <input ref={hiddenRef} type="hidden" name={name} value={current} readOnly />}
      {isOpen && (
        <div className={`${listCls} ${above ? "bottom-full mb-1" : "top-full mt-1"}`}>
          <ul
            ref={listRef}
            role="listbox"
            tabIndex={-1}
            aria-activedescendant={activeIdx >= 0 ? optionId(activeIdx) : undefined}
            onKeyDown={onListKey}
            className={`${maxHeight} overflow-y-auto outline-none [scrollbar-gutter:stable]`}
          >
            {options.map((o, i) => (
              <li
                key={o.value}
                ref={(el) => {
                  optionRefs.current[i] = el;
                }}
                id={optionId(i)}
                role="option"
                aria-selected={i === selected}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => pick(o.value)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm text-ink ${
                  i === activeIdx ? "bg-field" : "hover:bg-field"
                }`}
              >
                {o.label}
              </li>
            ))}
          </ul>
          {footer && <div className="border-t border-line p-1">{footer}</div>}
        </div>
      )}
    </div>
  );
}