"use client";

import { useEffect, useRef, useState } from "react";
import { currentValue, recordEdit, startHistory, travelHistory } from "@/lib/editor-history";
import type { DraftArtwork, EditorDraft } from "@/lib/editor-draft";
import { withBasePath } from "@/lib/base-path";

export function useEditorHistory(initial: EditorDraft) {
  const [history, setHistory] = useState(() => startHistory(initial));
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState<string | null>(null);
  const expiresAt = useRef(0);
  const group = useRef(0);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draft = currentValue(history);
  const urls = [...new Set(history.entries.flatMap((entry) => entry.value.art.url ? [entry.value.art.url] : []))];
  const urlKey = JSON.stringify(urls);

  const protect = async () => {
    const response = await fetch(withBasePath("/api/editor-session"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "protect", sessionId, urls }),
    });
    if (!response.ok) throw new Error(response.status === 503 ? "The database is busy. The card was not sent and your draft is still here. Wait a moment, then try again." : "Could not preserve artwork history. The card was not sent and your draft is still here.");
    const result: unknown = await response.json();
    if (typeof result !== "object" || result === null || !("expiresAt" in result) || typeof result.expiresAt !== "number") throw new Error("Could not preserve artwork history.");
    expiresAt.current = result.expiresAt;
  };

  useEffect(() => {
    const protectCurrent = () => {
      if (expiresAt.current && expiresAt.current <= Date.now()) {
        expiresAt.current = 0;
        setHistory(current => startHistory(currentValue(current)));
        setNotice("Undo history was cleared after an extended inactive session.");
      }
      void fetch(withBasePath("/api/editor-session"), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "protect", sessionId, urls: JSON.parse(urlKey) }),
      }).then(async (response) => {
        if (!response.ok) return;
        const result: unknown = await response.json();
        if (typeof result === "object" && result !== null && "expiresAt" in result && typeof result.expiresAt === "number") expiresAt.current = result.expiresAt;
      }).catch(() => {});
    };
    protectCurrent();
    const interval = window.setInterval(protectCurrent, 60_000);
    const visible = () => { if (document.visibilityState === "visible") protectCurrent(); };
    document.addEventListener("visibilitychange", visible);
    return () => { clearInterval(interval); document.removeEventListener("visibilitychange", visible); };
  }, [sessionId, urlKey]);

  useEffect(() => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    const release = () => {
      navigator.sendBeacon(withBasePath("/api/editor-session"), new Blob([JSON.stringify({ action: "release", sessionId })], { type: "application/json" }));
    };
    const resume = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setHistory((current) => startHistory(currentValue(current)));
      setSessionId(crypto.randomUUID());
    };
    window.addEventListener("pagehide", release);
    window.addEventListener("pageshow", resume);
    return () => { window.removeEventListener("pagehide", release); window.removeEventListener("pageshow", resume); releaseTimer.current = setTimeout(release, 0); };
  }, [sessionId]);

  const change = (update: (value: EditorDraft) => EditorDraft, label: string, field?: string) => {
    const key = field ? `${field}:${group.current}` : null;
    setHistory((current) => recordEdit(current, update(currentValue(current)), label, key));
  };
  const travel = (cursor: number) => {
    group.current++;
    if (expiresAt.current && expiresAt.current <= Date.now()) {
      setHistory((current) => startHistory(currentValue(current)));
      setNotice("Undo history was cleared after an extended inactive session.");
      void protect().catch(() => {});
      return;
    }
    setHistory((current) => travelHistory(current, cursor));
  };
  const metadata = (art: DraftArtwork) => {
    setHistory(current => {
      let changed = false;
      const entries = current.entries.map(entry => {
        if (entry.value.art.url !== art.url) return entry;
        const next = { ...entry.value.art, crop: entry.value.art.crop ?? art.crop, size: art.size };
        if (JSON.stringify(next) === JSON.stringify(entry.value.art)) return entry;
        changed = true;
        return { ...entry, value: { ...entry.value, art: next } };
      });
      return changed ? { ...current, entries } : current;
    });
  };
  return { draft, history, sessionId, notice, change, metadata, protect, breakGroup: () => { group.current++; }, travel };
}
