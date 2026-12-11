"use client";

import { Disclosure } from "@/components/ui/disclosure";
import type { SavedCardVersion } from "@/db/actions";

export function CardVersionHistory({ versions }: { versions: SavedCardVersion[] }) {
  if (!versions.length) return null;
  return <div className="mt-10 border-t border-line pt-6">
    <h2 className="mb-3 text-base font-semibold text-ink">Version history ({versions.length})</h2>
    <div className="divide-y divide-line">{versions.map(version => <Disclosure key={version.versionNumber} className="py-1" summary={<span className="text-sm text-ink">
      <span className="font-semibold">v{version.versionNumber}</span>
      <span className="ml-2 text-xs text-mute">{version.trigger === "status_transition" ? "status change" : "manual save"}</span>
      {version.note && <span className="ml-2 text-mute">{version.note}</span>}
      <span className="ml-2 text-xs text-faint">{version.createdAt.toLocaleString("en-US", { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit", timeZone:"UTC" })} UTC</span>
    </span>}><pre className="mt-2 max-h-64 overflow-auto rounded bg-field p-3 text-xs text-mute">{JSON.stringify(version.data, null, 2)}</pre></Disclosure>)}</div>
  </div>;
}
