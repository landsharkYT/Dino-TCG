"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { FacePreview, type FrameKind } from "@/components/editor/face-preview";
import { FRAME_PRESETS, type CardFace } from "@/components/cards/card-face";
import { CropUploader, type CropBox } from "@/components/editor/crop-uploader";
import { Checkbox } from "@/components/ui/checkbox";
import { ColorPickerButton } from "@/components/ui/color-picker";
import { Dropdown } from "@/components/ui/dropdown";
import { ResizableTextarea } from "@/components/ui/resizable-textarea";
import { changeCardStatus, createCard, saveCardVersion, updateCard } from "@/db/actions";
import type { CardEditDTO } from "@/db/queries";
import { CARD_TYPES } from "@/lib/schemas";
import { CARD_PATTERNS } from "@/lib/card-patterns";

type SelectedFeature = { featureId: string; name: string; kind: string; valueSupported: boolean; value: string };

export type FeatureOption = { id: string; name: string; kind: string; valueSupported: boolean };

const inputCls =
  "w-full rounded-md border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

const labelCls = "flex flex-col gap-1 text-xs font-medium text-mute";

export function CardForm({
  mode,
  initial,
  features,
  families,
  cardType,
  status,
  slug,
  onStatusChanged,
}: {
  mode: "create" | "edit";
  initial: CardEditDTO | null;
  features: FeatureOption[];
  families: { id: string; name: string }[];
  cardType?: string;
  status?: string;
  slug?: string;
  onStatusChanged?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [form, setForm] = useState({
    name: initial?.card.name ?? "",
    cardType: initial?.card.cardType ?? cardType ?? "dinosaur",
    biomassCost: initial ? String(initial.card.biomassCost) : "0",
    rulesText: initial?.card.rulesText ?? "",
    flavorText: initial?.card.flavorText ?? "",
    artist: initial?.card.artist ?? "",
    hp: initial ? String(initial.dinosaur?.hp ?? 1) : "5",
    atk: initial ? String(initial.dinosaur?.atk ?? 0) : "2",
    def: initial ? String(initial.dinosaur?.def ?? 0) : "1",
    size: initial ? String(initial.dinosaur?.size ?? 1) : "1",
    speciesName: initial?.dinosaur?.speciesName ?? "",
    speciesFamilyId: initial?.dinosaur?.familyId ?? families[0]?.id ?? "",
    cardColor: initial?.card.color ?? "",
    cardPattern: initial?.card.cardPattern ?? "none",
  });
  const [featuresSel, setFeaturesSel] = useState<SelectedFeature[]>(
    initial?.features.map((f) => ({ ...f, value: f.value != null ? String(f.value) : "" })) ?? [],
  );
  const [art, setArt] = useState<{ url: string | null; crop: CropBox | null; size: { w: number; h: number } | null }>({
    url: initial?.card.artUrl ?? null,
    crop: initial?.card.artCrop ?? null,
    size: null,
  });
  const [featureFilter, setFeatureFilter] = useState("");
  const [sizeLen, setSizeLen] = useState("");
  const [sizeMass, setSizeMass] = useState("");
  const [saving, setSaving] = useState(false);
  const [frame, setFrame] = useState<FrameKind>("standard");

  const [cardSlug, setCardSlug] = useState<string | null>(slug ?? null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const isDino = form.cardType === "dinosaur";

  const sCalc = useMemo(() => {
    const L = Number.parseFloat(sizeLen);
    const M = Number.parseFloat(sizeMass);
    if (!Number.isFinite(L) || !Number.isFinite(M) || L <= 0 || M <= 0) return null;
    const raw = 1.5 * Math.log10(L * M);
    return { raw, rounded: Math.min(10, Math.max(1, Math.round(raw))) };
  }, [sizeLen, sizeMass]);

  const face: CardFace = useMemo(
    () => ({
      name: form.name || "Unnamed",
      biomassCost: Number(form.biomassCost) || 0,
      cardType: form.cardType,
      rulesText: form.rulesText || null,
      flavorText: form.flavorText || null,
      artUrl: art.url,
      artCrop: art.crop,
      artSize: art.size,
      color: form.cardColor || undefined,
      cardPattern: isDino ? form.cardPattern : "none",
      features: featuresSel.map((f) => ({ name: f.name, value: f.value ? Number(f.value) : null, kind: f.kind })),
      dinosaur: isDino
        ? {
            hp: Number(form.hp) || 1,
            atk: Number(form.atk) || 0,
            def: Number(form.def) || 0,
            size: Number(form.size) || 1,
            speciesName: form.speciesName || undefined,
            familyName: families.find((f) => f.id === form.speciesFamilyId)?.name,
          }
        : null,
    }),
    [form, art, featuresSel, isDino, families],
  );

  const toggleFeature = (f: FeatureOption) => {
    setFeaturesSel((sel) => {
      if (sel.some((s) => s.featureId === f.id)) return sel.filter((s) => s.featureId !== f.id);
      return [...sel, { featureId: f.id, name: f.name, kind: f.kind, valueSupported: f.valueSupported, value: "" }];
    });
  };

  const setFeatureValue = (featureId: string, value: string) =>
    setFeaturesSel((sel) => sel.map((s) => (s.featureId === featureId ? { ...s, value } : s)));

  const buildPayload = () => ({
    name: form.name,
    cardType: form.cardType,
    biomassCost: Number(form.biomassCost) || 0,
    status,
    rulesText: form.rulesText || null,
    flavorText: form.flavorText || null,
    artist: form.artist || null,
    artUrl: art.url,
    artCrop: art.crop,
    cardColor: form.cardColor || null,
    cardPattern: isDino ? form.cardPattern : "none",
    features: featuresSel.map((f) => ({ featureId: f.featureId, value: f.value ? Number(f.value) : null })),
    ...(isDino
      ? {
          hp: Number(form.hp) || 1,
          atk: Number(form.atk) || 0,
          def: Number(form.def) || 0,
          size: Number(form.size) || 1,
          speciesName: form.speciesName,
          speciesFamilyId: form.speciesFamilyId,
        }
      : {}),
  });

  const doSave = async () => {
    setSaving(true);
    setError(null);
    const result: { ok: true; slug?: string } | { ok: false; error: string } =
      mode === "create" ? await createCard(buildPayload()) : await updateCard(cardSlug ?? "", buildPayload());
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (mode === "create" && result.slug) {
      setCardSlug(result.slug);
      router.push(`/editor/${result.slug}`);
      router.refresh();
    } else {
      router.refresh();
      setSaved(true);
    }
  };

  const doStatus = async (target: string) => {
    setSaving(true);
    setError(null);
    const result = await changeCardStatus(cardSlug ?? "", target as "draft" | "playtest" | "final");
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.refresh();
    onStatusChanged?.();
  };

  const doVersion = async () => {
    setSaving(true);
    setError(null);
    const result = await saveCardVersion(cardSlug ?? "", note);
    setSaving(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNote("");
    router.refresh();
  };

  const matching = featureFilter
    ? features.filter((f) => f.name.toLowerCase().includes(featureFilter.toLowerCase()))
    : features;
  const listByKind = (kind: "trait" | "keyword") =>
    matching.filter((f) => (kind === "trait" ? f.kind === "trait" || f.kind === "both" : f.kind === "keyword"));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_400px]">
      <div className="space-y-4">
        {error && <p className="rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">{error}</p>}

        <label className={labelCls}>
          Name
          <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className={labelCls}>
            Card type
            <Dropdown
              value={form.cardType}
              onChange={(v) => set("cardType", v)}
              options={CARD_TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))}
              triggerClassName={inputCls}
            />
          </label>
          <label className={labelCls}>
            Biomass cost
            <input
              className={inputCls}
              type="number"
              min={0}
              max={99}
              value={form.biomassCost}
              onChange={(e) => set("biomassCost", e.target.value)}
            />
          </label>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-mute">Card color</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => set("cardColor", "")}
              className={`rounded-md border px-2.5 py-1.5 text-xs ${
                form.cardColor === "" ? "border-line-strong bg-panel-hi text-ink" : "border-line text-mute hover:text-ink"
              }`}
              data-tip="Use the palette of the card type"
            >
              Type default
            </button>
            <ColorPickerButton presets={FRAME_PRESETS} value={form.cardColor} onSelect={(hex) => set("cardColor", hex)} />
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-mute">Artwork</p>
          <CropUploader
            slug={mode === "edit" ? cardSlug : null}
            artUrl={art.url}
            crop={art.crop}
            artWindow={frame === "full" ? { w: 750 - 12, h: 1050 - 12 } : { w: 750 - 28 * 2, h: isDino ? 380 : 420 }}
            onChange={(url, crop, size) => setArt({ url, crop, size })}
          />
        </div>

        {isDino && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-panel p-3 sm:grid-cols-4">
            {(["hp", "atk", "def", "size"] as const).map((key) => (
              <label key={key} className={labelCls}>
                {key.toUpperCase()}
                <input
                  className={inputCls}
                  type="number"
                  min={key === "hp" ? 1 : 0}
                  max={key === "size" ? 10 : 99}
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                />
              </label>
            ))}
          </div>
        )}

        {isDino && (
          <div className="rounded-lg border border-line bg-panel p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-mute">Size calculator</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className={labelCls}>
                Length (m)
                <input
                  className={inputCls}
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  placeholder="e.g. 12.3"
                  value={sizeLen}
                  onChange={(e) => setSizeLen(e.target.value)}
                />
              </label>
              <label className={labelCls}>
Mass (kg)
                <input
                  className={inputCls}
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  placeholder="e.g. 7000"
                  value={sizeMass}
                  onChange={(e) => setSizeMass(e.target.value)}
                />
              </label>
              <div className={labelCls}>
                <span className="text-xs font-medium text-mute">Calculated size (S)</span>
                <div className="flex items-baseline gap-2 rounded-md border border-line bg-field px-3 py-1.5">
                  <span className="text-lg font-semibold text-ink">{sCalc ? sCalc.rounded : "—"}</span>
                  {sCalc && <span className="text-xs text-faint">raw {sCalc.raw.toFixed(2)}</span>}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-faint">
              S = 1.5 × log₁₀(L × M). A dinosaur&apos;s board presence from visual footprint (length) and bulk (mass);
              base-10 log compresses exponential mass differences, ×1.5 spreads it onto the 1–10 scale.
            </p>
          </div>
        )}

        {isDino && (
          <div className="grid grid-cols-2 gap-3">
            <label className={labelCls}>
              Species
              <input
                className={inputCls}
                placeholder="e.g. Tyrannosaurus rex"
                value={form.speciesName}
                onChange={(e) => set("speciesName", e.target.value)}
              />
            </label>
            <label className={labelCls}>
              Species family
              <Dropdown
                value={form.speciesFamilyId}
                onChange={(v) => set("speciesFamilyId", v)}
                options={families.map((f) => ({ value: f.id, label: f.name }))}
                triggerClassName={inputCls}
              />
            </label>
          </div>
        )}

        <label className={labelCls}>
          Rules text
          <ResizableTextarea
            className={`${inputCls} min-h-24`}
            value={form.rulesText}
            onChange={(e) => set("rulesText", e.target.value)}
          />
        </label>

        <label className={labelCls}>
          Flavor text
          <ResizableTextarea
            className={`${inputCls} min-h-16`}
            minHeight={64}
            value={form.flavorText}
            onChange={(e) => set("flavorText", e.target.value)}
          />
        </label>

        <label className={labelCls}>
          Artist
          <input className={inputCls} value={form.artist} onChange={(e) => set("artist", e.target.value)} />
        </label>

        <div>
          <p className="mb-1 text-xs font-medium text-mute">Traits</p>
          <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
            {listByKind("trait").map((f) => {
              const sel = featuresSel.find((s) => s.featureId === f.id);
              return (
                <Checkbox
                  key={f.id}
                  checked={!!sel}
                  onChange={() => toggleFeature(f)}
                  label={<span className="text-ink">{f.name}</span>}
                />
              );
            })}
            {listByKind("trait").length === 0 && (
              <p className="px-2 py-1 text-xs text-mute">No traits match.</p>
            )}
          </div>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-mute">Keywords</p>
          <input
            className={`${inputCls} mb-2`}
            value={featureFilter}
            onChange={(e) => setFeatureFilter(e.target.value)}
            placeholder="Filter features…"
          />
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
            {listByKind("keyword").map((f) => {
              const sel = featuresSel.find((s) => s.featureId === f.id);
              return (
                <Checkbox
                  key={f.id}
                  checked={!!sel}
                  onChange={() => toggleFeature(f)}
                  label={<span className="text-ink">{f.name}</span>}
                  trailing={
                    f.valueSupported && sel ? (
                      <input
                        className="w-16 rounded border border-line bg-field px-1.5 py-0.5 text-sm"
                        type="number"
                        min={1}
                        placeholder="value"
                        value={sel.value}
                        onChange={(e) => setFeatureValue(f.id, e.target.value)}
                      />
                    ) : undefined
                  }
                />
              );
            })}
            {listByKind("keyword").length === 0 && (
              <p className="px-2 py-1 text-xs text-mute">No keywords match.</p>
            )}
          </div>
        </div>

        {isDino && (
          <div>
            <p className="mb-1 text-xs font-medium text-mute">Card Patterns</p>
            <Dropdown
              value={form.cardPattern}
              onChange={(value) => {
                const pattern = CARD_PATTERNS.find((item) => item === value);
                if (pattern) set("cardPattern", pattern);
              }}
              options={CARD_PATTERNS.map((pattern) => ({
                value: pattern,
                label: pattern[0].toUpperCase() + pattern.slice(1),
              }))}
              triggerClassName={inputCls}
            />
            {frame === "full" && <p className="mt-1 text-xs text-faint">Patterns are hidden in Full art.</p>}
          </div>
        )}

        <div className="flex items-center gap-3 border-t border-line pt-4">
          <button
            onClick={doSave}
            disabled={saving}
            className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-ink hover:bg-white disabled:opacity-50"
          >
            {saving ? "Saving…" : mode === "create" ? "Create card" : "Save changes"}
          </button>
          {mode === "edit" && <span className="text-xs text-mute">{saved ? "Saved" : ""}</span>}
        </div>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-xl border border-line bg-panel p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-mute">Live preview</p>
          <FacePreview card={face} frame={frame} onFrameChange={setFrame} />
        </div>

        {mode === "edit" && (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl border border-line bg-panel p-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-mute">
                Status: <span className="text-ink">{status}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {(["draft", "playtest", "final"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => doStatus(s)}
                    disabled={saving || s === status}
                    className={`rounded-md px-3 py-1.5 text-sm ${
                      s === status
                        ? "bg-panel-hi text-mute"
                        : "border border-line text-ink hover:bg-panel-hi"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-faint">
                Changing status snapshots a version. Save the form first if you want the snapshot to include recent edits.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-panel p-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-mute">Snapshot manually</p>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  placeholder="Note (optional)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button
                  onClick={doVersion}
                  disabled={saving}
                  className="shrink-0 rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:bg-panel-hi disabled:opacity-50"
                >
                  Save version
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
