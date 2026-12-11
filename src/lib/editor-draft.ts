import type { CardEditDTO } from "@/db/queries";
import type { CardFace } from "@/components/cards/card-face";

export type SelectedFeature = { featureId: string; name: string; kind: string; group?: string | null; slug?: string; valueSupported: boolean; value: string };
export type DraftArtwork = { url: string | null; crop: { x: number; y: number; w: number; h: number } | null; size: { w: number; h: number } | null };
export function initialEditorDraft(initial: CardEditDTO | null, cardType: string, familyId: string) {
  return {
    fields: {
      name: initial?.card.name ?? "", cardType: initial?.card.cardType ?? cardType,
      biomassCost: initial ? String(initial.card.biomassCost) : "0",
      rulesText: initial?.card.rulesText ?? "", flavorText: initial?.card.flavorText ?? "", artist: initial?.card.artist ?? "",
      hp: initial ? String(initial.dinosaur?.hp ?? 1) : "5", atk: initial ? String(initial.dinosaur?.atk ?? 0) : "2",
      def: initial ? String(initial.dinosaur?.def ?? 0) : "1", size: initial ? String(initial.dinosaur?.size ?? 1) : "1",
      speciesName: initial?.dinosaur?.speciesName ?? "", speciesFamilyId: initial?.dinosaur?.familyId ?? familyId,
      cardColor: initial?.card.color ?? "", cardPattern: initial?.card.cardPattern ?? "none",
    },
    features: initial?.features.map((feature): SelectedFeature => ({ ...feature, value: feature.value != null ? String(feature.value) : "" })) ?? [],
    art: { url: initial?.card.artUrl ?? null, crop: initial?.card.artCrop ?? null, size: initial?.card.artSize ?? null },
  };
}
export type EditorDraft = ReturnType<typeof initialEditorDraft>;
export function draftFace(draft: EditorDraft, families: { id: string; name: string }[]): CardFace {
  const { fields: form, features, art } = draft;
  const numeric = (value: string, fallback: number) => Number(value) || fallback;
  return {
    name: form.name || "Untitled", cardType: form.cardType, biomassCost: numeric(form.biomassCost, 0),
    rulesText: form.rulesText, flavorText: form.flavorText, artUrl: art.url, artCrop: art.crop, artSize: art.size,
    color: form.cardColor || null, cardPattern: form.cardType === "dinosaur" ? form.cardPattern : "none",
    features: features.map((feature) => ({ name: feature.name, kind: feature.kind, group: feature.group, slug: feature.slug, value: feature.value ? Number(feature.value) : null })),
    dinosaur: form.cardType === "dinosaur" ? { hp: numeric(form.hp, 1), atk: numeric(form.atk, 0), def: numeric(form.def, 0), size: numeric(form.size, 1), speciesName: form.speciesName || undefined, familyName: families.find((family) => family.id === form.speciesFamilyId)?.name } : null,
  };
}
