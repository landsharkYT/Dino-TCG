"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FaceFeature } from "./card-face";

const TIP_MAX_WIDTH = 280;
const GAP = 10;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Feature tooltip: the portal explaining a keyword/trait token on a card face.
 * Anchored to the token's live screen rect, flips above/below the anchor,
 * clamped to the viewport, with an arrow pointing at the anchor center.
 * Distinct from the CSS `data-tip` Tooltip (see CONTEXT.md).
 */
export function FeatureTip({
  feature,
  anchor,
  id,
  pinned,
  onDismiss,
}: {
  feature: FaceFeature;
  anchor: DOMRect;
  id?: string;
  pinned?: boolean;
  onDismiss?: () => void;
}) {
  const [pos, setPos] = useState<{ top: number; left: number; place: "above" | "below" } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth || TIP_MAX_WIDTH;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cx = anchor.left + anchor.width / 2;
    const left = clamp(cx - w / 2, GAP, vw - w - GAP);
    const above = anchor.top - h - GAP;
    const place: "above" | "below" = above >= GAP ? "above" : "below";
    const top = place === "above" ? above : anchor.bottom + GAP;
    setPos({ top, left, place });
  }, [anchor]);

  const kindLabel = feature.kind === "trait" ? "Trait" : feature.kind === "both" ? "Keyword · Trait" : "Keyword";

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="feature-tip"
      style={pos ? { top: pos.top, left: pos.left, maxWidth: TIP_MAX_WIDTH } : { top: -9999, left: -9999, maxWidth: TIP_MAX_WIDTH }}
    >
      <div
        className={`feature-tip-arrow ${pos?.place === "below" ? "feature-tip-arrow-below" : "feature-tip-arrow-above"}`}
      />
      <div className="feature-tip-head">
        <span className="feature-tip-name">
          {feature.name}
          {feature.value != null ? <span className="feature-tip-value">{feature.value}</span> : null}
        </span>
        <span className="feature-tip-kind">{kindLabel}</span>
        {feature.group ? <span className="feature-tip-group">{feature.group}</span> : null}
      </div>
      {feature.behaviorText ? (
        <div className="feature-tip-body">{feature.behaviorText}</div>
      ) : (
        <div className="feature-tip-body feature-tip-body-empty">No description yet.</div>
      )}
      {pinned ? (
        <button type="button" className="feature-tip-close" onClick={onDismiss} aria-label="Close">
          ✕
        </button>
      ) : null}
    </div>,
    document.body,
  );
}