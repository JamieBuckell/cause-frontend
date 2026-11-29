const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '../src/pages/Reporting');
const groupOutstandingDonors = vm.runInNewContext(fs.readFileSync(path.join(root, 'outstandingHampers.js'), 'utf8').replace('export function', 'function') + '\ngroupOutstandingDonors');
const donor = (id, name) => ({ GSI2PK: id, GSI3PK: id + '@example.com', donorDetails: { firstName: name, telephone: '01234' }, familyDetails: { allocationEmailSentDate: '2026-09-01 12:00:00', request: [{ allocation: [{ hamperId: 'OLD-001' }] }] } });
const family = (id, reference, extra = {}) => ({ allocatedTo: id, GSI2PK: reference, GSI2SK: 'SK#' + reference, status: 'allocated-confirmed', ...extra });

test('counts live family assignments and excludes deleted, received and direct hampers from outstanding', () => {
  const families = [family('A', 'NEW-001'), family('A', 'NEW-002', { receiveStatus: 'hamper-received' }), family('A', 'NEW-003', { receiveStatus: 'direct-hamper' }), family('A', 'DELETED', { status: 'deleted' }), family('B', 'DONE', { receiveStatus: 'hamper-received' })];
  const before = JSON.stringify(families);
  const rows = groupOutstandingDonors(families, [donor('A', 'Zoe'), donor('B', 'Bob')]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].totalAllocated, 3);
  assert.equal(rows[0].outstanding, 1);
  assert.equal(rows[0].received, 1);
  assert.equal(rows[0].direct, 1);
  assert.equal(rows[0].hampers[0].reference, 'NEW-001');
  assert.equal(rows[0].hampers[0].allocatedDate, '');
  assert.equal(rows[0].hampers[0].confirmedDate, '');
  assert.equal(rows[0].emailSentDate, '2026-09-01 12:00:00');
  assert.equal(JSON.stringify(families), before);
});
test('sorts allocated count descending then donor name, keeping same-name donors separate', () => {
  const rows = groupOutstandingDonors([family('A', 'A1'), family('A', 'A2'), family('B', 'B1'), family('B', 'B2'), family('C', 'C1')], [donor('A', 'Zoe'), donor('B', 'Amy'), donor('C', 'Amy')]);
  assert.equal(rows.map(r => r.id).join(','), 'B,A,C');
});
test('retains missing donor and unallocated families, and current unconfirmed status takes precedence', () => {
  const rows = groupOutstandingDonors([family('MISSING', 'M1'), family('unallocated', 'U1', { status: 'unallocated' }), family('', 'U2', { status: 'unallocated' }), family('A', 'A1', { status: 'allocated-unconfirmed', confirmedDate: '2026-01-01' })], [donor('A', 'Amy')]);
  assert.equal(rows.reduce((sum, r) => sum + r.outstanding, 0), 4);
  assert.equal(rows.find(r => r.id === '').outstanding, 2);
  assert.equal(rows.find(r => r.id === 'MISSING').hasDonor, false);
  assert.equal(rows.find(r => r.id === 'A').unconfirmed, 1);
  assert.equal(rows.find(r => r.id === 'A').hampers[0].confirmedDate, '');
});

function stateFor(listFamilies, getByCampaign) {
  const source = fs.readFileSync(path.join(root, 'OutstandingHampers.vue'), 'utf8').split('<script>')[1].split('</script>')[0];
  const page = vm.runInNewContext(source.replace(/^import .*;$/gm, '').replace('export default', 'page ='), { listFamilies, getByCampaign, groupOutstandingDonors });
  return Object.assign(page.data(), page.methods, { activeCampaign: 'A', authorized: true });
}
test('ignores stale campaign responses and reports failed data without presenting a false zero', async () => {
  let finish;
  const state = stateFor(c => c === 'A' ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ data: [] }), async () => ({ data: { donors: [] } }));
  const old = state.loadReport();
  state.activeCampaign = 'B';
  await state.loadReport();
  finish({ data: [family('OLD', 'OLD-001')] });
  await old;
  assert.equal(state.rows.length, 0);
  assert.equal(state.loading, false);
  const broken = stateFor(async () => ({ data: { success: false } }), async () => ({ data: { donors: [] } }));
  await broken.loadReport();
  assert.match(broken.error, /Unable to load/);
});
