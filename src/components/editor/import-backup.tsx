"use client";

import { withBasePath } from "@/lib/base-path";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type DiffRow = {
  slug?: string;
  name?: string;
  action: "add" | "update" | "skip";
  changes?: { field: string; old: string; next: string }[];
};

type DiffReport = {
  schemaVersion: number;
  exportedAt: string;
  tribeConversions: { species: string; old: string; next: string }[];
  summary: {
    cards: { add: number; update: number; skip: number };
    features: { add: number; update: number; skip: number };
    families: { add: number; update: number; skip: number };
    species: { add: number; update: number; skip: number };
  };
  cards: DiffRow[];
  features: DiffRow[];
  families: DiffRow[];
  species: DiffRow[];
};

type Phase = "idle" | "pick" | "diffing" | "review" | "applying" | "done" | "error";

type CheckpointMeta = { name: string; createdAt: string; size: number; reason: string };

const actionBadge: Record<string, string> = {
  add: "bg-emerald-900/60 text-emerald-300",
  update: "bg-amber-900/60 text-amber-200",
  skip: "bg-panel-hi text-mute",
};

const actionLabel: Record<string, string> = {
  add: "Add",
  update: "Update",
  skip: "Keep local copy",
};

const truncate = (v: string, n = 80) => (v.length > n ? v.slice(0, n) + "…" : v);

export default function ImportBackup() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [fileName, setFileName] = useState("");
  const [report, setReport] = useState<DiffReport | null>(null);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<File | null>(null);
  const checkpointRef = useRef<string | null>(null);
  const [checkpoints, setCheckpoints] = useState<CheckpointMeta[] | null>(null);

  const start = () => {
    setPhase("pick");
    setError("");
    void loadCheckpoints();
  };

  const loadCheckpoints = async () => {
    if (checkpoints) return;
    try {
      const res = await fetch(withBasePath("/api/backup/list"));
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't load checkpoints");
      setCheckpoints(data.checkpoints);
    } catch (e) {
      setCheckpoints([]);
      setError(e instanceof Error ? e.message : "Couldn't load checkpoints");
    }
  };

  const onCheckpoint = async (name: string) => {
    checkpointRef.current = name;
    setFileName(name);
    setPhase("diffing");
    setError("");
    const body = new FormData();
    body.append("checkpoint", name);
    try {
      const res = await fetch(withBasePath("/api/import/backup/diff"), { method: "POST", body });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't read the checkpoint");
      setReport(data.report);
      setPhase("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the checkpoint");
      setPhase("error");
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    fileRef.current = file;
    checkpointRef.current = null;
    setFileName(file.name);
    setPhase("diffing");
    setError("");
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch(withBasePath("/api/import/backup/diff"), { method: "POST", body });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Couldn't read the backup file");
      setReport(data.report);
      setPhase("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the backup file");
      setPhase("error");
    }
  };

  const confirm = async () => {
    const file = fileRef.current;
    if (!file && !checkpointRef.current) return;
    setPhase("applying");
    setError("");
    const body = new FormData();
    if (file) body.append("file", file);
    else body.append("checkpoint", checkpointRef.current!);
    try {
      const res = await fetch(withBasePath("/api/import/backup/apply"), { method: "POST", body });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error ?? "Import failed");
      const c = data.counts;
      const imported = c.add + c.update;
      setApplied(
        `Imported ${imported} ${imported === 1 ? "record" : "records"}. ${c.add} added, ${c.update} updated, ${c.skip} skipped.`,
      );
      setPhase("done");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
      setPhase("error");
    }
  };

  const close = () => {
    setPhase("idle");
    setReport(null);
    setError("");
    setApplied("");
    setCheckpoints(null);
    setDragOver(false);
    checkpointRef.current = null;
    fileRef.current = null;
  };

  const sum = report?.summary;
  const touched =
    report &&
    (sum!.cards.add + sum!.cards.update + sum!.features.add + sum!.features.update +
      sum!.families.add + sum!.families.update + sum!.species.add + sum!.species.update);

  return (
    <>
      <button
        type="button"
        onClick={start}
        className="rounded-md border border-line bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-panel-hi"
      >
        Import backup
      </button>
      {phase !== "idle" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={(e) => {
            if (phase === "review" || phase === "applying") return;
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-line bg-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-semibold">Import backup</h2>
              <button type="button" onClick={close} className="text-sm text-mute hover:text-ink">
                Close
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {phase === "pick" && (
                <div className="space-y-6">
                  <div>
                    <div
                      data-dropzone="backup"
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={(e) => {
                        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                        e.preventDefault();
                        setDragOver(false);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        onFile(e.dataTransfer.files?.[0]);
                      }}
                      className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-10 text-center transition ${
                        dragOver ? "border-line-strong bg-panel-hi" : "border-line"
                      }`}
                    >
                      <p className="text-sm font-medium text-ink">Drop a backup file here</p>
                      <p className="text-xs text-mute">
                        A full backup from another machine, including its version history.
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-sm font-medium text-ink">Saved checkpoints</h3>
                    {checkpoints === null ? (
                      <p className="text-sm text-mute">Loading…</p>
                    ) : checkpoints.length === 0 ? (
                      <p className="text-sm text-mute">No checkpoints yet. Use Save checkpoint next to New card.</p>
                    ) : (
                      <ul className="divide-y divide-line rounded-md border border-line">
                        {checkpoints.map((cp) => (
                          <li key={cp.name} className="flex items-center justify-between gap-3 px-3 py-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm text-ink">
                                {new Date(cp.createdAt).toLocaleString()}{" "}
                                <span className="text-mute">
                                  ({cp.reason === "manual" ? "manual" : "automatic"}, {cp.size} KB)
                                </span>
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onCheckpoint(cp.name)}
                              className="shrink-0 rounded-md border border-line px-3 py-1 text-xs font-medium text-ink hover:bg-panel-hi"
                            >
                              Restore
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {phase === "diffing" && <p className="text-sm text-mute">Reading {fileName}…</p>}

              {phase === "review" && report && (
                <>
                  {report.tribeConversions.length > 0 && (
                    <div className="mb-4 rounded-md border border-line p-3 text-sm">
                      <p className="font-medium">Legacy classifications will be converted to tribes.</p>
                      <p className="mt-1 text-xs text-mute">Historical card snapshots retain their original contents. Newer local species records are kept.</p>
                      <ul className="mt-2 space-y-1 text-xs">
                        {report.tribeConversions.map(change => <li key={change.species}>{change.species}: {change.old} → {change.next}</li>)}
                      </ul>
                    </div>
                  )}
                  <div className="mb-3 rounded-md border border-amber-900/60 bg-amber-900/30 px-3 py-2 text-sm text-amber-200">
                    This backup will change <b>{touched}</b> records across cards, features, species, and tribes.
                    Local copies are kept when their saved date is the same or newer. Cards missing from this
                    backup stay in the database.
                  </div>

                  <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-md border border-line bg-panel-hi px-3 py-2">
                      Cards: <b>{sum!.cards.add}</b> new, <b>{sum!.cards.update}</b> updated,{" "}
                      <b>{sum!.cards.skip}</b> skipped
                    </div>
                    <div className="rounded-md border border-line bg-panel-hi px-3 py-2">
                      Features: <b>{sum!.features.add}</b> new, <b>{sum!.features.update}</b> updated,{" "}
                      <b>{sum!.features.skip}</b> skipped
                    </div>
                    <div className="rounded-md border border-line bg-panel-hi px-3 py-2">
                      Species: <b>{sum!.species.add}</b> new, <b>{sum!.species.update}</b> updated
                    </div>
                    <div className="rounded-md border border-line bg-panel-hi px-3 py-2">
                      Tribes: <b>{sum!.families.add}</b> new, <b>{sum!.families.update}</b> updated
                    </div>
                  </div>

                  {report.cards.length > 0 && (
                    <table className="mb-4 w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-line text-mute">
                          <th className="py-1.5 pr-2">Card</th>
                          <th className="py-1.5">Action</th>
                          <th className="py-1.5">Changes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.cards.map((c) => (
                          <tr key={c.slug} className="border-b border-line align-top">
                            <td className="py-1.5 pr-2 font-medium">{c.name}</td>
                            <td className="py-1.5">
                              <span className={`rounded px-1.5 py-0.5 text-[10px] ${actionBadge[c.action]}`}>
                                {actionLabel[c.action]}
                              </span>
                            </td>
                            <td className="py-1.5 text-mute">
                              {c.changes && c.changes.length > 0 ? (
                                <ul className="space-y-0.5">
                                  {c.changes.map((ch) => (
                                    <li key={ch.field}>
                                      <span className="text-ink">{ch.field}</span>:{" "}
                                      <span className="line-through opacity-70">{truncate(ch.old)}</span> →{" "}
                                      <span>{truncate(ch.next)}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <span className="opacity-60">
                                  {c.action === "update" ? "only timestamps changed" : "No field changes"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  <div className="mb-4 space-y-1 text-xs text-mute">
                    <p>
                      <b className="text-ink">Features:</b>{" "}
                      {report.features
                        .filter((f) => f.action !== "skip")
                        .map((f) => `${f.name} (${actionLabel[f.action]})`)
                        .join(", ") || "none"}
                    </p>
                    <p>
                      <b className="text-ink">Species:</b>{" "}
                      {report.species
                        .filter((s) => s.action !== "skip")
                        .map((s) => `${s.name} (${actionLabel[s.action]})`)
                        .join(", ") || "none"}
                    </p>
                    <p>
                      <b className="text-ink">Tribes:</b>{" "}
                      {report.families
                        .filter((f) => f.action !== "skip")
                        .map((f) => `${f.name} (${actionLabel[f.action]})`)
                        .join(", ") || "none"}
                    </p>
                  </div>
                </>
              )}

              {phase === "applying" && <p className="text-sm text-mute">Applying {fileName}…</p>}

              {phase === "done" && <p className="text-sm text-ink">{applied}</p>}

              {phase === "error" && (
                <div className="rounded-md border border-red-900/60 bg-red-900/30 px-3 py-2 text-sm text-red-200">
                  {error}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
              {phase === "pick" && (
                <button
                  type="button"
                  onClick={close}
                  className="rounded-md border border-line px-4 py-2 text-sm text-mute hover:text-ink"
                >
                  Close
                </button>
              )}
              {phase === "review" && (
                <>
                  <button
                    type="button"
                    onClick={close}
                    className="rounded-md border border-line px-4 py-2 text-sm text-mute hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirm}
                    className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-white"
                  >
                    Import {touched} {touched === 1 ? "record" : "records"}
                  </button>
                </>
              )}
              {(phase === "done" || phase === "error") && (
                <button
                  type="button"
                  onClick={close}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:bg-white"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
