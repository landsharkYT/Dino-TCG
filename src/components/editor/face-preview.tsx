"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { FaceLayer, type CardFace } from "@/components/cards/card-face";

type ViewMode = "2d" | "3d";
type Finish = "normal" | "foil" | "gold" | "reverse";
export type FrameKind = "standard" | "full";

const MAX_X = 30;
const MAX_Y = 60;
const DAMPING = 0.93;
const STOP = 0.05;
const ART_RECESS = 8;

const ETCH_DEPTH = 16;

const segment = (active: boolean) =>
  `border-b-2 px-2 py-1.5 text-xs disabled:opacity-40 ${
    active ? "border-ink font-medium text-ink" : "border-transparent text-mute hover:text-ink"
  }`;

export function FacePreview({
  card,
  frame,
  onFrameChange,
}: {
  card: CardFace;
  frame?: FrameKind;
  onFrameChange?: (f: FrameKind) => void;
}) {
  const [mode, setMode] = useState<ViewMode>("2d");
  const [finish, setFinish] = useState<Finish>("normal");
  const [localFrame, setLocalFrame] = useState<FrameKind>("standard");
  const [rot, setRot] = useState({ x: 0, y: 0 });
  const frameKind = frame ?? localFrame;

  const vel = useRef({ x: 0, y: 0 });
  const last = useRef({ x: 0, y: 0 });
  const dragging = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const rotRef = useRef(rot);
  useEffect(() => {
    rotRef.current = rot;
  }, [rot]);

  const clamp = (r: { x: number; y: number }) => ({
    x: Math.min(MAX_X, Math.max(-MAX_X, r.x)),
    y: Math.min(MAX_Y, Math.max(-MAX_Y, r.y)),
  });

  const stopSpin = () => {
    if (raf.current != null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
  };

  const startSpin = () => {
    stopSpin();
    const loop = () => {
      const v = vel.current;
      if (Math.abs(v.x) < STOP && Math.abs(v.y) < STOP) {
        vel.current = { x: 0, y: 0 };
        raf.current = null;
        return;
      }
      v.x *= DAMPING;
      v.y *= DAMPING;
      setRot(clamp({ x: rotRef.current.x + v.x, y: rotRef.current.y + v.y }));
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (mode !== "3d") return;
    dragging.current = e.pointerId;
    last.current = { x: e.clientX, y: e.clientY };
    vel.current = { x: 0, y: 0 };
    stopSpin();
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== e.pointerId) return;
    const dx = e.clientX - last.current.x;
    const dy = e.clientY - last.current.y;
    last.current = { x: e.clientX, y: e.clientY };
    const next = clamp({ x: rotRef.current.x - dy * 0.35, y: rotRef.current.y + dx * 0.35 });
    vel.current = { x: next.x - rotRef.current.x, y: next.y - rotRef.current.y };
    setRot(next);
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== e.pointerId) return;
    dragging.current = null;
    startSpin();
  };

  const reset = () => {
    stopSpin();
    vel.current = { x: 0, y: 0 };
    setRot({ x: 0, y: 0 });
  };

  const changeMode = (m: ViewMode) => {
    setMode(m);
    if (m === "3d") reset();
  };

  const changeFrame = (f: FrameKind) => {
    (onFrameChange ?? setLocalFrame)(f);
    if (f === "full" && finish === "reverse") setFinish("normal");
  };

  const variant = frameKind === "full" ? "full" : "standard";
  const hasDino = card.cardType === "dinosaur" && !!card.dinosaur;
  const artH = hasDino ? 380 : 420;

  const wrapRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  const [boxH, setBoxH] = useState(0);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0) {
        setBoxW(r.width);
        setBoxH(r.height);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hole = boxW > 0
    ? {
        top: (boxH * 172) / 1050,
        left: (boxW * 28) / 750,
        w: (boxW * 694) / 750,
        h: (boxH * artH) / 1050,
        boxW,
        boxH,
      }
    : null;

  const tiltVal = Math.min(1, Math.abs(rot.x) / MAX_X + Math.abs(rot.y) / MAX_Y);
  const fallVal = Math.max(0, Math.min(1, (1 - tiltVal) / 0.3));
  const holoPar = (() => {
    if (finish === "normal") return null;
    const sx = 750 / (hole?.boxW ?? 375);
    const sy = 1050 / (hole?.boxH ?? 525);
    return {
      x: -(ETCH_DEPTH - ART_RECESS) * Math.tan((rot.y * Math.PI) / 180) * sx,
      y: (ETCH_DEPTH - ART_RECESS) * Math.tan((rot.x * Math.PI) / 180) * sy,
    };
  })();
  const backPar = (() => {
    const sx = 750 / (hole?.boxW ?? 375);
    const sy = 1050 / (hole?.boxH ?? 525);
    return {
      x: -ART_RECESS * Math.tan((rot.y * Math.PI) / 180) * sx,
      y: ART_RECESS * Math.tan((rot.x * Math.PI) / 180) * sy,
    };
  })();

  return (
    <div>
      <div className="mb-4 space-y-1">
        <div role="group" aria-label="View" className="flex flex-wrap items-center gap-1">
          <span className="w-11 text-xs text-mute">View</span>
          {(["2d", "3d"] as ViewMode[]).map((m) => (
            <button
              key={m}
              onClick={() => changeMode(m)}
              className={segment(mode === m)}
              aria-pressed={mode === m}
            >
              {m.toUpperCase()}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Finish" className="flex flex-wrap items-center gap-1">
          <span className="w-11 text-xs text-mute">Finish</span>
          {(["normal", "foil", "gold"] as Finish[]).map((f) => (
            <button
              key={f}
              onClick={() => setFinish(f)}
              className={segment(finish === f)}
              aria-pressed={finish === f}
            >
              {f === "normal" ? "Normal" : f === "foil" ? "Foil" : "Gold foil"}
            </button>
          ))}
          <button
            onClick={() => setFinish("reverse")}
            disabled={frameKind === "full"}
            className={segment(finish === "reverse")}
            aria-pressed={finish === "reverse"}
            data-tip={frameKind === "full" ? "Reverse holo isn't available in Full art" : undefined}
          >
            Reverse holo
          </button>
        </div>
        <div role="group" aria-label="Frame" className="flex flex-wrap items-center gap-1">
          <span className="w-11 text-xs text-mute">Frame</span>
          {(["standard", "full"] as FrameKind[]).map((f) => (
            <button
              key={f}
              onClick={() => changeFrame(f)}
              className={segment(frameKind === f)}
              aria-pressed={frameKind === f}
            >
              {f === "standard" ? "Standard" : "Full art"}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={wrapRef}
        className="relative mx-auto w-full max-w-[420px] touch-none select-none"
        style={{ perspective: mode === "3d" ? "1300px" : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={mode === "3d" ? reset : undefined}
        data-tip={mode === "3d" ? "Drag to tilt. Double-click to reset." : undefined}
      >
        {mode === "3d" ? (
          <div
            className="relative aspect-[750/1050]"
            style={{
              perspectiveOrigin: "50% 50%",
              transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            }}
          >
            <FaceLayer
              card={card}
              uid="3d"
              className="block h-full w-full"
              decorative
              variant={variant}
              holo={finish === "normal" ? null : finish}
              holoOffset={holoPar}
              backOffset={backPar}
              holoSheen={
                mode === "3d" && finish !== "normal"
                  ? {
                      tone: finish === "gold" ? "gold" : "foil",
                      band: {
                        x: -rot.y * 1.6 * (750 / (hole?.boxW ?? 375)),
                        y: rot.x * 1.6 * (750 / (hole?.boxW ?? 375)),
                      },
                      alpha: 0.35 + tiltVal * 0.5 * fallVal,
                      ring: finish === "gold",
                    }
                  : null
              }
            />
          </div>
        ) : (
          <div className="relative aspect-[750/1050]">
            <FaceLayer
              card={card}
              className="absolute inset-0 block h-full w-full"
              variant={variant}
              holo={finish === "normal" ? null : finish}
              holoSheen={
                finish !== "normal"
                  ? {
                      tone: finish === "gold" ? "gold" : "foil",
                      band: { x: 0, y: 0 },
                      alpha: 0.6,
                      ring: finish === "gold",
                    }
                  : null
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
