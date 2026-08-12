"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { createFeature } from "@/db/actions";
import { FEATURE_GROUPS, FEATURE_KINDS } from "@/lib/schemas";

const inputCls =
  "w-full rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim()
    .replace(/\s+/g, "-");

export function FeatureForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<(typeof FEATURE_KINDS)[number]>("keyword");
  const [group, setGroup] = useState<string>("");
  const [aliases, setAliases] = useState("");
  const [behaviorText, setBehaviorText] = useState("");
  const [valueSupported, setValueSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    setError(null);
    const result = await createFeature({
      slug: slugify(name),
      name,
      kind,
      group: (FEATURE_GROUPS as readonly string[]).includes(group) ? group : null,
      aliases: aliases
        .split(",")
        .map((a) => a.trim())
        .filter(Boolean),
      behaviorText: behaviorText || null,
      valueSupported,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setName("");
    setBehaviorText("");
    setAliases("");
    setGroup("");
    router.refresh();
  };

  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-mute">
          Name
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-mute">
          Kind
          <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as never)}>
            {FEATURE_KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-mute">
          Exclusivity group
          <select className={inputCls} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">None</option>
            {FEATURE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-mute">
          Aliases (comma-separated)
          <input className={inputCls} value={aliases} onChange={(e) => setAliases(e.target.value)} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-mute">
        Canonical rules text
        <textarea className={`${inputCls} min-h-16 resize-y`} value={behaviorText} onChange={(e) => setBehaviorText(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={valueSupported} onChange={(e) => setValueSupported(e.target.checked)} className="accent-ink" />
        Takes a numeric value (e.g. Venomous 3)
      </label>
      <button
        onClick={submit}
        disabled={saving || !name.trim()}
        className="rounded-md bg-[#d7dbe0] px-4 py-1.5 text-sm font-semibold text-[#1d2126] hover:bg-white disabled:opacity-50"
      >
        {saving ? "Saving…" : "Add feature"}
      </button>
    </div>
  );
}