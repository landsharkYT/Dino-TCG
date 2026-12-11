"use client";

import { withBasePath } from "@/lib/base-path";

import { useState } from "react";

type State = "idle" | "saving" | "saved" | "no-changes" | "error";

export default function CheckpointButton() {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  const save = async () => {
    setState("saving");
    try {
      const res = await fetch(withBasePath("/api/backup/checkpoint"), { method: "POST" });
      const data = await res.json();
      if (res.status === 409 || data.error === "no_changes") {
        setState("no-changes");
      } else if (!res.ok || !data.ok) {
        setState("error");
        setMessage(data.error ?? "Could not save checkpoint");
      } else {
        setState("saved");
        setMessage(`${data.cards} cards`);
        setTimeout(() => setState("idle"), 3000);
      }
    } catch {
      setState("error");
      setMessage("Could not save checkpoint");
    }
  };

  const label =
    state === "saving"
      ? "Saving…"
      : state === "saved"
        ? `Saved checkpoint (${message})`
        : state === "no-changes"
          ? "No changes to save"
          : state === "error"
            ? message
            : "Save checkpoint";

  return (
    <button
      type="button"
      onClick={save}
      disabled={state === "saving" || state === "saved"}
      data-tip={state === "no-changes" ? "No changes since the last checkpoint" : undefined}
      className={`rounded-md border px-4 py-2 text-sm font-medium ${
        state === "no-changes"
          ? "cursor-not-allowed border-line bg-panel text-mute opacity-70"
          : "border-line bg-panel text-ink hover:bg-panel-hi"
      }`}
    >
      {label}
    </button>
  );
}
