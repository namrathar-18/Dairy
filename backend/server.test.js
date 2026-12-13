'use strict';
// Run with: npm test   (uses the built-in node:test runner, no extra dependencies)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createApp } = require('./server');

async function withServer(options, fn) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dairy-'));
  const server = createApp({ dataDir, frontendDir: '', ...options }).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { server.close(); fs.rmSync(dataDir, { recursive: true, force: true }); }
}
const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('health endpoint returns ok', () => withServer({}, async (base) => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'ok');
}));

test('create, read, update, delete an entry', () => withServer({}, async (base) => {
  let res = await fetch(`${base}/api/entries`, json('POST', { title: 'Day one', content: 'Hello diary', mood: 'happy', tags: 'Work, life' }));
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.deepEqual(created.tags, ['work', 'life']);

  res = await fetch(`${base}/api/entries/${created.id}`);
  assert.equal((await res.json()).title, 'Day one');

  res = await fetch(`${base}/api/entries/${created.id}`, json('PUT', { title: 'Day one (edited)', content: 'Edited', mood: 'calm' }));
  assert.equal((await res.json()).title, 'Day one (edited)');

  res = await fetch(`${base}/api/entries/${created.id}`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  res = await fetch(`${base}/api/entries/${created.id}`);
  assert.equal(res.status, 404);
}));

test('validation rejects bad input', () => withServer({}, async (base) => {
  const res = await fetch(`${base}/api/entries`, json('POST', { title: '', content: '', mood: 'confused' }));
  assert.equal(res.status, 400);
  assert.ok((await res.json()).errors.length >= 3);
}));

test('search and mood filter work', () => withServer({}, async (base) => {
  await fetch(`${base}/api/entries`, json('POST', { title: 'Beach', content: 'Sunny waves', mood: 'happy' }));
  await fetch(`${base}/api/entries`, json('POST', { title: 'Exam', content: 'Long night', mood: 'tired' }));
  assert.equal((await (await fetch(`${base}/api/entries?q=sunny`)).json()).length, 1);
  assert.equal((await (await fetch(`${base}/api/entries?mood=tired`)).json()).length, 1);
  assert.equal((await (await fetch(`${base}/api/entries`)).json()).length, 2);
}));

test('stats count words and streak', () => withServer({}, async (base) => {
  await fetch(`${base}/api/entries`, json('POST', { title: 'Today', content: 'one two three', mood: 'calm' }));
  const stats = await (await fetch(`${base}/api/stats`)).json();
  assert.equal(stats.total, 1);
  assert.equal(stats.words, 3);
  assert.equal(stats.streak, 1);
}));

test('metrics expose Prometheus counters', () => withServer({}, async (base) => {
  await fetch(`${base}/api/entries`);
  const text = await (await fetch(`${base}/metrics`)).text();
  assert.match(text, /dairy_http_requests_total\{.*route="\/api\/entries"/);
  assert.match(text, /dairy_entries_total 0/);
}));

test('admin route needs the secret token', () => withServer({ adminToken: 's3cret' }, async (base) => {
  assert.equal((await fetch(`${base}/api/admin/info`)).status, 403);
  const ok = await fetch(`${base}/api/admin/info`, { headers: { 'x-admin-token': 's3cret' } });
  assert.equal(ok.status, 200);
}));

test('fault injection route only exists when enabled', async () => {
  await withServer({ faultInjection: false }, async (base) => assert.equal((await fetch(`${base}/api/debug/fail`)).status, 404));
  await withServer({ faultInjection: true }, async (base) => assert.equal((await fetch(`${base}/api/debug/fail`)).status, 500));
});
