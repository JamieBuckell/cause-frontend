const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/services/versionCheck.js'), 'utf8');
function setup(pathname, fetchOverride) {
  const calls = { fetch: 0, confirm: 0, reload: 0 };
  const window = {
    location: { pathname, reload: () => { calls.reload++; } },
    confirm: () => { calls.confirm++; return true; },
  };
  const api = vm.runInNewContext(source.replace('export const', 'const') + '\n({ checkForUpdate })', {
    process: { env: { VUE_APP_BUILD_VERSION: 'old' } }, window,
    fetch: async () => { calls.fetch++; return fetchOverride ? fetchOverride() : { ok: true, json: async () => ({ version: 'new' }) }; },
  });
  return { ...api, calls, window };
}
for (const pathname of ['/hampers/scan', '/hampers/scan/', '/volunteers/hampers']) {
  test('scanner skips update checks, prompts, and reloads: ' + pathname, async () => {
    const f = setup(pathname);
    await f.checkForUpdate();
    assert.deepEqual(f.calls, { fetch: 0, confirm: 0, reload: 0 });
    f.window.location.pathname = '/families/list';
    await f.checkForUpdate();
    assert.deepEqual(f.calls, { fetch: 1, confirm: 1, reload: 1 });
  });
}
test('entering scanner during an in-flight check suppresses the prompt without consuming it', async () => {
  let resolve;
  const f = setup('/families/list', () => new Promise(r => { resolve = r; }));
  const pending = f.checkForUpdate();
  f.window.location.pathname = '/hampers/scan';
  resolve({ ok: true, json: async () => ({ version: 'new' }) });
  await pending;
  assert.deepEqual(f.calls, { fetch: 1, confirm: 0, reload: 0 });
  f.window.location.pathname = '/families/list';
  const next = f.checkForUpdate();
  resolve({ ok: true, json: async () => ({ version: 'new' }) });
  await next;
  assert.deepEqual(f.calls, { fetch: 2, confirm: 1, reload: 1 });
});
test('other pages retain update notifications and prompt once per version', async () => {
  const f = setup('/hampers/list');
  await f.checkForUpdate();
  await f.checkForUpdate();
  assert.deepEqual(f.calls, { fetch: 2, confirm: 1, reload: 1 });
});
