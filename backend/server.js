'use strict';
/**
 * Dairy API
 * ---------
 * - REST API for diary entries (stored as JSON on disk -> mount /data as a volume)
 * - Serves the static frontend when running locally (npm start)
 * - /health   -> liveness/readiness probes (Docker HEALTHCHECK, Kubernetes)
 * - /metrics  -> Prometheus metrics (Lab 8)
 */
const express = require('express');
const client = require('prom-client');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MOODS = ['happy', 'calm', 'excited', 'sad', 'angry', 'tired', 'grateful'];
const VERSION = require('./package.json').version;
const startedAt = Date.now();

/** Build an Express app. Options exist so the tests can use a temp folder. */
function createApp(options = {}) {
  const dataDir = options.dataDir || process.env.DATA_DIR || path.join(__dirname, 'data');
  const adminToken = options.adminToken ?? process.env.ADMIN_TOKEN ?? '';
  const faultInjection = options.faultInjection ?? process.env.ENABLE_FAULT_INJECTION === 'true';
  const frontendDir = options.frontendDir ?? process.env.FRONTEND_DIR ?? path.join(__dirname, '..', 'frontend');
  const file = path.join(dataDir, 'entries.json');
  fs.mkdirSync(dataDir, { recursive: true });

  // ---- tiny storage layer: read the file on every call so several replicas stay consistent
  const load = () => {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (err) { if (err.code === 'ENOENT') return []; throw err; }
  };
  const save = (entries) => {
    const tmp = `${file}.${process.pid}.tmp`;          // write + rename = atomic update
    fs.writeFileSync(tmp, JSON.stringify(entries, null, 2));
    fs.renameSync(tmp, file);
  };

  // ---- Prometheus metrics (own registry so tests can create many apps)
  const register = new client.Registry();
  client.collectDefaultMetrics({ register, prefix: 'dairy_' });
  const httpRequests = new client.Counter({
    name: 'dairy_http_requests_total', help: 'Total HTTP requests',
    labelNames: ['method', 'route', 'status_code'], registers: [register],
  });
  const httpDuration = new client.Histogram({
    name: 'dairy_http_request_duration_seconds', help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status_code'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5], registers: [register],
  });
  new client.Gauge({
    name: 'dairy_entries_total', help: 'Number of diary entries stored', registers: [register],
    collect() { try { this.set(load().length); } catch { this.set(0); } },
  });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // record a metric for every finished request
  app.use((req, res, next) => {
    const stop = httpDuration.startTimer();
    res.on('finish', () => {
      const route = req.route ? `${req.baseUrl || ''}${req.route.path}` : 'other';
      const labels = { method: req.method, route, status_code: res.statusCode };
      httpRequests.inc(labels);
      stop(labels);
    });
    next();
  });

  // ---- validation helper
  function validate(body = {}) {
    const errors = [];
    const title = String(body.title ?? '').trim();
    const content = String(body.content ?? '').trim();
    const mood = body.mood ?? 'calm';
    const date = body.date ?? new Date().toISOString().slice(0, 10);
    let tags = body.tags ?? [];
    if (typeof tags === 'string') tags = tags.split(',');
    if (!Array.isArray(tags)) tags = [];
    tags = [...new Set(tags.map((t) => String(t).trim().toLowerCase().slice(0, 20)).filter(Boolean))].slice(0, 8);

    if (!title) errors.push('title is required');
    if (title.length > 120) errors.push('title must be 120 characters or fewer');
    if (!content) errors.push('content is required');
    if (content.length > 5000) errors.push('content must be 5000 characters or fewer');
    if (!MOODS.includes(mood)) errors.push(`mood must be one of: ${MOODS.join(', ')}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) errors.push('date must be YYYY-MM-DD');
    return { errors, value: { title, content, mood, date, tags } };
  }

  const sortEntries = (list) =>
    list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  // ---- health + metrics
  const health = (req, res) => res.json({ status: 'ok', version: VERSION, uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) });
  app.get('/health', health);
  app.get('/api/health', health);
  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });

  // ---- entries CRUD
  app.get('/api/entries', (req, res) => {
    const q = String(req.query.q ?? '').toLowerCase();
    const { mood, tag } = req.query;
    const list = load().filter((e) =>
      (!q || `${e.title} ${e.content}`.toLowerCase().includes(q)) &&
      (!mood || e.mood === mood) &&
      (!tag || e.tags.includes(String(tag).toLowerCase())));
    res.json(sortEntries(list));
  });

  app.get('/api/entries/:id', (req, res) => {
    const entry = load().find((e) => e.id === req.params.id);
    return entry ? res.json(entry) : res.status(404).json({ error: 'entry not found' });
  });

  app.post('/api/entries', (req, res) => {
    const { errors, value } = validate(req.body);
    if (errors.length) return res.status(400).json({ errors });
    const now = new Date().toISOString();
    const entry = { id: crypto.randomUUID(), ...value, createdAt: now, updatedAt: now };
    const entries = load();
    entries.push(entry);
    save(entries);
    res.status(201).json(entry);
  });

  app.put('/api/entries/:id', (req, res) => {
    const { errors, value } = validate(req.body);
    if (errors.length) return res.status(400).json({ errors });
    const entries = load();
    const i = entries.findIndex((e) => e.id === req.params.id);
    if (i === -1) return res.status(404).json({ error: 'entry not found' });
    entries[i] = { ...entries[i], ...value, updatedAt: new Date().toISOString() };
    save(entries);
    res.json(entries[i]);
  });

  app.delete('/api/entries/:id', (req, res) => {
    const entries = load();
    const next = entries.filter((e) => e.id !== req.params.id);
    if (next.length === entries.length) return res.status(404).json({ error: 'entry not found' });
    save(next);
    res.status(204).end();
  });

  // ---- stats (words, mood breakdown, writing streak)
  app.get('/api/stats', (req, res) => {
    const entries = load();
    const byMood = {};
    let words = 0;
    for (const e of entries) {
      byMood[e.mood] = (byMood[e.mood] || 0) + 1;
      words += e.content.split(/\s+/).filter(Boolean).length;
    }
    const days = new Set(entries.map((e) => e.date));
    const cursor = new Date();
    if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
    let streak = 0;
    while (days.has(cursor.toISOString().slice(0, 10))) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 1); }
    res.json({ total: entries.length, words, byMood, streak, lastEntryDate: entries.length ? sortEntries(entries)[0].date : null });
  });

  // download everything as a JSON backup
  app.get('/api/export', (req, res) => {
    res.set('Content-Disposition', 'attachment; filename="dairy-export.json"');
    res.json(sortEntries(load()));
  });

  // ---- admin route protected by a secret (used in the Kubernetes Secret demo)
  app.get('/api/admin/info', (req, res) => {
    if (!adminToken || req.get('x-admin-token') !== adminToken) return res.status(403).json({ error: 'forbidden' });
    res.json({ version: VERSION, entries: load().length, dataDir, node: process.version, pid: process.pid, hostname: require('os').hostname() });
  });

  // ---- optional fault injection so the Alertmanager demo can produce 5xx errors
  if (faultInjection) app.get('/api/debug/fail', (req, res) => res.status(500).json({ error: 'injected failure' }));

  // ---- static frontend (only when the folder exists, e.g. local run)
  if (frontendDir && fs.existsSync(path.join(frontendDir, 'index.html'))) app.use(express.static(frontendDir));

  app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ errors: ['invalid JSON body'] });
    console.error(err);
    res.status(500).json({ error: 'internal server error' });
  });
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createApp().listen(port, () => console.log(`Dairy API v${VERSION} listening on :${port}`));
  // graceful shutdown (docker stop / kubectl rollout)
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => server.close(() => process.exit(0)));
}

module.exports = { createApp, MOODS };
