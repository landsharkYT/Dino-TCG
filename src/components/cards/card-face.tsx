import { CARD_FONT_FAMILY } from "@/lib/card-typography";
import { hsvToRgb } from "@/lib/card-colors";
import { cardTextLayout } from "@/lib/card-text-layout";
import { withBasePath } from "@/lib/base-path";
import { CARD_PATTERN_ART, type CardPattern } from "@/lib/card-patterns";

export type FaceFeature = {
  name: string;
  value?: number | null;
  kind?: string;
  group?: string | null;
  slug?: string;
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
  cardPattern?: CardPattern | null;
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

/** Build the frame palette from the selected accent color. */
function frameFromHex(hex: string): { bg: string; border: string; title: string; text: string } {
  const { h, s } = hexToHsl(hex);
  return {
    bg: hsl(h, Math.min(s, 60), 13),
    border: hsl(h, Math.min(s, 70) + 6, 48),
    title: hsl(h, 30, 94),
    text: hsl(h, 18, 88),
  };
}

function fossilFrameMatrix(color: string): string {
  const { h, s } = hexToHsl(color);
  const lightness = 0.34;
  const value = lightness + Math.min(s, 16) / 100 * lightness;
  const rgb = hsvToRgb({ h, s: 2 * (1 - lightness / value), v: value });
  // Preserve the grain while remapping its luminance to a muted card-color tint.
  const rows = [rgb.r, rgb.g, rgb.b].map(channel => `0.13819 0.46488 0.04693 0 ${(channel / 255 - 0.65 * 0.67).toFixed(5)}`);
  return [...rows, "0 0 0 1 0"].join(" ");
}

export { FRAME_PRESETS } from "@/lib/card-colors";

const ART_CORNER_RADIUS = 0;
const PANEL_CORNER_RADIUS = 6;

const FRAME: Record<string, { bg: string; border: string; title: string; text: string }> = {
  dinosaur: { bg: "#123724", border: "#2f7d4f", title: "#e8f5ec", text: "#e2efe6" },
  instant: { bg: "#3a2c10", border: "#b98a2f", title: "#fdf3e0", text: "#f6ead2" },
  adaptation: { bg: "#12323c", border: "#2f7d93", title: "#e3f5fa", text: "#dbeef4" },
  phenomenon: { bg: "#2c1a3f", border: "#7a4fb0", title: "#f2eafa", text: "#e9dff5" },
};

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

/** Keep sheen below text and its backing so finishes cannot wash out lettering. */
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
}) {
  const frameColor = card.color || (FRAME[card.cardType] ?? FRAME.instant).border;
  const frame = card.color ? frameFromHex(card.color) : FRAME[card.cardType] ?? FRAME.instant;
  const W = 750;
  const H = 1050;
  const pad = 28;
  const innerW = W - pad * 2;

  const hasDino = card.cardType === "dinosaur" && card.dinosaur;
  const stats = card.dinosaur
    ? [
        { label: "HP", value: card.dinosaur.hp, icon: "/hp.svg" },
        { label: "ATK", value: card.dinosaur.atk, icon: "/attack.svg" },
        { label: "DEF", value: card.dinosaur.def, icon: "/defense.svg" },
        { label: "Size", value: card.dinosaur.size, icon: "/size.svg" },
      ]
    : [];
  const fullArt = variant === "full" && !!card.artUrl;
  const patternArt = card.cardType === "dinosaur" && variant === "standard" && card.cardPattern && card.cardPattern !== "none"
    ? CARD_PATTERN_ART[card.cardPattern]
    : null;
  const bodyTop = 172;
  const artH = hasDino ? 380 : 420;
  const textGap = 58;

  const artRect = fullArt
    ? { x: 6, y: 6, w: W - 12, h: H - 12, rx: 28 }
    : { x: pad, y: bodyTop, w: innerW, h: artH, rx: ART_CORNER_RADIUS };

  /** Infer the source aspect ratio for older cards that lack a saved art size. */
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

  const layout = cardTextLayout(card);
  const { typeY, perLine, traitLines, keywordLines, featureCount, rulesY, flavorLines, flavorY } = layout;
  const textFontSize = layout.size;
  const rulesLines = layout.rulesLines;
  const textX = pad + 14;
  const statXs = [textX, pad + 150, pad + 300, W - pad - 96];
  const bodyX = pad + 24;

  const boneId = `bone-material-${uid}`;
  const badgeBoneId = `badge-bone-material-${uid}`;
  const boneMaskId = `bone-mask-${uid}`;
  const boneTintId = `bone-tint-${uid}-${frameColor.slice(1).toLowerCase()}`;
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
    <rect x="12" y="12" width={W - 24} height={H - 24} rx="22" fill={frame.bg} />
  );

  const artBackdrop = (
    <rect
      x={fullArt ? 6 : pad}
      y={fullArt ? 6 : bodyTop}
      width={fullArt ? W - 12 : innerW}
      height={fullArt ? H - 12 : artH}
      rx={fullArt ? 28 : ART_CORNER_RADIUS}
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
            href={withBasePath(card.artUrl)}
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

  const rulesTextTop = bodyTop + artH + textGap;
  const rulesBlockBottom = Math.min(
    hasDino ? 916 : 1022,
    flavorY + (flavorLines.length > 0
      ? (flavorLines.length - 1) * layout.flavorStep + 34 * textFontSize / 26
      : 26 * textFontSize / 26),
  );
  const hasTextBlock = featureCount > 0 || rulesLines.length > 0 || flavorLines.length > 0;
  const textBox = {
    x: pad + 4,
    y: rulesTextTop - 34,
    w: innerW - 8,
    h: rulesBlockBottom - rulesTextTop + 34,
  };
  const gemCx = W - textX - 40;
  const gemCy = 90;
  const subtitleY = 156;
  const costFontSize = card.biomassCost >= 10 ? 38 : 42;

  const mid = (
    <>
      {fullArt && (
        <>
          <rect x="14" y="42" width={W - 28} height="128" rx={PANEL_CORNER_RADIUS} fill="#000" opacity="0.38" />
          {hasTextBlock && (
            <rect x="14" y={rulesTextTop - 34} width={W - 28} height={rulesBlockBottom - rulesTextTop + 34} rx={PANEL_CORNER_RADIUS} fill="#000" opacity="0.38" />
          )}
          {hasDino && <rect x="14" y={H - 150} width={W - 28} height="112" rx={PANEL_CORNER_RADIUS} fill="#000" opacity="0.38" />}
          <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="none" stroke="#05070a" strokeWidth="4" opacity="0.45" />
        </>
      )}
      {!fullArt && (
        <rect data-card-frame="bone" x="6" y="6" width={W - 12} height={H - 12} fill={`url(#${boneId})`} mask={`url(#${boneMaskId})`} filter={`url(#${boneTintId})`} />
      )}
      {!fullArt && hasTextBlock && (
        <rect
          x={textBox.x}
          y={textBox.y}
          width={textBox.w}
          height={textBox.h}
          rx={PANEL_CORNER_RADIUS}
          fill="#0c0f0d"
          opacity={patternArt ? 0.78 : 0.32}
        />
      )}
      {!card.artUrl && (
        <text x={W / 2} y={bodyTop + artH / 2 + 10} textAnchor="middle" fontSize="28" fill={frame.text} opacity="0.5" fontStyle="italic">
          no art
        </text>
      )}
      <text data-card-text="name" x={textX} y={104} fontSize={layout.title.size} fontWeight="700" fill={frame.title}>
        {card.name}
      </text>
      <circle data-card-biomass="rim" cx={gemCx} cy={gemCy} r="40" fill={`url(#${badgeBoneId})`} />
      <circle data-card-biomass="badge" cx={gemCx} cy={gemCy} r="36" fill={hsl(hexToHsl(frameColor).h, Math.min(hexToHsl(frameColor).s, 60), 24)} />
      <text data-card-biomass="value" x={gemCx} y={gemCy + costFontSize * 0.36} textAnchor="middle" fontSize={costFontSize} fontWeight="700" fill="#fff">
        {card.biomassCost}
      </text>
      {layout.species && (
        <text data-card-text="species" x={textX} y={subtitleY} fontSize={layout.subtitle.size} fontStyle="italic" fill={frame.text} opacity="0.85">
          {layout.species}
        </text>
      )}
      {layout.family && (
        <text data-card-text="family" x={W - textX} y={subtitleY} textAnchor="end" fontSize={layout.subtitle.size} fill={frame.text} opacity="0.85">
          {layout.family}
        </text>
      )}
      {hasDino && card.dinosaur && (
        <>
          {patternArt && <rect x={pad - 8} y={H - 116} width={innerW + 16} height="102" rx={PANEL_CORNER_RADIUS} fill={frame.bg} opacity="0.8" />}
          <line x1={pad} y1={H - 118} x2={W - pad} y2={H - 118} stroke={frame.border} strokeWidth="2" />
          {stats.map(({ label, value, icon }, index) => (
            <g key={label} transform={`translate(${statXs[index]} 0)`}>
              <image href={withBasePath(icon)} x="0" y={H - 105} width="40" height="40" />
              <text x="50" y={H - 73} fontSize="34" fontWeight="700" fill={frame.title}>
                {value}
              </text>
              <text x="40" y={H - 39} textAnchor="middle" fontSize="19" fontWeight="400" fill={frame.text}>
                {label}
              </text>
            </g>
          ))}
        </>
      )}
    </>
  );

  const front = (
    <>
      <text x={bodyX} y={typeY} fontSize={textFontSize} fontWeight="700" letterSpacing="1" fill={frame.title}>
        {card.cardType[0].toUpperCase()}
        {card.cardType.slice(1)}
      </text>
      {featureCount > 0 && (
        <>
          {traitLines.length > 0 && (
            <text data-card-text="traits" x={bodyX} y={typeY + perLine} fontSize={textFontSize} fontWeight="400" fill={frame.text}>
              {traitLines.map((line, i) => (
                <tspan key={i} x={bodyX} dy={i === 0 ? 0 : perLine}>
                  {line}
                </tspan>
              ))}
            </text>
          )}
          {keywordLines.length > 0 && (
            <text
              data-card-text="keywords"
              x={bodyX}
              y={typeY + perLine + traitLines.length * perLine}
              fontSize={textFontSize}
              fontWeight="400"
              fill={frame.text}
            >
              {keywordLines.map((line, i) => (
                <tspan key={i} x={bodyX} dy={i === 0 ? 0 : perLine}>
                  {line}
                </tspan>
              ))}
            </text>
          )}
          <line x1={bodyX} y1={layout.dividerY} x2={W - bodyX} y2={layout.dividerY} stroke={frame.border} strokeWidth="2" opacity="0.55" />
        </>
      )}
      {rulesLines.length > 0 && (
        <text data-card-text="rules" x={bodyX} y={rulesY} fontSize={textFontSize} fill={frame.text}>
          {rulesLines.map((line, i) => (
            <tspan key={i} x={bodyX} dy={i === 0 ? 0 : perLine}>
              {line}
            </tspan>
          ))}
        </text>
      )}
      {flavorLines.length > 0 && (
        <text data-card-text="flavor" x={bodyX} y={flavorY} fontSize={layout.flavorSize} fontStyle="italic" fill={frame.text} opacity="1">
          {flavorLines.map((line, i) => (
            <tspan key={i} x={bodyX} dy={i === 0 ? 0 : layout.flavorStep}>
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
      style={{ aspectRatio: `${W} / ${H}`, fontSynthesis: "none" }}
      className={className}
      fontFamily={CARD_FONT_FAMILY}
      textRendering="geometricPrecision"
      role={decorative ? "presentation" : "img"}
      aria-label={decorative ? undefined : card.name}
    >
      <defs>
        <filter id={boneTintId} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
          <feColorMatrix type="matrix" values={fossilFrameMatrix(frameColor)} />
        </filter>
        <pattern id={boneId} width={W} height={H} patternUnits="userSpaceOnUse">
          <rect width={W} height={H} fill="#c1ab86" />
          <image href={withBasePath("/card-frames/fossil-bone.webp")} width={W} height={H} preserveAspectRatio="xMidYMid slice" />
        </pattern>
        <pattern id={badgeBoneId} width={W} height={H} patternUnits="userSpaceOnUse">
          <g filter={`url(#${boneTintId})`}>
            <rect width={W} height={H} fill="#c1ab86" />
            <image href={withBasePath("/card-frames/fossil-bone.webp")} width={W} height={H} preserveAspectRatio="xMidYMid slice" />
          </g>
        </pattern>
        {!fullArt && <>
          <mask id={boneMaskId} x="0" y="0" width={W} height={H} maskUnits="userSpaceOnUse">
            <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="#fff" />
            <rect x="16" y="16" width={W - 32} height={H - 32} rx="18" fill="#000" />
            <rect x={pad - 4} y={bodyTop - 4} width={innerW + 8} height={artH + 8} rx={ART_CORNER_RADIUS} fill="#fff" />
            <rect x={pad} y={bodyTop} width={innerW} height={artH} rx={ART_CORNER_RADIUS} fill="#000" />
          </mask>
        </>}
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
          <rect x="16" y="16" width={W - 32} height={H - 32} rx="18" fill="#fff" />
          <rect x={pad - 4} y={bodyTop - 4} width={innerW + 8} height={artH + 8} rx={ART_CORNER_RADIUS} fill="#000" />
        </mask>
        <clipPath id={artClipId}>
          <rect x={artRect.x} y={artRect.y} width={artRect.w} height={artRect.h} rx={artRect.rx} />
        </clipPath>
        <mask id={finishMaskId} maskContentUnits="userSpaceOnUse">
          {fullArt ? <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="#fff" /> : <>
            <rect x="16" y="16" width={W - 32} height={H - 32} rx="18" fill="#fff" />
            <rect x={pad - 4} y={bodyTop - 4} width={innerW + 8} height={artH + 8} rx={ART_CORNER_RADIUS} fill="#000" />
            <rect x={pad} y={bodyTop} width={innerW} height={artH} rx={ART_CORNER_RADIUS} fill="#fff" />
          </>}
        </mask>
      </defs>
          {!fullArt && frameBase}
          {holoPlane}
          {patternArt && (
            <image
              href={withBasePath(patternArt.src)}
              opacity={patternArt.opacity}
              x="0"
              y="0"
              width={W}
              height={H}
              preserveAspectRatio="none"
              mask={`url(#${maskId})`}
            />
          )}
          {reverseEtch}
          {back}
          {holoSheen && (
            <g mask={`url(#${holo === "reverse" ? maskId : finishMaskId})`}>
              <rect
                x="6" y="6" width={W - 12} height={H - 12} rx="28"
                fill={`url(#holo-sheen-${holo === "reverse" ? "reverse" : holoSheen.tone}-${uid})`}
                opacity={holoSheen.alpha}
              />
              {holoSheen.ring && fullArt && (
                <rect x="6" y="6" width={W - 12} height={H - 12} rx="28" fill="none" stroke="rgba(212,175,55,0.45)" strokeWidth="12" />
              )}
            </g>
          )}
          {mid}
          {front}
    </svg>
  );
}

export function CardFaceSvg({ card, className }: { card: CardFace; className?: string }) {
  const uid = `c${card.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return <FaceLayer card={card} className={className} uid={uid} />;
}
