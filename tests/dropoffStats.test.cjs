const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../src/pages/Reporting');
const helpers = vm.runInNewContext(fs.readFileSync(path.join(root, 'dropoffStats.js'), 'utf8').replace(/export function/g, 'function') + '\n({ receiptTime, timeLabel, timeBounds, periodCounts })');
const { receiptTime, timeBounds, periodCounts } = helpers;
const receipt = (time, extra = {}) => ({ receivedDate: `2026-12-04 ${time}`, receiveStatus: 'hamper-received', ...extra });
const count = (n, time) => Array.from({ length: n }, () => receipt(time));
test('30-minute rates include start and exclude end, counting hampers rather than bags or units', () => {
  const rows = [...count(29, '14:00:00'), receipt('14:29:59', { bagsReceived: 10, totalUnit: 5 }), receipt('14:30:00')];
  const periods = periodCounts(rows, '2026-12-04', 30, timeBounds(rows));
  const two = periods.find(p => p.label === '14:00 – 14:30');
  assert.equal(two.count, 30);
  assert.equal(two.perMinute, 1);
  assert.equal(periods.find(p => p.start === 14 * 60 + 30).count, 1);
  assert.equal(periods.reduce((sum, p) => sum + p.count, 0), 31);
});
test('60-minute rates combine both halves and retain quiet periods with zero rate', () => {
  const rows = [...count(30, '14:10:00'), ...count(30, '14:50:00'), receipt('15:00:00')];
  const periods = periodCounts(rows, '2026-12-04', 60, timeBounds(rows));
  assert.equal(periods.find(p => p.start === 14 * 60).count, 60);
  assert.equal(periods.find(p => p.start === 14 * 60).perMinute, 1);
  assert.equal(periods.find(p => p.start === 15 * 60).count, 1);
  assert.equal(periods[0].perMinute, 0);
});
test('receipts outside previous chart hours stay in totals, including midnight and last minute', () => {
  const rows = [receipt('00:00:00'), receipt('07:59:59'), receipt('19:11:01'), receipt('23:59:59')];
  const bounds = timeBounds(rows);
  assert.equal(bounds.start, 0);
  assert.equal(bounds.end, 24 * 60);
  for (const length of [15, 30, 60]) {
    const periods = periodCounts(rows, '2026-12-04', length, bounds);
    assert.equal(periods.reduce((sum, p) => sum + p.count, 0), 4);
    assert.match(periods.at(-1).label, /24:00$/);
  }
});
test('invalid dates and times, deleted and direct hampers are excluded without timezone conversion', () => {
  for (const row of [receipt('24:00:00'), receipt('12:60:00'), { receivedDate: '2026-02-30 12:00:00' }, receipt('12:00:00', { status: 'deleted' }), receipt('12:00:00', { receiveStatus: 'direct-hamper' }), {}]) assert.equal(receiptTime(row), null);
  const local = receiptTime({ receivedDate: '2026-12-04T23:30:00-05:00' });
  assert.equal(local.date, '2026-12-04');
  assert.equal(local.minute, 23 * 60 + 30);
  assert.equal(periodCounts([receipt('14:00:00')], '2026-12-05', 30, timeBounds([])).every(p => p.count === 0), true);
});
function page() {
  const script = fs.readFileSync(path.join(root, 'DropOff.vue'), 'utf8').split('<script>')[1].split('</script>')[0].replace(/^import .*;$/gm, '').replace('export default', 'module.exports =');
  const module = { exports: {} };
  vm.runInNewContext(script, { module, ...helpers, Select: { name: 'Select' }, Option: { name: 'Option' } });
  const c = module.exports;
  return { ...c.data(), ...c.methods, dropOffFamilies: [] };
}
test('charts use integer automatic scales and accessible hover labels with date, period and value', () => {
  const state = page();
  let draw, options;
  state.$Chartist = { Line: (_, data, opt) => { options = opt; return { on: (_, cb) => { draw = cb; } }; } };
  state.drawChart('#chartDropOffs', [[75]], ['20261204'], '_testChart');
  assert.equal(options.axisY.high, undefined);
  assert.equal(options.axisY.onlyInteger, true);
  assert.equal(options.showPoint, true);
  const attrs = {};
  draw({ type: 'point', seriesIndex: 0, index: 24, value: { y: 75 }, element: { attr: obj => Object.assign(attrs, obj) } });
  assert.equal(attrs['data-dropoff-label'], '04/12/2026 · 14:00–14:15: 75 hampers');
  assert.equal(attrs.tabindex, 0);
  assert.equal(attrs['aria-label'], attrs['data-dropoff-label']);
});
