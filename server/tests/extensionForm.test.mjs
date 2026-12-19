import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { test } from 'node:test';

for (const protocol of ['chrome-extension:', 'http:']) {
  test('patient sync form from ' + protocol, async () => {
    const folder = new URL('../../neo/extension/account/', import.meta.url);
    const html = await readFile(new URL('index.html', folder), 'utf8');
    const script = await readFile(new URL('account.js', folder), 'utf8');
    const nodes = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([, id]) =>
      [id, { value: '', checked: false, classList: { toggle() {} } }]));
    const calls = [];
    const document = { getElementById: id => nodes[id], querySelectorAll: () => [nodes.sync] };
    async function fetch(url, options) {
      assert.equal(url, 'http://localhost:8080/api/cloud/sync');
      calls.push(JSON.parse(options.body));
      return calls.length === 1
        ? { ok: false, json: async () => ({ detail: 'Patients only' }) }
        : { ok: true, json: async () => ({ empty: true, changed: 0 }) };
    }
    vm.runInNewContext(script, { document, location: { protocol, origin: 'http://localhost:8080' }, fetch, AbortSignal });
    const submit = () => nodes.login.onsubmit({ preventDefault() {} });
    nodes.email.value = 'patient@example.org';
    nodes.password.value = 'test only';
    submit();
    submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls.length, 1);
    assert.equal(nodes.password.value, '');
    assert.equal(nodes.status.textContent, 'Patients only');
    assert.equal(nodes.sync.disabled, false);
    nodes.password.value = 'test only';
    submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(calls.length, 2);
    assert.equal(nodes.status.textContent, 'Nothing to sync yet.');
    assert.equal(calls[1].sharePhotos, false);
    assert.equal(calls[1].enrollFaces, false);
  });
}
