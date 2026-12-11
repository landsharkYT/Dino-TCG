"use client";

import { useEffect, useId, useRef, useState } from "react";

export type DropdownOption = { value: string; label: React.ReactNode; searchText?: string };

const defaultTriggerCls =
  "flex w-full items-center justify-between gap-2 rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink hover:bg-panel-hi";
const listCls = "absolute left-0 right-0 z-20 rounded-md border border-line bg-panel p-1 shadow-lg outline-none";
const optionText = (option: DropdownOption) => option.searchText ??
  (typeof option.label === "string" || typeof option.label === "number" ? String(option.label) : option.value);

export function Dropdown({
  value, options, onChange, name, open, onOpenChange, footer, title, ariaLabel,
  id, ariaInvalid, ariaDescribedBy, maxHeight = "max-h-52", triggerClassName,
}: {
  value: string;
  options: DropdownOption[];
  onChange?: (value: string) => void;
  name?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  footer?: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  id?: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  maxHeight?: string;
  triggerClassName?: string;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [selection, setSelection] = useState({ incoming: value, value });
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [above, setAbove] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const suppressOpen = useRef(false);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const isOpen = open ?? internalOpen;
  if (name !== undefined && selection.incoming !== value) {
    setSelection({ incoming: value, value });
  }
  const current = name !== undefined && selection.incoming === value ? selection.value : value;
  const selected = options.find((option) => option.value === current);
  const selectedText = selected ? optionText(selected) : "";
  const filtered = options.filter((option) => optionText(option).toLowerCase().includes(query.trim().toLowerCase()));
  const active = filtered.length ? Math.min(activeIdx, filtered.length - 1) : -1;
  const optionId = (index: number) => `${baseId}-opt-${index}`;

  const setOpen = (next: boolean) => {
    if (open !== undefined) onOpenChange?.(next);
    else setInternalOpen(next);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const focusInput = () => {
    suppressOpen.current = true;
    inputRef.current?.focus();
    suppressOpen.current = false;
  };
  const openMenu = () => {
    if (isOpen || suppressOpen.current) return;
    setQuery("");
    const index = options.findIndex((option) => option.value === current);
    setActiveIdx(Math.max(0, index));
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      const height = Math.min(options.length * 36, 208) + (footer ? 100 : 8);
      setAbove(below < height && rect.top > below);
    }
    setOpen(true);
  };
  const pick = (option: DropdownOption) => {
    close();
    if (name !== undefined) {
      setSelection({ incoming: value, value: option.value });
      if (hiddenRef.current) {
        hiddenRef.current.value = option.value;
        hiddenRef.current.form?.requestSubmit();
      }
    } else onChange?.(option.value);
    focusInput();
  };

  useEffect(() => {
    if (isOpen && active >= 0) optionRefs.current[active]?.scrollIntoView({ block: "nearest" });
  }, [active, isOpen, query]);

  const onKey = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) openMenu();
      else if (filtered.length) setActiveIdx((active + (event.key === "ArrowDown" ? 1 : -1) + filtered.length) % filtered.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!isOpen) openMenu();
      else if (active >= 0) pick(filtered[active]);
    } else if (isOpen && !query && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      setActiveIdx(event.key === "Home" ? 0 : Math.max(0, filtered.length - 1));
    } else if (event.key === "Tab" && !footer) close();
  };

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) {
          event.preventDefault();
          event.stopPropagation();
          close();
          focusInput();
        }
      }}
    >
      <div className={`${triggerClassName ?? defaultTriggerCls} relative flex items-center gap-2 ${ariaInvalid ? "focus-within:border-red-400" : "focus-within:border-line-strong"}`} data-tip={title}>
        <input
          id={id}
          ref={inputRef}
          role="combobox"
          aria-label={ariaLabel ?? title}
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && active >= 0 ? optionId(active) : undefined}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          autoComplete="off"
          spellCheck={false}
          value={isOpen ? query : selectedText}
          placeholder={isOpen ? selectedText || "Search options" : "Choose an option"}
          onFocus={openMenu}
          onClick={openMenu}
          onKeyDown={onKey}
          onChange={(event) => {
            if (!isOpen) openMenu();
            setQuery(event.target.value);
            setActiveIdx(0);
          }}
          className={`relative z-10 w-full min-w-0 flex-1 bg-transparent text-left outline-none placeholder:text-mute ${isOpen ? "text-ink" : "text-transparent caret-transparent"}`}
        />
        {!isOpen && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2.5 right-8 flex min-w-0 items-center overflow-hidden text-left">{selected?.label}</span>}
        <button
          type="button"
          tabIndex={-1}
          aria-label={isOpen ? "Close options" : "Show options"}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (isOpen) close();
            else { openMenu(); focusInput(); }
          }}
          className="relative z-20 shrink-0 text-[10px] text-faint"
        >
          <span aria-hidden="true">{isOpen ? "▲" : "▼"}</span>
        </button>
      </div>
      {name !== undefined && <input ref={hiddenRef} type="hidden" name={name} value={current} readOnly />}
      {isOpen && (
        <div className={`${listCls} ${above ? "bottom-full mb-1" : "top-full mt-1"}`}>
          <ul id={listId} role="listbox" aria-label={ariaLabel ?? title ?? "Options"} className={`${maxHeight} overflow-y-auto [scrollbar-gutter:stable]`}>
            {filtered.map((option, index) => (
              <li
                key={option.value}
                ref={(element) => { optionRefs.current[index] = element; }}
                id={optionId(index)}
                role="option"
                aria-selected={option.value === current}
                onMouseEnter={() => setActiveIdx(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={(event) => { event.preventDefault(); pick(option); }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm text-ink ${index === active ? "bg-field" : "hover:bg-field"}`}
              >{option.label}</li>
            ))}
            {filtered.length === 0 && <li role="presentation" className="px-2 py-3 text-sm text-mute">No matches.</li>}
          </ul>
          {footer && <div className="border-t border-line p-1">{footer}</div>}
        </div>
      )}
    </div>
  );
}
