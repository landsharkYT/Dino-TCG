"use client";

export function Checkbox({
  checked,
  onChange,
  label,
  trailing,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <label
      className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-field"
      onClick={() => onChange(!checked)}
    >
      <span
        role="checkbox"
        aria-checked={checked}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            onChange(!checked);
          }
        }}
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
          checked ? "border-primary bg-primary text-primary-ink" : "border-line-strong text-transparent"
        }`}
      >
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path
            d="M1.5 5.5 L4 8 L8.5 2.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="min-w-0 flex-1 text-ink">{label}</span>
      {trailing && (
        <span className="shrink-0" onClick={(e) => e.stopPropagation()}>
          {trailing}
        </span>
      )}
    </label>
  );
}