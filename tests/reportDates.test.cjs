const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../src/pages/Reporting');
const helpers = vm.runInNewContext(fs.readFileSync(path.join(root, 'reportDates.js'), 'utf8').replace('export function', 'function') + '\n({ getReceivedDates })');
const { getReceivedDates } = helpers;
const dropoffStats = vm.runInNewContext(fs.readFileSync(path.join(root, 'dropoffStats.js'), 'utf8').replace(/export function/g, 'function') + '\n({ receiptTime, timeLabel, timeBounds, periodCounts })');
function component(name, overrides = {}) {
  const source = fs.readFileSync(path.join(root, name + '.vue'), 'utf8').split('<script>')[1].split('</script>')[0];
  return vm.runInNewContext(source.replace(/^import .*;$/gm, '').replace('export default', 'component ='), {
    ...dropoffStats, getReceivedDates, Select: { name: 'Select' }, Option: { name: 'Option' }, BagsChart: {}, ...overrides,
  });
}
function stateFor(page) {
  const state = Object.assign(page.data(), page.methods, { activeCampaign: 'NEW', $Chartist: { Line() {} } });
  Object.defineProperty(state, 'dateOptions', { get: () => page.computed.dateOptions.call(state) });
  if (page.computed.dropOffFamilies) Object.defineProperty(state, 'dropOffFamilies', { get: () => page.computed.dropOffFamilies.call(state) });
  return state;
}
test('receipt dates are unique, chronological, validated, and retain the recorded day', () => {
  const values = ['2026-12-06 10:00:00', '2026-12-04T23:30:00-05:00', '2026-12-06 12:00:00', '', null, 'bad', '2026-02-30', '2026-13-01', '2024-02-29', '2025-02-29'];
  assert.deepEqual(Array.from(getReceivedDates(values.map(receivedDate => ({ receivedDate })))), ['20240229', '20261204', '20261206']);
  assert.deepEqual(Array.from(getReceivedDates()), []);
});
for (const name of ['DropOff', 'HamperData', 'DonorsData', 'FamiliesData']) {
  test(name + ' derives dates from loaded receipts and handles empty campaigns', () => {
    const state = stateFor(component(name));
    const all = name === 'HamperData' ? [''] : [];
    assert.deepEqual(Array.from(state.dateOptions), all);
    state.familiesData = [{ receivedDate: '2027-01-02 09:00:00' }, { receivedDate: '2026-12-30 09:00:00' }];
    assert.deepEqual(Array.from(state.dateOptions), [...all, '20261230', '20270102']);
  });
}
test('dropoff selects an available date after loading, clears stale dates, and does not refetch empty data for charts', async () => {
  let fetches = 0;
  const page = component('DropOff', { listFamilies: async () => { fetches++; return { data: [] }; } });
  const state = stateFor(page);
  state.dateChosen = '20231201';
  await state.initCharts();
  assert.equal(state.dateChosen, '');
  assert.equal(fetches, 1);
  state.fetchFamilies = async () => { state.familiesData = [{ receivedDate: '2026-12-06 10:00:00' }]; };
  await state.initCharts();
  assert.equal(state.dateChosen, '20261206');
});
test('hamper campaign change fetches new receipts and resets a date absent from the campaign', async () => {
  const calls = [];
  const page = component('HamperData', { listFamilies: async id => { calls.push(id); return { data: [{ receivedDate: '2027-01-02 10:00:00' }] }; } });
  const state = stateFor(page);
  state.dateChosen = '20261206';
  state.initCharts = async () => {};
  await state.updateReportData();
  assert.deepEqual(calls, ['NEW']);
  assert.deepEqual(Array.from(state.dateOptions), ['', '20270102']);
  assert.equal(state.dateChosen, '');
});
for (const name of ['DonorsData', 'FamiliesData']) {
  test(name + ' does not request a report with an empty date', async () => {
    const page = component(name, { getDropOffsReport: () => { throw Error('Empty date request'); } });
    await stateFor(page).initDropOffsChart();
  });
  test(name + ' loads receipt dates before selecting a day and rendering', async () => {
    const page = component(name, { listFamilies: async () => ({ data: [{ receivedDate: '2026-12-04 09:00:00' }] }) });
    const state = stateFor(page);
    state.initDropOffsChart = async () => { assert.equal(state.dateChosen, '20261204'); };
    state.initAllDropOffsChart = async () => {};
    await state.initCharts();
  });
}
test('dropoff excludes direct hampers from dates, selected-day totals, and combined-day series', async () => {
  const state = stateFor(component('DropOff'));
  const charts = {};
  state.$Chartist = { Line: (selector, data) => { charts[selector] = data; } };
  state.familiesData = [
    { receiveStatus: 'hamper-received', receivedDate: '2026-12-04 10:00:00' },
    { receiveStatus: 'direct-hamper', receivedDate: '2026-12-04 10:00:00' },
    { receiveStatus: 'direct-hamper', receivedDate: '2026-12-05 11:00:00' },
  ];
  state.dateChosen = '20261204';
  assert.deepEqual(Array.from(state.dateOptions), ['20261204']);
  await state.initDropOffsChart();
  await state.initAllDropOffsChart();
  assert.equal(state.totalHampers, 1);
  assert.equal(charts['#chartDropOffs'].series[0].reduce((sum, value) => sum + value, 0), 1);
  assert.equal(charts['#chartAllDropOffs'].series.length, 1);
  assert.equal(charts['#chartAllDropOffs'].series[0].reduce((sum, value) => sum + value, 0), 1);
  state.familiesData = state.familiesData.filter(row => row.receiveStatus === 'direct-hamper');
  assert.deepEqual(Array.from(state.dateOptions), []);
  await state.initDropOffsChart();
  await state.initAllDropOffsChart();
  assert.equal(state.totalHampers, 0);
  assert.equal(charts['#chartAllDropOffs'].series.length, 0);
});
