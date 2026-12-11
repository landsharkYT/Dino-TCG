"use client";
import { useState } from "react";
import { BASE_PATH } from "@/lib/base-path";
import { LARGE_SHARE, shareURL, type SharedDeck } from "@/lib/deck-sharing";
export function ShareLinkButton({ deck }: { deck: SharedDeck }) {
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  return (
    <div className="mt-4">
      <button
        type="button"
        className="w-full rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-ink"
        onClick={async () => {
          setMessage("");
          setManual("");
          let link: string;
          try {
            link = shareURL(location.origin, BASE_PATH, deck);
          } catch (error) {
            setMessage(
              error instanceof Error && error.message === LARGE_SHARE
                ? LARGE_SHARE
                : "This share link is invalid or incomplete.",
            );
            return;
          }
          try {
            await navigator.clipboard.writeText(link);
            setMessage("Share link copied.");
          } catch {
            setManual(link);
            setMessage(
              "Could not copy the link. Copy it from the field below.",
            );
          }
        }}
      >
        Copy share link
      </button>
      {message && (
        <p role="status" className="mt-2 text-sm">
          {message}
        </p>
      )}
      {manual && (
        <label className="mt-2 block text-sm">
          Share link
          <input
            readOnly
            value={manual}
            onFocus={(event) => event.target.select()}
            className="mt-1 w-full border border-line bg-field p-2"
          />
        </label>
      )}
    </div>
  );
}
