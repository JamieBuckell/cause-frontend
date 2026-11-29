const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '../src/pages/Reporting');
const groupDirectDonors = vm.runInNewContext(fs.readFileSync(path.join(root, 'directCheck.js'), 'utf8').replace('export function', 'function') + '\ngroupDirectDonors');
test('groups by donor ID, counts direct hampers, and lists all other statuses without mixing donors', () => {
  const family = (allocatedTo, receiveStatus, id) => ({ allocatedTo, receiveStatus, GSI2SK: 'SK#' + id });
  const rows = groupDirectDonors([
    family('A', 'direct-hamper', 'A1'), family('A', 'direct-hamper', 'A2'),
    family('A', '', 'A10'), family('A', 'hamper-received', 'A3'),
    family('B', '', 'B1'), family('C', 'direct-hamper', 'C1'),
    family('', 'direct-hamper', 'UNALLOCATED'),
    { ...family('A', 'direct-hamper', 'DELETED'), status: 'deleted' },
  ], ['A', 'B', 'C'].map(GSI2PK => ({ GSI2PK, GSI3PK: GSI2PK + '@example.com', donorDetails: { firstName: 'Same', lastName: 'Name' } })));
  assert.equal(rows.length, 2);
  const a = rows.find(row => row.id === 'A');
  assert.equal(a.directCount, 2);
  assert.equal(a.otherHampers, 'A3, A10');
  assert.equal(a.email, 'A@example.com');
  assert.equal(rows.find(row => row.id === 'C').otherHampers, '');
});
test('missing donor metadata retains allocated direct hampers and input data is not modified', () => {
  const families = [{ allocatedTo: 'MISSING', receiveStatus: 'direct-hamper' }];
  const before = JSON.stringify(families);
  assert.equal(groupDirectDonors(families, [])[0].name, 'Unknown donor');
  assert.equal(JSON.stringify(families), before);
  assert.equal(groupDirectDonors().length, 0);
});
function stateFor(listFamilies, getByCampaign) {
  const source = fs.readFileSync(path.join(root, 'DirectCheck.vue'), 'utf8').split('<script>')[1].split('</script>')[0];
  const page = vm.runInNewContext(source.replace(/^import .*;$/gm, '').replace('export default', 'page ='), { listFamilies, getByCampaign, groupDirectDonors });
  return Object.assign(page.data(), page.methods, { activeCampaign: 'A', userInGroup: () => true });
}
test('campaign switch ignores an older response and malformed data shows an error', async () => {
  let finish;
  const state = stateFor(campaign => campaign === 'A' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ data: [] }), async () => ({ data: { donors: [] } }));
  const pending = state.loadReport();
  state.activeCampaign = 'B';
  await state.loadReport();
  finish({ data: [{ allocatedTo: 'OLD', receiveStatus: 'direct-hamper' }] });
  await pending;
  assert.equal(state.rows.length, 0);
  assert.equal(state.loading, false);
  const broken = stateFor(async () => ({ data: { success: false } }), async () => ({ data: { donors: [] } }));
  await broken.loadReport();
  assert.match(broken.error, /Unable to load/);
});
