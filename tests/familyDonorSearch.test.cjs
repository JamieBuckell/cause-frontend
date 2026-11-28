const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Fuse = require('fuse.js');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/pages/Families/List.vue'), 'utf8');
const method = source.slice(source.indexOf('    async getFamilyData() {'), source.indexOf('    async doMarkDirect('));
test('family search finds assigned donor email without fetching donor data', async () => {
  const { getFamilyData } = vm.runInNewContext('({' + method + '})', {
    createFamilyDetail: () => '', moment: () => ({ format: () => '' }),
  });
  const state = {
    data: [
      { allocatedTo: 'donor-1', GSI2PK: 'family-1' },
      { allocatedTo: 'donor-1', GSI2PK: 'family-2' },
      { allocatedTo: 'unallocated', GSI2PK: 'family-3' },
      { allocatedTo: 'missing', GSI2PK: 'family-4' },
    ],
    platformData: { donors: [{ GSI2PK: 'donor-1', GSI3PK: 'donor@example.org' }] },
  };
  await getFamilyData.call(state);
  assert.deepEqual(Array.from(state.tableData, row => row.donorEmail), ['donor@example.org', 'donor@example.org', '', '']);
  const keysSource = source.slice(source.indexOf('    searchKeys: {'), source.indexOf('    options: {'));
  const keys = vm.runInNewContext('({' + keysSource + '})').searchKeys.default();
  const search = new Fuse(state.tableData, { keys, ignoreLocation: true, shouldSort: false, includeScore: true });
  const matches = search.search('DONOR@EXAMPLE.ORG').filter(row => row.score <= 0.01);
  assert.deepEqual(matches.map(row => row.item.requestId), ['family-1', 'family-2']);
});
