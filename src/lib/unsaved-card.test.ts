import assert from 'node:assert/strict';
import test from 'node:test';
import { initialEditorDraft } from './editor-draft';
import { currentValue, recordEdit, startHistory, travelHistory } from './editor-history';
import { editorDraftKey, enrichDraftArtwork, shouldProtectEditor, unsavedEditorMessage } from './unsaved-card';

test('returning to saved contents clears dirty state regardless of history position', () => {
  const initial = initialEditorDraft(null, 'dinosaur', 'family');
  const first = { ...initial, fields: { ...initial.fields, name: 'Gallimimus' } };
  let history = recordEdit(startHistory(initial), first, 'Name');
  const savedKey = editorDraftKey(currentValue(history));
  history = recordEdit(history, { ...first, fields: { ...first.fields, name: 'Oviraptor' } }, 'Name');
  assert.notEqual(editorDraftKey(currentValue(history)), savedKey);
  history = travelHistory(history, 1);
  assert.equal(editorDraftKey(currentValue(history)), savedKey);
  history = travelHistory(history, 0);
  assert.notEqual(editorDraftKey(currentValue(history)), savedKey);
});

test('passive artwork metadata enriches the baseline without hiding a user crop change', () => {
  const initial = { ...initialEditorDraft(null, 'dinosaur', ''), art: { url: '/art/test.webp', crop: null, size: null } };
  const metadata = { url: '/art/test.webp', crop: { x: 0, y: 0, w: 1, h: 1 }, size: { w: 1000, h: 800 } };
  const baseline = enrichDraftArtwork(initial, metadata);
  assert.equal(editorDraftKey(enrichDraftArtwork(initial, metadata)), editorDraftKey(baseline));
  const changed = { ...baseline, art: { ...baseline.art, crop: { x: .1, y: .1, w: .5, h: .5 } } };
  assert.notEqual(editorDraftKey(enrichDraftArtwork(changed, metadata)), editorDraftKey(baseline));
  assert.equal(enrichDraftArtwork(changed, { ...metadata, url: '/art/other.webp' }), changed);
});

test('feature order is not an edit but feature values and committed colors are', () => {
  const feature = (featureId: string, value: string) => ({ featureId, value, name: featureId, kind: 'keyword', valueSupported: true });
  const draft = { ...initialEditorDraft(null, 'dinosaur', ''), features: [feature('a', '1'), feature('b', '2')] };
  assert.equal(editorDraftKey(draft), editorDraftKey({ ...draft, features: [...draft.features].reverse() }));
  assert.notEqual(editorDraftKey(draft), editorDraftKey({ ...draft, features: [feature('a', '2'), feature('b', '2')] }));
  assert.notEqual(editorDraftKey(draft), editorDraftKey({ ...draft, fields: { ...draft.fields, cardColor: '#123456' } }));
});

test('unsaved notes, pending uploads and writes are protected with the approved copy', () => {
  const clean = { dirty: false, note: false, uploading: false, saving: false };
  assert.equal(shouldProtectEditor(clean), false);
  for (const key of ['dirty', 'note', 'uploading', 'saving']) assert.equal(shouldProtectEditor({ ...clean, [key]: true }), true);
  assert.equal(unsavedEditorMessage({ ...clean, dirty: true }), 'Your card has unsaved changes. Are you sure you want to leave?');
  assert.equal(unsavedEditorMessage({ ...clean, uploading: true }), 'Artwork is still uploading, are you sure you want to leave?');
  assert.match(unsavedEditorMessage({ ...clean, uploading: true, note: true }), /unfinished work/);
});
