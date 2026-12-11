import type { DraftArtwork, EditorDraft } from './editor-draft';

export type EditorLeaveState = { dirty: boolean; uploading: boolean; note: boolean; saving: boolean };
export const hasUnsavedEditorWork = (state: EditorLeaveState) => state.dirty || state.uploading || state.note;
export const shouldProtectEditor = (state: EditorLeaveState) => hasUnsavedEditorWork(state) || state.saving;

export function editorDraftKey(draft: EditorDraft) {
  return JSON.stringify({
    fields: Object.entries(draft.fields).sort(([a], [b]) => a.localeCompare(b)),
    features: draft.features.map(({ featureId, value }) => ({ featureId, value })).sort((a, b) => a.featureId.localeCompare(b.featureId)),
    art: { url: draft.art.url, crop: draft.art.crop ? [draft.art.crop.x, draft.art.crop.y, draft.art.crop.w, draft.art.crop.h] : null, size: draft.art.size ? [draft.art.size.w, draft.art.size.h] : null },
  });
}

export function enrichDraftArtwork(draft: EditorDraft, art: DraftArtwork): EditorDraft {
  if (draft.art.url !== art.url) return draft;
  return { ...draft, art: { ...draft.art, crop: draft.art.crop ?? art.crop, size: art.size } };
}

export function unsavedEditorMessage(state: EditorLeaveState) {
  const count = Number(state.dirty) + Number(state.uploading) + Number(state.note);
  if (count > 1) return 'You have unfinished work in this editor. Leaving may interrupt an upload and will discard unsaved edits or notes.';
  if (state.uploading) return 'Artwork is still uploading, are you sure you want to leave?';
  if (state.note) return 'Your version note hasn’t been submitted. Leaving will discard it.';
  return 'Your card has unsaved changes. Are you sure you want to leave?';
}
