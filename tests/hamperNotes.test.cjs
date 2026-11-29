const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/pages/Hampers/Notes.vue'), 'utf8');
function fixture(api) {
  const calls = [];
  const script = source.split('<script>')[1].split('</script>')[0].replace(/^import .*;$/m, '').replace('export default', 'module.exports =');
  const module = { exports: {} };
  vm.runInNewContext(script, { module, hamperNotes: async body => { calls.push(body); return api(body); } });
  const component = module.exports;
  const state = { ...component.data(), ...component.methods, campaignId: 'TEST', hamperId: 'HC04HL-012', hamper: { hamperId: 'HC04HL-012', notes: [] } };
  return { state, calls };
}
test('editing sends the selected note ID and keeps an unsaved new note', async () => {
  const { state, calls } = fixture(async () => ({ data: { success: true, hamper: { hamperId: 'HC04HL-012', notes: [] } } }));
  state.note = 'New note draft';
  state.startEdit({ id: 'selected-note', text: 'Existing text' });
  state.editText = 'Updated text';
  await state.request('edit', state.editingId);
  assert.equal(calls[0].noteId, 'selected-note');
  assert.equal(calls[0].action, 'edit');
  assert.equal(calls[0].note, 'Updated text');
  assert.equal(state.editingId, '');
  assert.equal(state.note, 'New note draft');
  assert.equal(state.busy, false);
});
test('remove confirmation does not call API until removal is submitted', async () => {
  const { state, calls } = fixture(async () => ({ data: { success: true, hamper: { hamperId: 'HC04HL-012', currentNoteId: null, notes: [] } } }));
  state.confirmRemove('selected-note');
  assert.equal(calls.length, 0);
  await state.request('remove', state.removingId);
  assert.equal(calls[0].action, 'remove');
  assert.equal(calls[0].noteId, 'selected-note');
  assert.equal(calls[0].note, undefined);
  assert.equal(state.removingId, '');
  assert.equal(state.hamper.currentNoteId, null);
});
test('failed edit preserves the text and editing state for retry', async () => {
  const { state } = fixture(async () => { throw Error('Offline'); });
  state.startEdit({ id: 'selected-note', text: 'Keep this draft' });
  await state.request('edit', state.editingId);
  assert.equal(state.editingId, 'selected-note');
  assert.equal(state.editText, 'Keep this draft');
  assert.equal(state.saved, '');
  assert.equal(state.busy, false);
});
test('in-flight mutation blocks duplicate requests and ignores a changed campaign', async () => {
  let resolve;
  const { state, calls } = fixture(() => new Promise(r => { resolve = r; }));
  state.note = 'New note';
  const pending = state.save();
  await state.save();
  assert.equal(calls.length, 1);
  state.campaignId = 'OTHER';
  state.hamper = null;
  resolve({ data: { success: true, hamper: { hamperId: 'OLD-001' } } });
  await pending;
  assert.equal(state.hamper, null);
  assert.equal(state.saved, '');
});
