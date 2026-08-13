"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteCard, duplicateCard } from "@/db/actions";

export function EditorRowActions({ slug, name }: { slug: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const onDuplicate = () => {
    startTransition(async () => {
      const result = await duplicateCard(slug);
      if (result.ok && result.slug) router.push(`/editor/${result.slug}`);
      router.refresh();
    });
  };

  const onDelete = () => {
    startTransition(async () => {
      const result = await deleteCard(slug);
      router.refresh();
      if (result.ok) {
        const url = new URL(window.location.href);
        if (url.pathname === `/editor/${slug}`) router.push("/editor");
      }
    });
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onDuplicate}
        disabled={pending}
        data-tip={`Duplicate ${name}`}
        aria-label={`Duplicate ${name}`}
        className="rounded border border-line px-2 py-1 text-xs text-mute hover:bg-white/5 hover:text-ink disabled:opacity-30"
      >
        Duplicate
      </button>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={pending}
        data-tip={`Delete ${name}`}
        aria-label={`Delete ${name}`}
        className="rounded border border-line px-2 py-1 text-xs text-mute hover:bg-red-950/40 hover:text-red-300 disabled:opacity-30"
      >
        Delete
      </button>
      <ConfirmDialog
        open={confirming}
        title="Delete card"
        message={
          <>
            Delete <span className="font-semibold text-ink">“{name}”</span>? This can't be undone.
          </>
        }
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDelete();
        }}
      />
    </div>
  );
}
