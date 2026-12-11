"use client";

import { useEffect, useRef, useState } from 'react';
import { getRecentCardColors, rememberCardColor } from '@/db/color-actions';
import { FRAME_PRESETS, hexToRgb, rgbToHex, rgbToHsv, hsvToRgb, normalizeColor, type HSV } from '@/lib/card-colors';

export function ColorPickerButton({ value, onSelect, onPreview }: {
  value: string; onSelect: (color: string) => void; onPreview: (color: string | null) => void;
}) {
  const [open, setOpen] = useState<'palette' | 'custom' | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [hex, setHex] = useState(value || FRAME_PRESETS[0]);
  const [hsv, setHsv] = useState<HSV>(() => rgbToHsv(hexToRgb(hex)));
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const preview = useRef(onPreview);
  useEffect(() => { preview.current = onPreview; });
  useEffect(() => {
    if (!open) return;
    let active = true;
    const position = () => {
      const x = root.current?.getBoundingClientRect().left ?? 0;
      setLeft(Math.min(0, window.innerWidth - 24 - x - Math.min(288, window.innerWidth - 48)));
    };
    position();
    window.addEventListener("resize", position);
    void getRecentCardColors().then(colors => { if (active) setRecent(colors); }).catch(() => { if (active) setError('Could not load recent colors.'); });
    const down = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target) && !busy) { setOpen(null); preview.current(null); }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) { setOpen(null); preview.current(null); }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { active = false; window.removeEventListener("resize", position); document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open, busy]);
  useEffect(() => () => preview.current(null), []);
  const show = (kind: 'palette' | 'custom') => {
    onPreview(null);
    const x = root.current?.getBoundingClientRect().left ?? 0;
    setLeft(Math.min(0, window.innerWidth - 24 - x - Math.min(288, window.innerWidth - 48)));
    setError(null);
    setHex(value || FRAME_PRESETS[0]);
    setHsv(rgbToHsv(hexToRgb(value || FRAME_PRESETS[0])));
    setOpen(open === kind ? null : kind);
  };
  const updateHex = (next: string) => {
    setHex(next);
    const valid = normalizeColor(next);
    if (valid) { setHsv(rgbToHsv(hexToRgb(valid))); onPreview(valid); }
  };
  const updateHsv = (next: HSV) => {
    setHsv(next);
    const color = rgbToHex(hsvToRgb(next));
    setHex(color); onPreview(color);
  };
  const apply = async (color: string) => {
    const valid = normalizeColor(color);
    if (!valid) { setError('Enter six hex digits or RGB values from 0 to 255.'); return; }
    setBusy(true); setError(null);
    try {
      const result = await rememberCardColor(valid);
      if (!result.ok) { setError(result.error); return; }
      setRecent(result.colors); onSelect(valid); onPreview(null); setOpen(null);
    } catch { setError('Could not save this color. Try again.'); }
    finally { setBusy(false); }
  };
  const swatches = (colors: string[]) => colors.map(color => <button key={color} type="button" disabled={busy} aria-label={`Choose ${color}`} title={color} onClick={() => void apply(color)} className={`h-9 w-9 rounded-full border-2 ${value.toLowerCase() === color ? 'border-white' : 'border-transparent'}`} style={{ backgroundColor: color }} />);
  const rgb = hexToRgb(normalizeColor(hex) ?? rgbToHex(hsvToRgb(hsv)));
  const cls = 'w-full rounded border border-line bg-field px-2 py-1.5 text-sm text-ink';
  return <div ref={root} className="relative flex items-center gap-2" data-editor-transient>
    <button type="button" aria-label="Choose card color" aria-expanded={open === 'palette'} aria-haspopup="dialog" onClick={() => show('palette')} className="h-8 w-8 rounded-full border-2 border-line-strong" style={{ background: value || 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} />
    <button type="button" aria-haspopup="dialog" aria-expanded={open === 'custom'} onClick={() => show('custom')} className="rounded-md border border-line px-3 py-1.5 text-xs text-ink">RGB picker</button>
    {open && <div role="dialog" aria-label={open === 'palette' ? 'Card colors' : 'RGB color picker'} style={{ left }} className="absolute top-full z-30 mt-2 w-[min(288px,calc(100vw-48px))] rounded-lg border border-line bg-panel p-3 shadow-xl">
      <fieldset disabled={busy} className="space-y-3">
        {open === 'palette' ? <>
          <p className="text-xs text-mute">Preset colors</p><div className="flex gap-2">{swatches(FRAME_PRESETS)}</div>
          <div className="border-t border-line pt-3"><p className="mb-2 text-xs text-mute">Recent custom colors</p><div className="grid grid-cols-6 gap-1">{swatches(recent)}{Array.from({length:6-recent.length},(_,i) => <span key={i} className="h-9 w-9 rounded-full border border-dashed border-line" />)}</div>{recent.length === 0 && <p className="mt-2 text-xs text-faint">Apply a custom color to save it here.</p>}</div>
        </> : <>
          <div role="slider" aria-label="Saturation and brightness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.s*100)} aria-valuetext={`${Math.round(hsv.s*100)}% saturation, ${Math.round(hsv.v*100)}% brightness`} tabIndex={0} className="relative h-36 w-full touch-none rounded border border-line" style={{background:`linear-gradient(to top, black, transparent), linear-gradient(to right, white, transparent), hsl(${hsv.h} 100% 50%)`}}
            onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); const rect=event.currentTarget.getBoundingClientRect(); updateHsv({...hsv,s:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),v:1-Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))}); }}
            onPointerMove={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; const rect=event.currentTarget.getBoundingClientRect(); updateHsv({...hsv,s:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),v:1-Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))}); }}
            onKeyDown={event => { const step=event.shiftKey ? .1 : .01; if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {event.preventDefault(); updateHsv({...hsv,s:Math.max(0,Math.min(1,hsv.s+(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0))),v:Math.max(0,Math.min(1,hsv.v+(event.key==='ArrowUp'?step:event.key==='ArrowDown'?-step:0)))}); } }}>
            <span className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{left:`${hsv.s*100}%`,top:`${(1-hsv.v)*100}%`}} />
          </div>
          <label className="block text-xs text-mute">Hue<input aria-label="Hue" type="range" min={0} max={359} value={hsv.h} onChange={event => updateHsv({...hsv,h:Number(event.target.value)})} className="mt-1 w-full" style={{accentColor:rgbToHex(hsvToRgb(hsv))}} /></label>
          <div className="grid grid-cols-3 gap-2">{(['r','g','b'] as const).map(channel => <label key={channel} className="text-xs text-mute">{channel.toUpperCase()}<input className={cls} aria-label={channel.toUpperCase()} type="number" min={0} max={255} value={rgb[channel]} onChange={event => { const n=Number(event.target.value); if (Number.isInteger(n)&&n>=0&&n<=255) updateHex(rgbToHex({...rgb,[channel]:n})); }} /></label>)}</div>
          <label className="block text-xs text-mute">Hex<input className={cls} aria-label="Custom color hex" value={hex} spellCheck={false} onChange={event => updateHex(event.target.value)} /></label>
          <div className="h-7 rounded border border-line" style={{backgroundColor:rgbToHex(rgb)}} />
          <div className="flex gap-2"><button type="button" onClick={() => void apply(hex)} className="rounded bg-primary px-3 py-1.5 text-sm text-primary-ink">Apply</button><button type="button" onClick={() => {onPreview(null);setOpen(null);}} className="rounded border border-line px-3 py-1.5 text-sm text-ink">Cancel</button></div>
        </>}
      </fieldset>
      {busy && <p role="status" className="mt-2 text-xs text-mute">Saving color…</p>}
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
    </div>}
  </div>;
}
