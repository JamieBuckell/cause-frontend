const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/pages/Reporting/OutstandingCheckIn.vue'), 'utf8').split('<script>')[1].split('</script>')[0];
const row = () => ({ id: 'family1', reference: 'MC35LH-001', bags: '3', error: '' });
function stateFor(overrides = {}) {
  const calls = [];
  const apis = {
    listFamilies: async () => ({ data: [] }), getByCampaign: async () => ({ data: { donors: [] } }),
    getScannerCampaign: async () => ({ data: { campaignId: 'CHC2026' } }),
    checkHamper: async () => ({ data: { success: true, campaignId: 'CHC2026', bagsReceived: 0 } }),
    recieveHamper: async body => { calls.push(body); return { data: { success: true, campaignId: 'CHC2026' } }; },
    ...overrides,
  };
  const page = vm.runInNewContext(source.replace(/^import .*;$/gm, '').replace('export default', 'page ='), apis);
  const state = Object.assign(page.data(), page.methods, { activeCampaign: 'CHC2026', authorized: true, receivingCampaign: 'CHC2026', calls });
  for (const [key, get] of Object.entries(page.computed)) if (key !== 'activeCampaign') Object.defineProperty(state, key, { get: () => get.call(state) });
  return state;
}

test('loads only outstanding families in natural reference order using current donor links', async () => {
  const family = (ref, extra = {}) => ({ GSI2PK: ref, GSI2SK: 'SK#' + ref, allocatedTo: 'D', ...extra });
  const state = stateFor({ listFamilies: async () => ({ data: [family('MC01-010'), family('MC01-002B'), family('MC01-002'), family('MC01-001', { receiveStatus: 'hamper-received' }), family('MC01-003', { receiveStatus: 'direct-hamper' }), family('MC01-004', { status: 'deleted' })] }), getByCampaign: async () => ({ data: { donors: [{ GSI2PK: 'D', donorDetails: { firstName: 'Amy' }, familyDetails: { request: [{ allocation: [{ hamperId: 'OLD-001' }] }] } }] } }) });
  await state.loadHampers();
  assert.equal(state.rows.map(r => r.reference).join(','), 'MC01-002,MC01-002B,MC01-010');
  assert.equal(state.rows[0].donor, 'Amy');
  assert.equal(state.canReceive, true);
});
test('receives a found hamper with a pinned campaign and removes it only on confirmed success', async () => {
  const state = stateFor(); const hamper = row(); state.rows = [hamper];
  await state.receive(hamper);
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].hamperId, 'MC35LH-001');
  assert.equal(state.calls[0].noBags, 3);
  assert.equal(state.calls[0].expectedCampaignId, 'CHC2026');
  assert.equal(state.rows.length, 0);
  assert.match(state.notice, /3 bags/);
});
test('refuses fractional, empty, zero and negative bag counts without writing', async () => {
  for (const bags of ['', '0', '-1', '1.5', 'NaN']) {
    const state = stateFor(); const hamper = { ...row(), bags }; state.rows = [hamper];
    await state.receive(hamper);
    assert.equal(state.calls.length, 0);
    assert.match(hamper.error, /whole number/);
  }
});
test('already-received hampers keep their existing bag count and are removed from the stale list', async () => {
  const state = stateFor({ checkHamper: async () => ({ data: { success: false, campaignId: 'CHC2026', bagsReceived: 7 } }) });
  const hamper = row(); state.rows = [hamper];
  await state.receive(hamper);
  assert.equal(state.calls.length, 0);
  assert.equal(state.rows.length, 0);
  assert.match(state.notice, /7 bags/);
});
test('failed receipts preserve the row and bag input; duplicate submits are blocked', async () => {
  let finish;
  const state = stateFor({ recieveHamper: body => { state.calls.push(body); return new Promise(resolve => { finish = resolve; }); } });
  const hamper = row(); state.rows = [hamper];
  const pending = state.receive(hamper);
  await new Promise(resolve => setImmediate(resolve));
  await state.receive(hamper);
  assert.equal(state.calls.length, 1);
  finish({ status: 400, data: { success: false, messages: { error: 'Please retry' } } });
  await pending;
  assert.equal(state.rows[0], hamper);
  assert.equal(hamper.bags, '3');
  assert.match(hamper.error, /Please retry/);
  assert.equal(state.saving, '');
});
test('historical campaigns cannot receive, and a campaign change during preflight prevents a write', async () => {
  const old = stateFor(); old.receivingCampaign = 'OTHER'; const hamper = row(); old.rows = [hamper];
  await old.receive(hamper); assert.equal(old.calls.length, 0);
  let finish;
  const state = stateFor({ checkHamper: () => new Promise(resolve => { finish = resolve; }) }); state.rows = [hamper];
  const pending = state.receive(hamper); state.activeCampaign = 'OTHER';
  finish({ data: { success: true, campaignId: 'CHC2026' } }); await pending;
  assert.equal(state.calls.length, 0);
});
test('stale loads and failed data cannot enable check-in against the wrong campaign', async () => {
  let finish;
  const state = stateFor({ listFamilies: () => new Promise(resolve => { finish = resolve; }) });
  const pending = state.loadHampers(); state.activeCampaign = 'OTHER';
  finish({ data: [{ GSI2PK: 'old', GSI2SK: 'SK#OLD-001' }] }); await pending;
  assert.equal(state.rows.length, 0); assert.equal(state.canReceive, false);
  const broken = stateFor({ listFamilies: async () => ({ data: { success: false } }) });
  await broken.loadHampers(); assert.match(broken.error, /Unable to load/); assert.equal(broken.canReceive, false);
});
