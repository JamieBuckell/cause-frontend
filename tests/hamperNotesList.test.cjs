const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/pages/Hampers/NotesList.vue'), 'utf8');
function fixture(api) {
  const calls = [];
  const script = source.split('<script>')[1].split('</script>')[0].replace(/^import .*;$/gm, '').replace('export default', 'module.exports =');
  const module = { exports: {} };
  vm.runInNewContext(script, { module, ListingsPage: {}, NotesListCell: {}, hamperNotes: async body => { calls.push(body); return api(body); } });
  const component = module.exports;
  return { state: { ...component.data(), ...component.methods, campaignId: 'TEST' }, calls };
}
test('notes list requests selected campaign and makes current and older note text searchable', async () => {
  const { state, calls } = fixture(async () => ({ data: { success: true, hampers: [{ hamperId: 'HC04HL-012', status: 'allocated-confirmed', nominator: { firstName: 'Sam', lastName: 'Taylor' }, donor: null, notes: [{ text: 'Current message' }, { text: 'Older message' }] }] } }));
  await state.load();
  assert.equal(calls[0].action, 'list-all');
  assert.equal(calls[0].campaignId, 'TEST');
  assert.equal(state.rows[0].nominatorName, 'Sam Taylor');
  assert.equal(state.rows[0].donorName, 'Not allocated');
  assert.equal(state.rows[0].noteText, 'Current message\nOlder message');
  assert.equal(state.loading, false);
});
test('campaign switch discards an older response', async () => {
  let first;
  const { state } = fixture(body => body.campaignId === 'TEST' ? new Promise(r => { first = r; }) : Promise.resolve({ data: { success: true, hampers: [] } }));
  const pending = state.load();
  state.campaignId = 'NEW';
  await state.load();
  first({ data: { success: true, hampers: [{ hamperId: 'OLD' }] } });
  await pending;
  assert.equal(state.rows.length, 0);
  assert.equal(state.error, '');
  assert.equal(state.loading, false);
});
test('failure clears stale rows and exposes retry feedback', async () => {
  const { state } = fixture(async () => { throw Error('Offline'); });
  state.rows = [{ hamperId: 'OLD' }];
  await state.load();
  assert.equal(state.rows.length, 0);
  assert.match(state.error, /try again/);
  assert.equal(state.loading, false);
});
