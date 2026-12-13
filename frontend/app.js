'use strict';
/* Dairy frontend - plain JavaScript, talks to the API under /api */
const MOODS = {
  happy: '😊 Happy', calm: '😌 Calm', excited: '🤩 Excited', sad: '😢 Sad',
  angry: '😠 Angry', tired: '😴 Tired', grateful: '🙏 Grateful',
};
const $ = (id) => document.getElementById(id);
const state = { entries: [], editingId: null, q: '', mood: '', tag: '' };

/* ---------- API helper ---------- */
async function api(path, options = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data.errors && data.errors.join(', ')) || data.error || `Request failed (${res.status})`);
  return data;
}

/* ---------- small UI helpers ---------- */
function toast(message) {
  const t = $('toast');
  t.textContent = message; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 2200);
}
function el(tag, props = {}, ...children) {            // builds DOM safely (no innerHTML => no XSS)
  const node = Object.assign(document.createElement(tag), props);
  for (const c of children) node.append(c);
  return node;
}
const todayStr = () => new Date().toLocaleDateString('en-CA');   // YYYY-MM-DD in local time
const countWords = (s) => s.trim().split(/\s+/).filter(Boolean).length;

/* ---------- rendering ---------- */
function renderMoodPicker() {
  const box = $('mood-picker');
  box.replaceChildren();
  Object.entries(MOODS).forEach(([value, label], i) => {
    const input = el('input', { type: 'radio', name: 'mood', value, checked: i === 1 });
    box.append(el('label', { className: 'mood-opt' }, input, el('span', {}, label)));
  });
  const select = $('mood-filter');
  Object.entries(MOODS).forEach(([value, label]) => select.append(el('option', { value }, label)));
}

function renderEntries() {
  const list = $('entries');
  list.replaceChildren();
  for (const e of state.entries) {
    const d = new Date(`${e.date}T00:00:00`);
    const tags = el('div', { className: 'tags' },
      ...e.tags.map((t) => el('button', { className: 'tag', type: 'button', title: `Show entries tagged ${t}`, onclick: () => { state.tag = t; load(); } }, `#${t}`)));
    const li = el('li', { className: 'entry' },
      el('div', { className: 'gutter' },
        el('span', { className: 'day' }, String(d.getDate())),
        el('span', { className: 'mon' }, d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })),
        Object.assign(el('span', { className: 'ribbon', title: MOODS[e.mood] }), { style: `--ribbon: var(--m-${e.mood})` })),
      el('div', { className: 'body' },
        el('h3', {}, e.title),
        el('div', { className: 'meta' }, `${MOODS[e.mood]}  |  ${countWords(e.content)} words`),
        el('p', {}, e.content),
        tags,
        el('div', { className: 'row-actions' },
          el('button', { type: 'button', onclick: () => startEdit(e) }, 'Edit'),
          el('button', { type: 'button', className: 'danger', onclick: () => remove(e) }, 'Delete'))));
    list.append(li);
  }
  const empty = $('empty');
  const filtered = state.q || state.mood || state.tag;
  empty.hidden = state.entries.length > 0;
  empty.textContent = filtered ? 'No entries match. Clear the search or filters.' : 'Your diary is empty. Write your first entry on the left.';
}

async function renderStats() {
  const s = await api('/api/stats');
  const box = $('stats');
  box.replaceChildren();
  const add = (value, label) => box.append(el('div', {}, el('strong', {}, String(value)), el('span', {}, label)));
  add(s.total, s.total === 1 ? 'entry' : 'entries');
  add(s.words, 'words written');
  add(s.streak, s.streak === 1 ? 'day streak' : 'day streak');
  if (state.tag) box.append(el('button', { type: 'button', className: 'ghost', onclick: () => { state.tag = ''; load(); } }, `Clear tag #${state.tag}`));
}

/* ---------- data flow ---------- */
async function load() {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.mood) params.set('mood', state.mood);
  if (state.tag) params.set('tag', state.tag);
  try {
    state.entries = await api(`/api/entries?${params}`);
    renderEntries();
    await renderStats();
    $('api-status').textContent = 'API connected';
  } catch (err) {
    $('api-status').textContent = `API unreachable: ${err.message}`;
  }
}

function formValues() {
  return {
    date: $('f-date').value,
    title: $('f-title').value,
    content: $('f-content').value,
    mood: document.querySelector('input[name="mood"]:checked').value,
    tags: $('f-tags').value,
  };
}

function resetForm() {
  state.editingId = null;
  $('f-title').value = ''; $('f-content').value = ''; $('f-tags').value = '';
  $('f-date').value = todayStr();
  document.querySelector('input[name="mood"][value="calm"]').checked = true;
  $('form-title').textContent = 'New entry';
  $('save-btn').textContent = 'Save entry';
  $('cancel-btn').hidden = true;
  $('form-error').hidden = true;
  $('word-count').textContent = '0 words';
}

function startEdit(e) {
  state.editingId = e.id;
  $('f-date').value = e.date; $('f-title').value = e.title; $('f-content').value = e.content;
  $('f-tags').value = e.tags.join(', ');
  document.querySelector(`input[name="mood"][value="${e.mood}"]`).checked = true;
  $('form-title').textContent = 'Edit entry';
  $('save-btn').textContent = 'Update entry';
  $('cancel-btn').hidden = false;
  $('word-count').textContent = `${countWords(e.content)} words`;
  $('f-title').focus();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function save() {
  const editing = Boolean(state.editingId);
  try {
    await api(editing ? `/api/entries/${state.editingId}` : '/api/entries', {
      method: editing ? 'PUT' : 'POST', body: JSON.stringify(formValues()),
    });
    resetForm();
    await load();
    toast(editing ? 'Entry updated' : 'Entry saved');
  } catch (err) {
    const box = $('form-error');
    box.textContent = err.message; box.hidden = false;
  }
}

async function remove(e) {
  if (!confirm(`Delete "${e.title}"? This cannot be undone.`)) return;
  try { await api(`/api/entries/${e.id}`, { method: 'DELETE' }); await load(); toast('Entry deleted'); }
  catch (err) { toast(err.message); }
}

/* ---------- theme (remembered in the browser) ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('theme-toggle').textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  try { localStorage.setItem('dairy-theme', theme); } catch { /* storage blocked: ignore */ }
}

/* ---------- start-up ---------- */
document.addEventListener('DOMContentLoaded', () => {
  renderMoodPicker();
  resetForm();
  let saved = null;
  try { saved = localStorage.getItem('dairy-theme'); } catch { /* ignore */ }
  applyTheme(saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

  $('theme-toggle').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
  $('save-btn').addEventListener('click', save);
  $('cancel-btn').addEventListener('click', resetForm);
  $('f-content').addEventListener('input', (ev) => { $('word-count').textContent = `${countWords(ev.target.value)} words`; });
  let timer;                                                      // debounce the search box
  $('search').addEventListener('input', (ev) => { clearTimeout(timer); timer = setTimeout(() => { state.q = ev.target.value.trim(); load(); }, 250); });
  $('mood-filter').addEventListener('change', (ev) => { state.mood = ev.target.value; load(); });
  load();
});
