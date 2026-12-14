// Склад — режим «всё в телефоне»: та же логика, что на сервере (core.js), но база SQLite живёт
// в памяти телефона (IndexedDB). Фото — отдельно, в IndexedDB. Интернет и сервер не нужны.
import { api, fail, HttpError } from './core.js';
import { d1, migrate } from './local-db.js';
import MIGRATIONS from './schema.js';

// ---------- IndexedDB ----------
const idbOpen = () => new Promise((res, rej) => {
  const r = indexedDB.open('sklad', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos'); };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
let IDB;
const tx = (store, mode, fn) => new Promise((res, rej) => {
  const t = IDB.transaction(store, mode), s = t.objectStore(store);
  const r = fn(s);
  t.oncomplete = () => res(r?.result);
  t.onerror = t.onabort = () => rej(t.error || new Error('Не удалось сохранить в память телефона'));
});
const idb = {
  get: (st, k) => tx(st, 'readonly', (s) => s.get(k)),
  put: (st, k, v) => tx(st, 'readwrite', (s) => s.put(v, k)),
  del: (st, k) => tx(st, 'readwrite', (s) => s.delete(k)),
  keys: (st) => tx(st, 'readonly', (s) => s.getAllKeys()),
  clear: (st) => tx(st, 'readwrite', (s) => s.clear()),
};

const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

let SQL, db, env, dirty = false, nextPhoto = 1, queue = Promise.resolve();
const urls = new Map();

async function photoUrl(id) {
  if (urls.has(id)) return urls.get(id);
  const blob = await idb.get('photos', id);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(id, u);
  return u;
}
async function save() {
  if (!dirty) return;
  dirty = false;
  await idb.put('kv', 'db', db.export());
}
// фото, на которые больше не ссылается ни один товар или отзыв, удаляются при запуске
async function gcPhotos() {
  const used = new Set((db.exec('SELECT photo_id FROM products WHERE photo_id IS NOT NULL UNION SELECT photo_id FROM reviews WHERE photo_id IS NOT NULL')[0]?.values || []).map((r) => r[0]));
  const keys = await idb.keys('photos');
  for (const k of keys) if (!used.has(k)) await idb.del('photos', k);
  nextPhoto = Math.max(0, ...keys) + 1;
}
function open(bytes) {
  db = bytes ? new SQL.Database(bytes) : new SQL.Database();
  if (migrate(db, MIGRATIONS)) dirty = true;
  env = {
    LOCAL: true,
    DB: d1(db, () => { dirty = true; }),
    PHOTOS: {
      save: async (u8, mime) => { const id = nextPhoto++; await idb.put('photos', id, new Blob([u8], { type: mime })); return id; },
      url: photoUrl,
    },
  };
}

// запрос к «серверу» внутри телефона: по одному, после изменений база сразу сохраняется
function call(path, body, method) {
  const run = async () => {
    const req = new Request('https://sklad.local/api/' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    let res;
    try { res = await api(req, env, path.split('?')[0]); } catch (e) {
      if (e instanceof HttpError) res = fail(e.status, e.message, e.extra);
      else { console.error(e); dirty = false; await reloadDb(); res = fail(500, 'Ошибка: ' + (e?.message || e)); }
    }
    await save();
    return res;
  };
  const p = queue.then(run, run);
  queue = p.catch(() => {});
  return p;
}
async function reloadDb() { const bytes = await idb.get('kv', 'db'); open(bytes ? new Uint8Array(bytes) : null); }

// ---------- копия данных: один файл .json (база + фото) ----------
async function backup() {
  await queue;
  const photos = [];
  for (const k of await idb.keys('photos')) {
    const blob = await idb.get('photos', k);
    if (blob) photos.push({ id: k, type: blob.type, data: b64(new Uint8Array(await blob.arrayBuffer())) });
  }
  const at = new Date();
  const name = `sklad-kopiya-${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}.json`;
  const data = JSON.stringify({ app: 'sklad', v: 1, at: at.toISOString(), db: b64(db.export()), photos });
  return new File([data], name, { type: 'application/json' });
}
async function restore(file) {
  let j;
  try { j = JSON.parse(await file.text()); } catch { throw new Error('Это не файл копии «Склада»'); }
  if (j?.app !== 'sklad' || !j.db) throw new Error('Это не файл копии «Склада»');
  const bytes = unb64(j.db);
  const test = new SQL.Database(bytes);
  try { test.exec('SELECT COUNT(*) FROM products'); } catch { throw new Error('Файл копии повреждён'); } finally { test.close(); }
  await queue;
  await idb.clear('photos');
  for (const p of j.photos || []) await idb.put('photos', p.id, new Blob([unb64(p.data)], { type: p.type || 'image/jpeg' }));
  await idb.put('kv', 'db', bytes);
  for (const u of urls.values()) URL.revokeObjectURL(u);
  urls.clear();
  await reloadDb(); await gcPhotos(); await save();
  return { at: j.at };
}
async function wipe() {
  await queue;
  await idb.clear('photos'); await idb.del('kv', 'db');
  await reloadDb(); await save();
}

async function start() {
  try { await navigator.storage?.persist?.(); } catch { /* браузер может отказать — данные всё равно сохраняются */ }
  IDB = await idbOpen();
  SQL = await window.initSqlJs({ locateFile: (f) => 'vendor/' + f });
  await reloadDb();
  await gcPhotos();
  await save();
  const persisted = await navigator.storage?.persisted?.().catch(() => false);
  window.__sk = { call, backup, restore, wipe, persisted };
  dispatchEvent(new Event('sk-ready'));
}
start().catch((e) => {
  console.error(e);
  window.__skError = e;
  dispatchEvent(new Event('sk-ready'));
});
