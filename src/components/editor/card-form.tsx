"use client";

import { SpeciesFamilyIcon } from "@/components/editor/species-family-icon";

import { useEffect, useMemo, useRef, useState } from "react";
import { withBasePath } from "@/lib/base-path";
import { CardVersionHistory } from "./card-version-history";
import { HelpTooltip, StatusHelp } from "./status-help";
import { SAVE_UNCONFIRMED_MESSAGE } from "@/lib/database-errors";

import { FacePreview, type FrameKind } from "@/components/editor/face-preview";
import { draftFace, initialEditorDraft, type DraftArtwork, type EditorDraft } from "@/lib/editor-draft";
import { editorDraftKey, enrichDraftArtwork } from "@/lib/unsaved-card";
import { useEditorLeaveProtection } from "./editor-navigation-guard";
import { useEditorHistory } from "./use-editor-history";
import { canonicalFeatureOrder, isTraitFeature } from "@/lib/feature-order";
import { textOverflowMessage } from "@/lib/card-text-layout";
import { CropUploader } from "@/components/editor/crop-uploader";
import { Checkbox } from "@/components/ui/checkbox";
import { ColorPickerButton } from "@/components/ui/color-picker";
import { Dropdown } from "@/components/ui/dropdown";
import { ResizableTextarea } from "@/components/ui/resizable-textarea";
import { changeCardStatus, createCard, saveCardVersion, updateCard, type SavedCardVersion } from "@/db/actions";
import type { CardEditDTO } from "@/db/queries";
import { CARD_TYPES } from "@/lib/schemas";
import { CARD_PATTERNS } from "@/lib/card-patterns";
import { validateCardInput, type CardFieldErrors } from "@/lib/card-validation";

export type FeatureOption = { id: string; name: string; kind: string; group?: string | null; slug?: string; valueSupported: boolean };

const fieldLabels: Record<keyof EditorDraft["fields"], string> = {
  name: "name", cardType: "card type", biomassCost: "biomass cost", rulesText: "rules text",
  flavorText: "flavor text", artist: "artist", hp: "HP", atk: "ATK", def: "DEF", size: "size",
  speciesName: "species", speciesFamilyId: "tribe", cardColor: "card color", cardPattern: "card pattern",
};

const inputCls =
  "w-full rounded-[3px] border border-line bg-field px-2.5 py-1.5 text-sm text-ink placeholder-faint focus:border-line-strong focus:outline-none";

const labelCls = "flex flex-col gap-1 text-sm font-medium text-mute";

function CardFieldError({ field, message }: { field: string; message?: string }) {
  return message ? <span id={`card-${field}-error`} className="text-xs font-normal text-red-300">{message}</span> : null;
}

export function CardForm({
  initial,
  features,
  families,
  cardType,
  status,
  slug,
  onStatusChanged,
  justCreated = false,
  initialVersions = [],
}: {
  initial: CardEditDTO | null;
  features: FeatureOption[];
  families: { id: string; name: string }[];
  cardType?: string;
  status?: string;
  slug?: string;
  onStatusChanged?: () => void;
  justCreated?: boolean;
  initialVersions?: SavedCardVersion[];
}) {
  const [versions, setVersions] = useState(initialVersions);
  const [currentStatus, setCurrentStatus] = useState(status ?? "draft");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(justCreated ? "Card created." : null);
  const [fieldErrors, setFieldErrors] = useState<CardFieldErrors>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const fieldsRef = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!justCreated) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("created");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [justCreated]);
  const [note, setNote] = useState("");
  const editor = useEditorHistory(initialEditorDraft(initial, cardType ?? "dinosaur", ""));
  const inferredArtwork = useRef(new Map<string | null, DraftArtwork>());
  const [savedDraft, setSavedDraft] = useState(() => editor.draft);
  const { fields: form, features: featuresSel, art } = editor.draft;
  const [colorPreview, setColorPreview] = useState<string | null>(null);
  const [artBusy, setArtBusy] = useState(false);
  const [artPreview, setArtPreview] = useState<DraftArtwork | null>(null);
  const [resetToken, setResetToken] = useState(0);
  const [traitFilter, setTraitFilter] = useState("");
  const [keywordFilter, setKeywordFilter] = useState("");
  const [sizeLen, setSizeLen] = useState("");
  const [sizeMass, setSizeMass] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveUncertain, setSaveUncertain] = useState(false);
  useEditorLeaveProtection({
    dirty: saveUncertain || editorDraftKey(editor.draft) !== editorDraftKey(savedDraft),
    uploading: artBusy, note: note.length > 0, saving,
  });
  const onArtMetadata = (metadata: DraftArtwork) => {
    inferredArtwork.current.set(metadata.url, metadata);
    editor.metadata(metadata);
    setSavedDraft(current => enrichDraftArtwork(current, metadata));
  };
  const [frame, setFrame] = useState<FrameKind>("standard");

  const [cardSlug, setCardSlug] = useState<string | null>(slug ?? null);


  const isDino = form.cardType === "dinosaur";

  const sCalc = useMemo(() => {
    const L = Number.parseFloat(sizeLen);
    const M = Number.parseFloat(sizeMass);
    if (!Number.isFinite(L) || !Number.isFinite(M) || L <= 0 || M <= 0) return null;
    const raw = 1.5 * Math.log10(L * M);
    return { raw, rounded: Math.min(10, Math.max(1, Math.round(raw))) };
  }, [sizeLen, sizeMass]);

  const committedFace = draftFace(editor.draft, families);
  const face = draftFace({ ...editor.draft, fields: { ...form, cardColor: colorPreview ?? form.cardColor }, art: artPreview ?? art }, families);
  const overflow = textOverflowMessage(committedFace);
  const travel = (cursor: number) => {
    setArtPreview(null); setColorPreview(null); setResetToken(token => token + 1);
    setSaved(null); setError(null); setFieldErrors({}); editor.travel(cursor);
  };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "r") return;
      const transient = event.target instanceof Element && (event.target.closest('[data-editor-transient]') || event.target.getAttribute('aria-expanded') === 'true');
      if (key === "z" && transient) return;
      event.preventDefault();
      if (saving) return;
      travel(editor.history.cursor + (key === "r" || event.shiftKey ? 1 : -1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const toggleFeature = (feature: FeatureOption) => {
    const next = featuresSel.some((item) => item.featureId === feature.id)
      ? featuresSel.filter((item) => item.featureId !== feature.id)
      : [...featuresSel, { featureId: feature.id, name: feature.name, kind: feature.kind, group: feature.group, slug: feature.slug, valueSupported: feature.valueSupported, value: "" }];
    editor.change(draft => ({ ...draft, features: next }), `Toggle ${feature.name}`);
    setSaved(null);
    recheck(form, next);
  };
  const setFeatureValue = (featureId: string, value: string) => {
    const next = featuresSel.map((item) => item.featureId === featureId ? { ...item, value } : item);
    editor.change(draft => ({ ...draft, features: next }), "Edit keyword value", `feature:${featureId}`);
    setSaved(null);
    recheck(form, next);
  };

  const numeric = (value: string) => value.trim() === "" ? Number.NaN : Number(value);
  const buildPayload = (values = form, selectedFeatures = featuresSel) => ({
    name: values.name,
    cardType: values.cardType,
    biomassCost: numeric(values.biomassCost),
    status: currentStatus,
    rulesText: values.rulesText || null,
    flavorText: values.flavorText || null,
    artist: values.artist || null,
    artUrl: art.url,
    artCrop: art.crop,
    artSize: art.size,
    cardColor: values.cardColor || null,
    cardPattern: values.cardType === "dinosaur" ? values.cardPattern : "none",
    features: selectedFeatures.map((f) => ({ featureId: f.featureId, value: f.value ? Number(f.value) : null })),
    ...(values.cardType === "dinosaur"
      ? {
          hp: numeric(values.hp),
          atk: numeric(values.atk),
          def: numeric(values.def),
          size: numeric(values.size),
          speciesName: values.speciesName,
          speciesFamilyId: values.speciesFamilyId,
        }
      : {}),
  });

  const recheck = (values: typeof form, selectedFeatures = featuresSel) => {
    if (!hasSubmitted) return;
    const result = validateCardInput(buildPayload(values, selectedFeatures), features);
    setFieldErrors(result.ok ? {} : result.fieldErrors);
    setError(result.ok ? null : result.error);
  };
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    const next = { ...form, [key]: value };
    editor.change(draft => ({ ...draft, fields: next }), `Edit ${fieldLabels[key]}`, key);
    setSaved(null);
    recheck(next);
  };
  const fieldProps = (field: string) => ({
    id: `card-${field}`,
    "aria-invalid": Boolean(fieldErrors[field]),
    "aria-describedby": fieldErrors[field] ? `card-${field}-error` : undefined,
    className: fieldErrors[field] ? `${inputCls.replace("focus:border-line-strong", "focus:border-red-400")} border-red-400` : inputCls,
  });
  const showErrors = (message: string, errors: CardFieldErrors = {}) => {
    setError(message);
    setFieldErrors(errors);
    if (Object.keys(errors).some(field => field === "features" || field.startsWith("feature-"))) setKeywordFilter("");
    requestAnimationFrame(() => fieldsRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  const doSave = async () => {
    if (artBusy) return;
    setHasSubmitted(true);
    setSaved(null);
    const submittedDraft = editor.draft;
    const payload = buildPayload();
    const validated = validateCardInput(payload, features);
    if (!validated.ok) {
      showErrors(validated.error, validated.fieldErrors);
      return;
    }
    if (overflow) { showErrors(overflow); return; }
    setSaving(true);
    setError(null);
    setFieldErrors({});
    let submitted = false;
    try {
      await editor.protect();
      submitted = true;
      const result = !cardSlug ? await createCard(payload) : await updateCard(cardSlug ?? "", payload);
      if (!result.ok) {
        showErrors(result.error, result.fieldErrors);
        return;
      }
      const metadata = inferredArtwork.current.get(submittedDraft.art.url);
      setSavedDraft(metadata ? enrichDraftArtwork(submittedDraft, metadata) : submittedDraft);
      setSaveUncertain(false);
      if (!cardSlug && "slug" in result && typeof result.slug === "string") {
        setCardSlug(result.slug);
        window.history.replaceState(null, "", withBasePath(`/editor/${result.slug}`));
        setSaved("Card created.");
      } else {
        setSaved("Changes saved.");
      }
    } catch (error) {
      if (submitted) setSaveUncertain(true);
      setError(submitted ? SAVE_UNCONFIRMED_MESSAGE : error instanceof Error && error.message.startsWith("The database is busy") ? error.message : "The card was not sent. Your draft is still here. Wait a moment, then try again.");
    } finally {
      setSaving(false);
    }
  };

  const doStatus = async (target: "draft" | "playtest" | "final") => {
    setSaved(null); setSaving(true); setError(null);
    try {
      const result = await changeCardStatus(cardSlug ?? "", target);
      if (!result.ok) { setError(result.error); return; }
      setCurrentStatus(target);
      const version = result.version;
      if (version) setVersions(current => [version, ...current]);
      setSaved("Status changed.");
      onStatusChanged?.();
    } catch { setError(SAVE_UNCONFIRMED_MESSAGE); }
    finally { setSaving(false); }
  };

  const doVersion = async () => {
    setSaving(true); setError(null);
    const submittedNote = note;
    try {
      const result = await saveCardVersion(cardSlug ?? "", submittedNote);
      if (!result.ok) { setError(result.error); return; }
      const version = result.version;
      if (version) setVersions(current => [version, ...current]);
      setNote(current => current === submittedNote ? "" : current); setSaved("Version saved.");
    } catch { setError(SAVE_UNCONFIRMED_MESSAGE); }
    finally { setSaving(false); }
  };

  const listByKind = (kind: "trait" | "keyword") => {
    const query = (kind === "trait" ? traitFilter : keywordFilter).trim().toLowerCase();
    return canonicalFeatureOrder(features).filter((feature) =>
      (kind === "trait" ? isTraitFeature(feature) : feature.kind === "keyword") &&
      feature.name.toLowerCase().includes(query)
    );
  };

  return (
    <>
    <h1 className="mb-6 text-2xl font-bold tracking-tight">{cardSlug ? <>Edit card: <span className="text-mute">{form.name}</span></> : "New card"}</h1>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-12">
      <fieldset ref={fieldsRef} onBlur={() => editor.breakGroup()} disabled={saving} className="min-w-0 space-y-4">
        <legend className="sr-only">Card details</legend>
        <h2 className="text-base font-semibold text-ink">Card details</h2>
        {error && <div role="alert" className="rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
          <p>{error}</p>
          {Object.keys(fieldErrors).length > 0 && <ul className="mt-1 list-disc pl-4">{Object.entries(fieldErrors).map(([field, message]) => <li key={field}><a href={`#card-${field}`} onClick={(event) => { event.preventDefault(); document.getElementById(`card-${field}`)?.focus(); }} className="underline underline-offset-2">{message}</a></li>)}</ul>}
        </div>}

        <label className={labelCls}>
          Name
          <input {...fieldProps("name")} value={form.name} onChange={(e) => set("name", e.target.value)} />
          <CardFieldError field="name" message={fieldErrors.name} />
        </label>

        <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
          <label className={labelCls}>
            Card type
            <Dropdown
              ariaLabel="Card type"
              value={form.cardType}
              onChange={(v) => set("cardType", v)}
              options={CARD_TYPES.map((t) => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))}
              triggerClassName={inputCls}
            />
          </label>
          <label className={labelCls}>
            Biomass cost
            <input
              {...fieldProps("biomassCost")}
              type="number"
              min={0}
              max={99}
              value={form.biomassCost}
              onChange={(e) => set("biomassCost", e.target.value)}
            />
              <CardFieldError field="biomassCost" message={fieldErrors.biomassCost} />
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
            <ColorPickerButton key={resetToken} value={form.cardColor} onPreview={setColorPreview} onSelect={(hex) => { editor.change(draft => ({ ...draft, fields: { ...draft.fields, cardColor: hex } }), "Apply card color"); setSaved(null); }} />
          </div>
        </div>

        <div className="space-y-3 border-t border-line pt-6">
          <h2 className="text-base font-semibold text-ink">Artwork</h2>
          <CropUploader
            sessionId={editor.sessionId}
            resetToken={resetToken}
            artUrl={(artPreview ?? art).url}
            crop={(artPreview ?? art).crop}
            artWindow={frame === "full" ? { w: 750 - 12, h: 1050 - 12 } : { w: 750 - 28 * 2, h: isDino ? 380 : 420 }}
            onPreview={setArtPreview}
            onMetadata={onArtMetadata}
            onBusyChange={setArtBusy}
            onCommit={(art, label) => { setArtPreview(null); editor.change(draft => ({ ...draft, art }), label); setSaved(null); }}
          />
        </div>

        {isDino && (
          <div className="border-t border-line pt-6">
            <h2 className="mb-4 text-base font-semibold text-ink">Dinosaur</h2>
            <div className="grid grid-cols-4 gap-3">
            {(["hp", "atk", "def", "size"] as const).map((key) => (
              <label key={key} className={labelCls}>
                {key.toUpperCase()}
                <input
                  {...fieldProps(key)}
                  type="number"
                  min={key === "hp" || key === "size" ? 1 : 0}
                  max={key === "size" ? 10 : 99}
                  value={form[key]}
                  onChange={(e) => set(key, e.target.value)}
                />
                <CardFieldError field={key} message={fieldErrors[key]} />
              </label>
            ))}
            </div>
          </div>
        )}

        {isDino && (
          <details>
            <summary className="cursor-pointer text-sm text-mute">Size calculator</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className={labelCls}>
                Length (m)
                <input
                  data-editor-transient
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
                  data-editor-transient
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
                <div className="flex items-baseline gap-2 border-b border-line px-1 py-1.5">
                  <span className="text-lg font-semibold text-ink">{sCalc ? sCalc.rounded : "-"}</span>
                  {sCalc && <span className="text-xs text-faint">unrounded {sCalc.raw.toFixed(2)}</span>}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-faint">
              Uses S = 1.5 × log₁₀(length × mass), rounded to the 1–10 scale.
            </p>
          </details>
        )}

        {isDino && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className={labelCls}>
              Species
              <input
                {...fieldProps("speciesName")}
                placeholder="e.g. Tyrannosaurus rex"
                value={form.speciesName}
                onChange={(e) => set("speciesName", e.target.value)}
              />
              <CardFieldError field="speciesName" message={fieldErrors.speciesName} />
            </label>
            <div className={labelCls}>
              <span>Tribe</span>
              <Dropdown
                value={form.speciesFamilyId}
                onChange={(v) => set("speciesFamilyId", v)}
                ariaLabel="Tribe"
                id="card-speciesFamilyId"
                ariaInvalid={Boolean(fieldErrors.speciesFamilyId)}
                ariaDescribedBy={fieldErrors.speciesFamilyId ? "card-speciesFamilyId-error" : undefined}
                options={[{ value: "", label: "Choose a tribe" }, ...families.map((f) => ({
                  value: f.id,
                  searchText: f.name,
                  label: <span className="inline-flex min-w-0 items-center gap-2"><SpeciesFamilyIcon name={f.name} decorative /><span>{f.name}</span></span>,
                }))]}
                triggerClassName={`${inputCls} flex items-center justify-between gap-2 ${fieldErrors.speciesFamilyId ? "border-red-400" : ""}`}
              />
              <CardFieldError field="speciesFamilyId" message={fieldErrors.speciesFamilyId} />
              <p className="text-xs text-mute">Changing the tribe affects every card with the same species.</p>
            </div>
          </div>
        )}

        <h2 className="border-t border-line pt-6 text-base font-semibold text-ink">Text</h2>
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

        <h2 className="border-t border-line pt-6 text-base font-semibold text-ink">Traits and keywords</h2>
        <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-sm font-medium text-mute">Traits</p>
          <input
            type="search"
            aria-label="Search traits"
            data-editor-transient
            className={`${inputCls} mb-2`}
            value={traitFilter}
            onChange={(event) => setTraitFilter(event.target.value)}
            placeholder="Filter traits"
          />
          <div className="max-h-32 space-y-1 overflow-y-auto rounded-[3px] border border-line p-2">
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
              <p className="px-2 py-1 text-xs text-mute">No traits found.</p>
            )}
          </div>
        </div>

        <div>
          <p className="mb-1 text-sm font-medium text-mute">Keywords</p>
          <input
            data-editor-transient
            className={`${inputCls} mb-2`}
            type="search"
            aria-label="Search keywords"
            value={keywordFilter}
            onChange={(event) => setKeywordFilter(event.target.value)}
            placeholder="Filter keywords"
          />
          <div id="card-features" tabIndex={-1} aria-invalid={Boolean(fieldErrors.features)} aria-describedby={fieldErrors.features ? "card-features-error" : undefined} className="max-h-40 space-y-1 overflow-y-auto rounded-[3px] border border-line p-2">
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
                      <span className="flex flex-col items-end gap-1">
                        <input
                        id={`card-feature-${f.id}`}
                        aria-label={`${f.name} value`}
                        aria-invalid={Boolean(fieldErrors[`feature-${f.id}`])}
                        aria-describedby={fieldErrors[`feature-${f.id}`] || (f.slug === "crush" && !sel.value) ? `card-feature-${f.id}-error` : undefined}
                        className={`w-16 rounded border bg-field px-1.5 py-0.5 text-sm ${fieldErrors[`feature-${f.id}`] ? "border-red-400" : "border-line"}`}
                        type="number"
                        min={1}
                        step={1}
                        placeholder="value"
                        value={sel.value}
                        onChange={(e) => setFeatureValue(f.id, e.target.value)}
                        />
                        <CardFieldError field={`feature-${f.id}`} message={fieldErrors[`feature-${f.id}`] ?? (f.slug === "crush" && !sel.value ? "Choose a Crush value before saving." : undefined)} />
                      </span>
                    ) : undefined
                  }
                />
              );
            })}
            {listByKind("keyword").length === 0 && (
              <p className="px-2 py-1 text-xs text-mute">No keywords found.</p>
            )}
          </div>
          <CardFieldError field="features" message={fieldErrors.features} />
        </div>
        </div>

        {isDino && (
          <div>
            <p className="mb-1 text-xs font-medium text-mute">Card patterns</p>
            <Dropdown
              ariaLabel="Card patterns"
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
            {frame === "full" && <p className="mt-1 text-xs text-faint">Full art hides patterns.</p>}
          </div>
        )}

        <div className="flex items-center gap-3 border-t border-line pt-4">
          <button
            onClick={doSave}
            disabled={saving || artBusy}
            className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-ink hover:bg-white disabled:opacity-50"
          >
            {saving ? "Saving…" : !cardSlug ? "Create card" : "Save changes"}
          </button>
          <span role="status" className="text-sm text-emerald-300">{saved}</span>
        </div>
      </fieldset>

      <div className="border-t border-line pt-6 lg:sticky lg:top-6 lg:self-start lg:border-0 lg:pt-0">
        <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-line pb-3">
          <div className="flex gap-3">
            <button type="button" onClick={() => travel(editor.history.cursor - 1)} disabled={saving || editor.history.cursor === 0} className="py-1.5 text-sm text-mute hover:text-ink disabled:opacity-40" title="Ctrl+Z">Undo</button>
            <button type="button" onClick={() => travel(editor.history.cursor + 1)} disabled={saving || editor.history.cursor === editor.history.entries.length - 1} className="py-1.5 text-sm text-mute hover:text-ink disabled:opacity-40" title="Ctrl+R or Ctrl+Shift+Z">Redo</button>
          </div>
          <details className="relative ml-auto text-sm text-mute">
            <summary className="cursor-pointer">Edit history ({editor.history.entries.length - 1})</summary>
            <div className="absolute right-0 z-30 mt-2 w-64 rounded border border-line bg-field p-2 shadow-lg">
            <ol className="max-h-48 overflow-auto">{editor.history.entries.map((entry, index) => <li key={index}><button type="button" disabled={saving} aria-current={index === editor.history.cursor ? 'step' : undefined} onClick={() => travel(index)} className={`w-full rounded px-2 py-1.5 text-left ${index === editor.history.cursor ? 'bg-panel-hi text-ink' : index > editor.history.cursor ? 'text-faint' : ''}`}>{index}. {entry.label}</button></li>)}</ol>
            <p className="mt-2 max-w-64 text-xs">This card, this tab. Saving keeps history. Leaving or reloading clears it.</p>
            </div>
          </details>
          {editor.notice && <p role="status" className="mt-2 text-xs text-mute">{editor.notice}</p>}
        </div>
        {overflow && <p role="alert" className="mb-4 rounded border border-red-900 bg-red-950/60 p-3 text-sm text-red-300">{overflow}</p>}

        <div>
          <h2 className="mb-3 text-base font-semibold text-ink">Live preview</h2>
          <FacePreview card={face} frame={frame} onFrameChange={setFrame} />
        </div>

        {cardSlug && (
          <div className="mt-4 space-y-4">
            <div className="border-t border-line pt-5">
              <h2 className="mb-2 text-base font-semibold text-ink">Status</h2>
              <div className="flex flex-wrap gap-2">
                {(["draft", "playtest", "final"] as const).map((s) => (
                  <span key={s} className="inline-flex items-center gap-1.5">
                  <button
                    onClick={() => doStatus(s)}
                    disabled={saving || s === currentStatus}
                    aria-pressed={s === currentStatus}
                    className={`border-b-2 py-1.5 text-sm capitalize ${
                      s === currentStatus
                        ? "border-accent text-ink"
                        : "border-transparent text-mute hover:text-ink"
                    }`}
                  >
                    {s}
                  </button>
                  <StatusHelp status={s} />
                  </span>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-mute">
                <p>Each status change creates a version of the saved card.</p>
                <HelpTooltip label="Status versions" text="Save changes first to include your edits." />
              </div>
            </div>

            <div className="border-t border-line pt-5">
              <h2 className="mb-3 text-base font-semibold text-ink">Save a version</h2>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  data-editor-transient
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
    <CardVersionHistory versions={versions} />
    </>
  );
}
