const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/pages/Families/List.vue'), 'utf8');
const method = source.match(/    blockAllocatedChange\(row\) \{([\s\S]*?)\n    \},\n    async handleEdit/)[1];
function fixture(admin) {
  const notices = [];
  const block = vm.runInNewContext(`(function(row) {${method}\n})`, { Swal: { fire: value => notices.push(value) } });
  return { block: row => block.call({ userInGroup: () => admin }, row), notices };
}
test('non-admin sees the allocation lock message', () => {
  const f = fixture(false);
  assert.equal(f.block({ allocatedTo: 'donor' }), true);
  assert.match(f.notices[0].text, /contact an administrator/);
});
test('administrators and unallocated hampers remain editable', () => {
  assert.equal(fixture(true).block({ allocatedTo: 'donor' }), false);
  for (const allocatedTo of ['', undefined, 'unallocated']) assert.equal(fixture(false).block({ allocatedTo }), false);
});
test('edit and delete handlers check allocation before proceeding', () => {
  for (const name of ['Edit', 'Delete']) assert.match(source, new RegExp(`async handle${name}\\(i, r\\) \\{\\s+if \\(this.blockAllocatedChange\\(r\\)\\) return;`));
});
