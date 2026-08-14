"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FeatureTip } from "./feature-tip";

export type FaceFeature = {
  slug?: string;
  name: string;
  value?: number | null;
  kind?: string;
  group?: string | null;
  behaviorText?: string | null;
};

export type FaceDinosaur = {
  hp: number;
  atk: number;
  def: number;
  size: number;
  speciesName?: string;
  familyName?: string;
};

export type CardFace = {
  name: string;
  biomassCost: number;
  cardType: string;
  rulesText?: string | null;
  flavorText?: string | null;
  artUrl?: string | null;
  artCrop?: { x: number; y: number; w: number; h: number } | null;
  artSize?: { w: number; h: number } | null;
  features?: FaceFeature[];
  dinosaur?: FaceDinosaur | null;
  color?: string | null;
};

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const v = parseInt(hex.slice(1), 16);
  const r = ((v >> 16) & 255) / 255;
  const g = ((v >> 8) & 255) / 255;
  const b = (v & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, l: l * 100 };
}

const hsl = (h: number, s: number, l: number) => `hsl(${h.toFixed(1)} ${s.toFixed(1)}% ${l.toFixed(1)}%)`;

/** Derive the frame palette from a freely chosen accent color. */
function frameFromHex(hex: string): { bg: string; border: string; title: string; text: string } {
  const { h, s } = hexToHsl(hex);
  return {
    bg: hsl(h, Math.min(s, 60), 13),
    border: hsl(h, Math.min(s, 70) + 6, 48),
    title: hsl(h, 30, 94),
    text: hsl(h, 18, 88),
  };
}

export const FRAME_PRESETS: string[] = [
  "#2f7d4f",
  "#b98a2f",
  "#2f7d93",
  "#7a4fb0",
  "#8a4f3f",
];

const FRAME: Record<string, { bg: string; border: string; title: string; text: string }> = {
  dinosaur: { bg: "#123724", border: "#2f7d4f", title: "#e8f5ec", text: "#e2efe6" },
  instant: { bg: "#3a2c10", border: "#b98a2f", title: "#fdf3e0", text: "#f6ead2" },
  adaptation: { bg: "#12323c", border: "#2f7d93", title: "#e3f5fa", text: "#dbeef4" },
  phenomenon: { bg: "#2c1a3f", border: "#7a4fb0", title: "#f2eafa", text: "#e9dff5" },
};

/** Rough character-width estimator for SVG text wrapping (avg 0.52em/char). */
function wrapText(text: string, maxWidth: number, fontSize: number): string[] {
  const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * 0.52)));
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (candidate.length > maxChars && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    if (para === "") lines.push("");
  }
  return lines;
}

export type FaceVariant = "standard" | "full";
export type HoloKind = "foil" | "gold" | "reverse";

export type HoloSheen = {
  tone: "foil" | "gold";
  band: { x: number; y: number };
  alpha: number;
  ring?: boolean;
};

const FOIL_REFLECT_STOPS: [number, [string, number]][] = [
  [0, ["#78c8ff", 0.5]],
  [1.2, ["#78c8ff", 0.42]],
  [4, ["#a0ffd2", 0]],
  [22, ["#78c8ff", 0.1]],
  [40, ["#78c8ff", 0.55]],
  [52, ["#ffbef0", 0.55]],
  [68, ["#a0ffd2", 0.32]],
  [82, ["#a0ffd2", 0.08]],
  [96, ["#a0ffd2", 0]],
  [98.4, ["#a0ffd2", 0.3]],
  [100, ["#78c8ff", 0.5]],
];
const GOLD_REFLECT_STOPS: [number, [string, number]][] = [
  [0, ["#ffdc96", 0.65]],
  [1.2, ["#ffdc96", 0.5]],
  [4, ["#d6a448", 0]],
  [22, ["#ffd78c", 0.12]],
  [40, ["#ffdc96", 0.8]],
  [52, ["#fff5c8", 0.6]],
  [68, ["#d6a448", 0.35]],
  [82, ["#d6a448", 0.1]],
  [96, ["#d6a448", 0]],
  [98.4, ["#d6a448", 0.35]],
  [100, ["#ffdc96", 0.55]],
];
const REVERSE_REFLECT_STOPS: [number, [string, number]][] = [
  [0, ["#9fd8ff", 0.55]],
  [1.2, ["#9fd8ff", 0.45]],
  [4, ["#c8f0ff", 0]],
  [22, ["#9fd8ff", 0.12]],
  [40, ["#eafcff", 0.4]],
  [52, ["#c8e8ff", 0.4]],
  [68, ["#9fd8ff", 0.25]],
  [82, ["#9fd8ff", 0.1]],
  [96, ["#c8f0ff", 0]],
  [98.4, ["#c8f0ff", 0.3]],
  [100, ["#9fd8ff", 0.5]],
];

const gradientStops = (stops: [number, [string, number]][]) =>
  stops.map(([off, [color, alpha]]) => (
    <stop key={off} offset={`${off}%`} stopColor={color} stopOpacity={alpha} />
  ));

/**
 * SVG face renderer. One raster, painted in a fixed order:
 * holo etch (parallax plane) -> frame -> art -> print -> the finish laminate
 * on top (one static rect masked to the frame silhouette; the reflective
 * glint slides via the gradient's gradientTransform, never the rect).
 * variant "full" (Full art frame): art bleeds edge-to-edge with dark
 * text-backing strips; no frame gradient, no frame mask.
 */
export function FaceLayer({
  card,
  className,
  uid = "2d",
  decorative = false,
  variant = "standard",
  holo = null,
  holoSheen = null,
  holoOffset = null,
  backOffset = null,
  featureTips = false,
  tipIdPrefix = "face-tip",
  onFeatureActivate,
  onFeaturePin,
  onFeatureDeactivate,
  activeFeatureSlug = null,
}: {
  card: CardFace;
  className?: string;
  uid?: string;
  decorative?: boolean;
  variant?: FaceVariant;
  holo?: HoloKind | null;
  holoSheen?: HoloSheen | null;
  holoOffset?: { x: number; y: number } | null;
  backOffset?: { x: number; y: number } | null;
  featureTips?: boolean;
  tipIdPrefix?: string;
  onFeatureActivate?: (feature: FaceFeature, el: SVGElement) => void;
  onFeaturePin?: (feature: FaceFeature, el: SVGElement) => void;
  onFeatureDeactivate?: () => void;
  activeFeatureSlug?: string | null;
}) {
  const frame = card.color ? frameFromHex(card.color) : FRAME[card.cardType] ?? FRAME.instant;
  const W = 750;
  const H = 1050;
  const pad = 28;
  const innerW = W - pad * 2;

  const hasDino = card.cardType === "dinosaur" && card.dinosaur;
  const speciesLine = card.dinosaur?.speciesName
    ? `${card.dinosaur.speciesName}${card.dinosaur.familyName ? ` · ${card.dinosaur.familyName}` : ""}`
    : "";

  const fullArt = variant === "full" && !!card.artUrl;
  const bodyTop = 172;
  const artH = hasDino ? 380 : 420;
  const textGap = 58;

  const artRect = fullArt
    ? { x: 6, y: 6, w: W - 12, h: H - 12, rx: 28 }
    : { x: pad, y: bodyTop, w: innerW, h: artH, rx: 14 };

  /** Natural size of the art source. Persisted for new cards; inferred for legacy ones: a designer crops
 *  within a rect-aspect box, so the stored crop fractions encode the image aspect (a = rectAspect * h / w). */
const artSource = (
  size: { w: number; h: number } | null | undefined,
  crop: { x: number; y: number; w: number; h: number } | null | undefined,
  rectAspect: number,
): { w: number; h: number } => {
  if (size) return size;
  let inferred = null;
  if (crop && crop.w > 0 && crop.h > 0) {
    const a = rectAspect * (crop.h / crop.w);
    if (Number.isFinite(a) && a > 0.05 && a < 20) inferred = a;
  }
  return { w: inferred ?? rectAspect, h: 1 };
};

const artSrc = artSource(card.artSize, card.artCrop, artRect.w / artRect.h);

  const artWindow = (() => {
    const crop = card.artCrop ?? { x: 0, y: 0, w: 1, h: 1 };
    const sw = artSrc.w;
    const sh = artSrc.h;
    const cx = crop.x * sw;
    const cy = crop.y * sh;
    if (!fullArt) return { x: cx, y: cy, w: crop.w * sw, h: crop.h * sh };
    const a = artRect.w / artRect.h;
    let w = crop.w * sw;
    let h = w / a;
    if (h > crop.h * sh) {
      h = crop.h * sh;
      w = h * a;
    }
    if (w > sw) {
      w = sw;
      h = w / a;
    }
    if (h > sh) {
      h = sh;
      w = h * a;
    }
    const x = Math.min(sw - w, Math.max(0, cx + crop.w * sw / 2 - w / 2));
    const y = Math.min(sh - h, Math.max(0, cy + crop.h * sh / 2 - h / 2));
    return { x, y, w, h };
  })();

  const textFontSize = 26;
  const perLine = textFontSize + 8;
  const textX = pad + 14;
  const bodyX = pad + 24;
  const textMaxWidth = innerW - 48;

  const traits = (card.features ?? []).filter((f) => f.kind === "trait" || f.kind === "both");
  const keywords = (card.features ?? []).filter((f) => f.kind !== "trait" && f.kind !== "both");
  const maxChars = Math.max(1, Math.floor(textMaxWidth / (textFontSize * 0.52)));
  /** Group feature tokens into lines by character budget; every token keeps its feature. */
  const wrapParts = (feats: FaceFeature[]) => {
    const lines: FaceFeature[][] = [];
    let line: FaceFeature[] = [];
    let budget = 0;
    for (const f of feats) {
      const token = `${f.name}${f.value != null ? ` ${f.value}` : ""}`;
      const sep = line.length > 0 ? 2 : 0;
      if (line.length > 0 && budget + sep + token.length > maxChars) {
        lines.push(line);
        line = [];
        budget = 0;
      }
      line.push(f);
      budget += (line.length > 1 ? sep : 0) + token.length;
    }
    if (line.length > 0) lines.push(line);
    return lines;
  };
  const traitLines = wrapParts(traits);
  const keywordLines = wrapParts(keywords);
  const featureCount = traitLines.length + keywordLines.length;
  const typeY = bodyTop + artH + textGap;
  const rulesY = typeY + perLine + featureCount * perLine + (featureCount > 0 ? 58 : 0);

  const wrappedRules = wrapText(card.rulesText ?? "", textMaxWidth, textFontSize);
  const flavorLines = card.flavorText ? wrapText(card.flavorText, textMaxWidth, 22) : [];

  const bound = hasDino ? 916 : 1010;
  const maxTextHeight = hasDino ? 235 : 305;
  let fit = Math.max(0, Math.floor((maxTextHeight - featureCount * perLine - 26) / perLine));
  for (; fit > 0; fit--) {
    const shown = fit + (wrappedRules.length > fit ? 1 : 0);
    const lastFlavor = rulesY + shown * perLine + 26 + Math.max(0, flavorLines.length - 1) * 30;
    if (lastFlavor <= bound) break;
  }
  const truncated = wrappedRules.length > fit;
  const ellipsized = truncated ? (fit > 0 ? [...wrappedRules.slice(0, fit), "…"] : ["…"]) : wrappedRules;
  const flavorY = rulesY + ellipsized.length * perLine + (flavorLines.length > 0 ? 26 : 0);

  const gradId = `bg-${card.cardType}-${uid}`;
  const maskId = `frame-mask-${uid}`;
  const finishMaskId = `frame-finish-mask-${uid}`;
  const etchTone = holo === "gold" ? "gold" : "foil";
  const etchId = `holo-etch-${etchTone}-${uid}`;

  const holoPlane =
    holo && holo !== "reverse" ? (
      <g mask={`url(#${finishMaskId})`} transform={holoOffset ? `translate(${holoOffset.x.toFixed(1)} ${holoOffset.y.toFixed(1)})` : undefined}>
        <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill={`url(#${etchId})`} />
      </g>
    ) : null;

  const reverseEtch =
    holo === "reverse" ? (
      <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill={`url(#${etchId})`} mask={`url(#${maskId})`} />
    ) : null;

  const etchPattern = holo ? (
    <pattern id={etchId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(25)">
      <rect
        width="2.2"
        height="7"
        fill={etchTone === "gold" ? "#ffe8b0" : "#ffffff"}
        opacity={etchTone === "gold" ? 0.1 : 0.08}
      />
    </pattern>
  ) : null;

  const frameBase = (
    <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill={`url(#${gradId})`} stroke={frame.border} strokeWidth="6" />
  );

  const artBackdrop = (
    <rect
      x={fullArt ? 6 : pad - 10}
      y={fullArt ? 6 : bodyTop - 10}
      width={fullArt ? W - 12 : innerW + 20}
      height={fullArt ? H - 12 : artH + 20}
      rx={fullArt ? 28 : 18}
      fill="#0c0f0d"
      opacity="0.55"
    />
  );

  const artClipId = `art-clip-${uid}`;
  const artScale = artRect.w / artWindow.w;
  const artTransform = `translate(${artRect.x} ${artRect.y}) scale(${artScale}) translate(${-artWindow.x} ${-artWindow.y})`;

  const back = (
    <g transform={backOffset ? `translate(${backOffset.x.toFixed(1)} ${backOffset.y.toFixed(1)})` : undefined}>
      {artBackdrop}
      {card.artUrl ? (
        <g clipPath={`url(#${artClipId})`}>
          <image
            href={card.artUrl}
            x="0"
            y="0"
            width={artSrc.w}
            height={artSrc.h}
            preserveAspectRatio="none"
            transform={artTransform}
          />
        </g>
      ) : null}
    </g>
  );

  const midFrame = (
    <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill={`url(#${gradId})`} stroke={frame.border} strokeWidth="6" mask={`url(#${maskId})`} />
  );

  const rulesTextTop = bodyTop + artH + textGap;
  const rulesBlockBottom = flavorY + (flavorLines.length > 0 ? (flavorLines.length - 1) * 30 + 34 : 26);
  const hasTextBlock = featureCount > 0 || ellipsized.length > 0;
  const textBox = {
    x: pad + 4,
    y: rulesTextTop - 34,
    w: innerW - 8,
    h: rulesBlockBottom - rulesTextTop + 34,
  };
  const gemCx = W - pad - 38;
  const gemCy = fullArt ? 106 : 82;

  const mid = (
    <>
      <rect
        x="15"
        y="15"
        width={W - 30}
        height={H - 30}
        rx="22"
        fill="none"
        stroke={frame.border}
        strokeWidth="2"
        opacity="0.4"
      />
      {fullArt && (
        <>
          <rect x="14" y="42" width={W - 28} height="128" rx="18" fill="#000" opacity="0.38" />
          {hasTextBlock && (
            <rect x="14" y={rulesTextTop - 34} width={W - 28} height={rulesBlockBottom - rulesTextTop + 34} rx="18" fill="#000" opacity="0.38" />
          )}
          {hasDino && <rect x="14" y={H - 150} width={W - 28} height="112" rx="16" fill="#000" opacity="0.38" />}
          <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="none" stroke="#05070a" strokeWidth="4" opacity="0.45" />
        </>
      )}
      {!fullArt && (
        <rect x={pad} y={bodyTop} width={innerW} height={artH} rx="14" fill="none" stroke={frame.border} strokeWidth="3" />
      )}
      {!fullArt && hasTextBlock && (
        <rect
          x={textBox.x}
          y={textBox.y}
          width={textBox.w}
          height={textBox.h}
          rx="18"
          fill="#0c0f0d"
          opacity="0.32"
          stroke={frame.border}
          strokeWidth="2"
          strokeOpacity="0.5"
        />
      )}
      {!card.artUrl && (
        <text x={W / 2} y={bodyTop + artH / 2 + 10} textAnchor="middle" fontSize="28" fill={frame.text} opacity="0.5" fontStyle="italic">
          no art
        </text>
      )}
      <text x={textX} y={104} fontSize="40" fontWeight="700" fill={frame.title}>
        {card.name.slice(0, 22)}
      </text>
      <g>
        <circle cx={gemCx} cy={gemCy} r="40" fill="#0c0f0d" stroke={frame.border} strokeWidth="3" />
        <circle cx={gemCx} cy={gemCy} r="31" fill={frame.border} opacity="0.9" />
        <circle cx={gemCx} cy={gemCy} r="31" fill="none" stroke="#f4f1e8" strokeWidth="1.2" opacity="0.3" />
        <path
          d={`M ${gemCx - 19} ${gemCy + 7} L ${gemCx + 19} ${gemCy + 7} M ${gemCx - 13} ${gemCy - 9} L ${gemCx + 13} ${gemCy - 9}`}
          stroke="#f4f1e8"
          strokeWidth="2.4"
          opacity="0.25"
          strokeLinecap="round"
        />
        <path
          d={`M ${gemCx - 9} ${gemCy - 26} A 27 27 0 0 1 ${gemCx + 11} ${gemCy - 21}`}
          stroke="#f4f1e8"
          strokeWidth="3.4"
          opacity="0.5"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx={gemCx - 13} cy={gemCy - 15} r="2.2" fill="#f4f1e8" opacity="0.75" />
      </g>
      <text x={gemCx} y={gemCy + 13} textAnchor="middle" fontSize="34" fontWeight="800" fill="#f4f1e8">
        {card.biomassCost}
      </text>
      {speciesLine && (
        <text x={textX} y={140} fontSize="22" fontStyle="italic" fill={frame.text} opacity="0.85">
          {speciesLine.slice(0, 40)}
        </text>
      )}
      {hasDino && card.dinosaur && (
        <>
          <line x1={pad} y1={H - 118} x2={W - pad} y2={H - 118} stroke={frame.border} strokeWidth="2" />
          <text x={textX} y={H - 72} fontSize="34" fontWeight="700" fill={frame.title}>
            {card.dinosaur.hp}
            <tspan fontSize="20" fontWeight="400" fill={frame.text}>
              {"  HP"}
            </tspan>
          </text>
          <text x={pad + 150} y={H - 72} fontSize="34" fontWeight="700" fill={frame.title}>
            {card.dinosaur.atk}
            <tspan fontSize="20" fontWeight="400" fill={frame.text}>
              {"  ATK"}
            </tspan>
          </text>
          <text x={pad + 300} y={H - 72} fontSize="34" fontWeight="700" fill={frame.title}>
            {card.dinosaur.def}
            <tspan fontSize="20" fontWeight="400" fill={frame.text}>
              {"  DEF"}
            </tspan>
          </text>
          <text x={W - pad - 4} y={H - 72} textAnchor="end" fontSize="34" fontWeight="700" fill={frame.title}>
            {card.dinosaur.size}
            <tspan fontSize="20" fontWeight="400" fill={frame.text}>
              {"  Size"}
            </tspan>
          </text>
        </>
      )}
    </>
  );

  const featureText = (lines: FaceFeature[][], firstLineY: number) => (
    <text x={bodyX} y={firstLineY} fontSize={textFontSize} fontWeight="400" fill={frame.text}>
      {lines.map((line, i) =>
        line.map((f, j) => {
          const token = `${f.name}${f.value != null ? ` ${f.value}` : ""}`;
          const tspan = (key: string) =>
            featureTips ? (
              <tspan
                key={key}
                x={j === 0 ? bodyX : undefined}
                dy={j === 0 && i > 0 ? perLine : undefined}
                data-face-feature={f.slug}
                className={activeFeatureSlug === f.slug ? "face-feature face-feature-active" : "face-feature"}
                tabIndex={0}
                role="text"
                aria-describedby={`${tipIdPrefix}-${uid}-${f.slug}`}
                onPointerEnter={(e) => onFeatureActivate?.(f, e.currentTarget)}
                onPointerDown={(e) => {
                  if (e.pointerType === "touch") onFeaturePin?.(f, e.currentTarget);
                }}
                onPointerLeave={() => onFeatureDeactivate?.()}
                onFocus={(e) => onFeatureActivate?.(f, e.currentTarget)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    onFeatureDeactivate?.();
                    (e.currentTarget as SVGElement).blur?.();
                  }
                }}
              >
                {token}
              </tspan>
            ) : (
              <tspan
                key={key}
                x={j === 0 ? bodyX : undefined}
                dy={j === 0 && i > 0 ? perLine : undefined}
              >
                {token}
              </tspan>
            );
          return [
            tspan(`${i}-${j}`),
            j < line.length - 1 ? (
              <tspan key={`${i}-${j}-sep`} className="face-feature-sep">
                {", "}
              </tspan>
            ) : null,
          ];
        }),
      )}
    </text>
  );

  const front = (
    <>
      <text x={bodyX} y={typeY} fontSize={textFontSize} fontWeight="700" letterSpacing="1" fill={frame.title}>
        {card.cardType[0].toUpperCase()}
        {card.cardType.slice(1)}
      </text>
      {featureCount > 0 && (
        <>
          {traitLines.length > 0 && featureText(traitLines, typeY + perLine)}
          {keywordLines.length > 0 && featureText(keywordLines, typeY + perLine + traitLines.length * perLine)}
          <line x1={bodyX} y1={rulesY - 34} x2={W - bodyX} y2={rulesY - 34} stroke={frame.border} strokeWidth="2" opacity="0.55" />
        </>
      )}
      {ellipsized.length > 0 && (
        <text x={bodyX} y={rulesY} fontSize={textFontSize} fill={frame.text}>
          {ellipsized.map((line, i) => (
            <tspan key={i} x={bodyX} dy={i === 0 ? 0 : perLine}>
              {line}
            </tspan>
          ))}
        </text>
      )}
      {flavorLines.length > 0 && (
        <text x={bodyX} y={flavorY} fontSize="22" fontStyle="italic" fill={frame.text} opacity="0.75">
          {flavorLines.slice(0, 4).map((line, i) => (
            <tspan key={i} x={bodyX} dy={i === 0 ? 0 : 30}>
              {line}
            </tspan>
          ))}
        </text>
      )}
    </>
  );

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ aspectRatio: `${W} / ${H}` }}
      className={className}
      role={decorative ? "presentation" : "img"}
      aria-label={decorative ? undefined : card.name}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={frame.bg} />
          <stop offset="100%" stopColor={frame.bg} stopOpacity="0.82" />
        </linearGradient>
        {etchPattern}
        {holoSheen && (
          <>
            <linearGradient
              id={`holo-sheen-${holo === "reverse" ? "reverse" : holoSheen.tone}-${uid}`}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2={W}
              y2="0"
              gradientTransform={`translate(${holoSheen.band.x.toFixed(1)} ${holoSheen.band.y.toFixed(1)}) rotate(115 ${W / 2} ${H / 2})`}
            >
              {gradientStops(holo === "reverse" ? REVERSE_REFLECT_STOPS : holoSheen.tone === "gold" ? GOLD_REFLECT_STOPS : FOIL_REFLECT_STOPS)}
            </linearGradient>
          </>
        )}
        <mask id={maskId} maskContentUnits="userSpaceOnUse">
          <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="#fff" />
          <rect x={pad} y={bodyTop} width={innerW} height={artH} rx="14" fill="#000" />
        </mask>
        <clipPath id={artClipId}>
          <rect x={artRect.x} y={artRect.y} width={artRect.w} height={artRect.h} rx={artRect.rx} />
        </clipPath>
        <mask id={finishMaskId} maskContentUnits="userSpaceOnUse">
          <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="#fff" />
        </mask>
      </defs>
          {holoPlane}
          {!fullArt && frameBase}
          {reverseEtch}
          {back}
          {mid}
          {front}
          {holoSheen && (
            <g mask={`url(#${holo === "reverse" ? maskId : finishMaskId})`}>
              <rect
                x="6" y="6" width={W - 12} height={H - 12} rx="28"
                fill={`url(#holo-sheen-${holo === "reverse" ? "reverse" : holoSheen.tone}-${uid})`}
                opacity={holoSheen.alpha}
              />
              {holoSheen.ring && (
                <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="none" stroke="rgba(212,175,55,0.45)" strokeWidth="12" />
              )}
            </g>
          )}
    </svg>
  );
}

export function CardFaceSvg({
  card,
  className,
  featureTips = false,
}: {
  card: CardFace;
  className?: string;
  featureTips?: boolean;
}) {
  const uid = `c${card.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const tipIdPrefix = "face-tip";
  const [tip, setTip] = useState<{ feature: FaceFeature; rect: DOMRect } | null>(null);
  const [pinned, setPinned] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((feature: FaceFeature, el: SVGElement) => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    setTip({ feature, rect: el.getBoundingClientRect() });
  }, []);

  const hide = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    setPinned(false);
    setTip(null);
  }, []);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(setTip, 160, null);
  }, []);

  const pin = useCallback(
    (feature: FaceFeature, el: SVGElement) => {
      setPinned(true);
      show(feature, el);
    },
    [show],
  );

  useEffect(() => {
    if (!featureTips) return;
    const onDown = (e: PointerEvent) => {
      if (pinned && !(e.target as Element)?.closest?.("[data-face-feature]")) hide();
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [featureTips, pinned, hide]);

  return (
    <>
      <FaceLayer
        card={card}
        className={className}
        uid={uid}
        featureTips={featureTips}
        activeFeatureSlug={tip?.feature.slug ?? null}
        onFeatureActivate={show}
        onFeaturePin={pin}
        onFeatureDeactivate={scheduleHide}
      />
      {featureTips && tip && (
        <FeatureTip
          anchor={tip.rect}
          feature={tip.feature}
          id={`${tipIdPrefix}-${uid}-${tip.feature.slug}`}
          pinned={pinned}
          onDismiss={hide}
        />
      )}
    </>
  );
}