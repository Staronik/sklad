// Склад — логика учёта (общая для сервера Cloudflare и для режима «всё в телефоне»).
// Склад — учёт товаров интернет-магазина в Instagram.
// Товар: фото, название, категория, себестоимость, цена продажи; строки размер × цвет с количеством.
// Приход, продажа (заказ), отмена и возврат (товар вернулся на склад), списание, пересчёт.
// Клиенты, расходы, отчёты по выручке и прибыли. Один владелец: вход по паролю, токен подписан HMAC.

const DEFAULTS = {
  name: '', currency: 'сом', low: '2', insta: '', wa: '', goal: '0',
  sizes: '42 44 46 48 50 52 54',
  pays: 'Наличные\nMBank\nO!Деньги\nЭлсом\nПеревод на карту',
  ships: 'Самовывоз\nКурьер по Бишкеку\nЫлдам экспресс\nПочта\nТакси',
  exp_cats: 'Реклама в Instagram\nАренда\nДоставка\nУпаковка\nЗарплата\nПрочее',
  sources: 'Реклама (таргет)\nСторис\nReels\nTikTok\nПосоветовали\nПостоянный клиент',
  pay_info: '',
};
const STATUSES = ['new', 'sent', 'done', 'cancel', 'return'];
const DEAD = ['cancel', 'return'];
const LIVE = "o.status NOT IN ('cancel', 'return')";
const PASS_RE = /^[\x21-\x7E]{8,64}$/;
const DAY_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const BD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const bday = (v) => (BD_RE.test(String(v ?? '')) ? String(v) : '');
const MIN = 6e4, DAY = 864e5, TZ = 6 * 36e5; // Бишкек, UTC+6
const enc = new TextEncoder();

const json = (d, status = 200) => new Response(JSON.stringify(d), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
export const fail = (status, error, extra) => json({ error, ...extra }, status);
export class HttpError extends Error { constructor(status, msg, extra) { super(msg); this.status = status; this.extra = extra; } }
const b64u = (bytes) => { let s = ''; for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const rand = (n) => b64u(crypto.getRandomValues(new Uint8Array(n)));
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const int = (v, lo, hi) => { const n = Math.round(+v); return v !== null && v !== '' && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
// null = пусто, undefined = не число / вне диапазона
const dec = (v, lo, hi) => {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = +String(v).replace(/\s/g, '').replace(',', '.');
  return Number.isFinite(n) && n >= lo && n <= hi ? n : undefined;
};
const money = (n) => Math.round((+n || 0) * 100) / 100;
const need = (v, msg) => { if (v === undefined) throw new HttpError(400, msg); return v; };
const kgDay = (off = 0) => new Date(Date.now() + TZ + off * DAY).toISOString().slice(0, 10);
const okDay = (d, def = kgDay()) => (DAY_RE.test(d || '') ? d : def);
const label = (v) => [v.size, v.color].filter(Boolean).join(' / ') || 'без размера';
const lines = (v) => [...new Set(String(v ?? '').split('\n').map((s) => s.trim().slice(0, 60)).filter(Boolean))].slice(0, 30);
// 0555 123456 → 996555123456, 555123456 → 996555123456
const phoneNorm = (p) => {
  let d = String(p ?? '').replace(/\D/g, '').slice(0, 15);
  if (d.length === 10 && d[0] === '0') d = '996' + d.slice(1);
  else if (d.length === 9) d = '996' + d;
  return d;
};
const instaNorm = (s) => str(s, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@+/, '').replace(/[/?#].*$/, '').toLowerCase().slice(0, 40);

// ---------- вход ----------

const keys = new Map();
async function hmac(secret, msg) {
  let k = keys.get(secret);
  if (!k) { k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); keys.set(secret, k); }
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function same(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function hashPass(p, salt = rand(16), it = 100000) {
  const k = await crypto.subtle.importKey('raw', enc.encode(p), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: it }, k, 256);
  return `pbkdf2$${it}$${salt}$${b64u(bits)}`;
}
async function checkPass(p, stored) {
  const [, it, salt] = String(stored).split('$');
  return !!salt && same(await hashPass(String(p ?? ''), salt, +it), stored);
}

async function getSettings(env) {
  const { results } = await env.DB.prepare('SELECT k, v FROM settings').all();
  const s = { ...DEFAULTS };
  for (const r of results) s[r.k] = r.v;
  return s;
}
const setSetting = (env, k, v) => env.DB.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, String(v));

// token = exp.sig; подпись включает хвост хэша пароля, поэтому смена пароля выкидывает старые входы
async function passTag(env, s) { return s.pass || await hmac(env.SESSION_SECRET, 'pw:' + (env.ADMIN_PASSWORD || '')); }
async function issue(env, tag) {
  const exp = Date.now() + 90 * DAY;
  return `${exp}.${await hmac(env.SESSION_SECRET, `a.${exp}.${tag.slice(-16)}`)}`;
}
async function authed(req, env) {
  if (env.LOCAL) return true;
  const [exp, sig] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
  if (!sig || !(+exp > Date.now()) || !env.SESSION_SECRET) return false;
  const tag = await passTag(env, await getSettings(env));
  return same(sig, await hmac(env.SESSION_SECRET, `a.${exp}.${tag.slice(-16)}`));
}
async function passOk(env, s, pw) {
  return s.pass ? checkPass(pw, s.pass) : !!env.ADMIN_PASSWORD && same(String(pw ?? ''), env.ADMIN_PASSWORD);
}
async function login(req, env, b) {
  if (!env.SESSION_SECRET) return fail(500, 'Сервер не настроен');
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM fails WHERE ip = ? AND ts > ?').bind(ip, Date.now() - 15 * MIN).first();
  if (n >= 10) return fail(429, 'Слишком много попыток. Подождите 15 минут.');
  const s = await getSettings(env);
  if (!await passOk(env, s, b.password)) {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO fails (ip, ts) VALUES (?, ?)').bind(ip, Date.now()),
      env.DB.prepare('DELETE FROM fails WHERE ts < ?').bind(Date.now() - DAY),
    ]);
    return fail(401, 'Неверный пароль');
  }
  return json({ token: await issue(env, await passTag(env, s)) });
}
async function changePass(env, b) {
  const s = await getSettings(env), nw = String(b.new || '');
  if (!await passOk(env, s, b.old)) return fail(400, 'Текущий пароль неверный');
  if (!PASS_RE.test(nw)) return fail(400, 'Новый пароль: минимум 8 символов, только латинские буквы, цифры и знаки');
  const hp = await hashPass(nw);
  await setSetting(env, 'pass', hp).run();
  return json({ token: await issue(env, hp) });
}

// ---------- настройки ----------

async function boot(env) {
  const s = await getSettings(env);
  delete s.pass;
  return json({ settings: s, today: kgDay() });
}
async function saveSettings(env, b) {
  const st = [], put = (k, v) => st.push(setSetting(env, k, v));
  if (b.name !== undefined) put('name', str(b.name, 80));
  if (b.currency !== undefined) put('currency', str(b.currency, 12));
  if (b.low !== undefined) put('low', int(b.low, 0, 1000) ?? 2);
  if (b.insta !== undefined) put('insta', instaNorm(b.insta));
  if (b.wa !== undefined) put('wa', str(b.wa, 30));
  if (b.sizes !== undefined) put('sizes', str(b.sizes, 400));
  if (b.goal !== undefined) put('goal', money(need(dec(b.goal, 0, 1e12), 'Цель указана неверно') ?? 0));
  if (b.pay_info !== undefined) put('pay_info', str(b.pay_info, 300));
  for (const k of ['pays', 'ships', 'exp_cats', 'sources']) if (b[k] !== undefined) put(k, lines(b[k]).join('\n'));
  if (st.length) await env.DB.batch(st);
  return boot(env);
}

// ---------- фото: сжимаются на телефоне, лежат в D1, отдаются по подписанной ссылке ----------

async function savePhoto(env, data) {
  if (!data) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(data));
  if (!m) throw new HttpError(400, 'Фото не распознано');
  const bin = atob(m[2]);
  if (bin.length > 1.6e6) throw new HttpError(400, 'Фото слишком большое');
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  if (env.PHOTOS) return env.PHOTOS.save(u8, m[1]);
  const r = await env.DB.prepare('INSERT INTO photos (data, mime, created) VALUES (?, ?, ?)').bind(u8.buffer, m[1], Date.now()).run();
  return r.meta.last_row_id;
}
// срок ссылки округлён до суток — ссылка не меняется весь день, телефон берёт фото из кэша
async function photoUrl(env, id) {
  if (!id) return null;
  if (env.PHOTOS) return env.PHOTOS.url(id);
  const exp = (Math.floor(Date.now() / DAY) + 2) * DAY;
  return `/api/photo/${id}?e=${exp}&s=${await hmac(env.SESSION_SECRET, `ph.${id}.${exp}`)}`;
}
async function photo(env, id, url) {
  const e = +url.searchParams.get('e'), sig = url.searchParams.get('s') || '';
  if (!id || !(e > Date.now()) || !same(sig, await hmac(env.SESSION_SECRET, `ph.${id}.${e}`))) return fail(403, 'Ссылка на фото устарела');
  const r = await env.DB.prepare('SELECT data, mime FROM photos WHERE id = ?').bind(id).first();
  if (!r) return fail(404, 'Фото не найдено');
  return new Response(new Uint8Array(r.data), { headers: { 'content-type': r.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
}

// ---------- товары ----------

async function products(env) {
  const [p, v, s] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM products ORDER BY archived, updated DESC'),
    env.DB.prepare('SELECT id, product_id, size, color, qty FROM variants WHERE gone = 0 ORDER BY product_id, pos, id'),
    env.DB.prepare(`SELECT i.product_id, SUM(i.qty) AS sold, SUM(CASE WHEN o.day >= ? THEN i.qty ELSE 0 END) AS sold30, MAX(o.day) AS last
      FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${LIVE} GROUP BY i.product_id`).bind(kgDay(-30)),
  ]);
  const V = new Map();
  for (const r of v.results) {
    if (!V.has(r.product_id)) V.set(r.product_id, []);
    V.get(r.product_id).push({ id: r.id, size: r.size, color: r.color, qty: r.qty });
  }
  const SS = new Map(s.results.map((r) => [r.product_id, r]));
  const list = await Promise.all(p.results.map(async (x) => {
    const vs = V.get(x.id) || [], st = SS.get(x.id);
    return { ...x, photo_url: await photoUrl(env, x.photo_id), variants: vs, qty: vs.reduce((a, b) => a + b.qty, 0), sold: st?.sold || 0, sold30: st?.sold30 || 0, last_sale: st?.last || null };
  }));
  return json({ products: list });
}

function cleanVariants(arr) {
  const out = [], seen = new Set();
  for (const r of Array.isArray(arr) ? arr.slice(0, 300) : []) {
    const size = str(r.size, 20), color = str(r.color, 30), k = `${size}|${color}`.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ size, color, qty: int(r.qty, 0, 1e6) || 0 });
  }
  if (!out.length) out.push({ size: '', color: '', qty: 0 });
  return out;
}
function productFields(b) {
  const name = str(b.name, 120);
  if (!name) throw new HttpError(400, 'Введите название товара');
  const cost = need(dec(b.cost, 0, 1e9), 'Себестоимость указана неверно');
  const price = need(dec(b.price, 0, 1e9), 'Цена продажи указана неверно');
  const old = need(dec(b.old_price, 0, 1e9), 'Цена до скидки указана неверно');
  return { name, sku: str(b.sku, 40), category: str(b.category, 40), cost: money(cost), price: money(price), old_price: money(old), note: str(b.note, 1000) };
}
const moveSql = 'INSERT INTO moves (ts, day, kind, product_id, variant_id, qty, cost, order_id, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)';

async function createProduct(env, b) {
  const f = productFields(b), vs = cleanVariants(b.variants), now = Date.now(), day = kgDay();
  const pid = await savePhoto(env, b.photo);
  const r = await env.DB.prepare('INSERT INTO products (name, sku, category, cost, price, old_price, note, photo_id, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(f.name, f.sku, f.category, f.cost, f.price, f.old_price, f.note, pid, now, now).run();
  const id = r.meta.last_row_id, st = [];
  vs.forEach((v, i) => {
    st.push(env.DB.prepare('INSERT INTO variants (product_id, size, color, qty, pos) VALUES (?, ?, ?, ?, ?)').bind(id, v.size, v.color, v.qty, i));
    if (v.qty) st.push(env.DB.prepare(`INSERT INTO moves (ts, day, kind, product_id, variant_id, qty, cost, note)
      SELECT ?, ?, 'in', ?, id, ?, ?, 'Начальный остаток' FROM variants WHERE product_id = ? AND size = ? AND color = ?`).bind(now, day, id, v.qty, f.cost, id, v.size, v.color));
  });
  try { await env.DB.batch(st); } catch (e) {
    await env.DB.batch([env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id), env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(pid || 0)]);
    throw e;
  }
  return json({ id });
}

async function updateProduct(env, id, b) {
  const p = await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Товар не найден');
  const f = productFields({ ...p, ...b }), st = [];
  let photoId = p.photo_id;
  if (b.photo) {
    photoId = await savePhoto(env, b.photo);
    if (p.photo_id) st.push(env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(p.photo_id));
  } else if (b.photo === null && p.photo_id) {
    photoId = null;
    st.push(env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(p.photo_id));
  }
  const archived = b.archived === undefined ? p.archived : (b.archived ? 1 : 0);
  st.push(env.DB.prepare('UPDATE products SET name = ?, sku = ?, category = ?, cost = ?, price = ?, old_price = ?, note = ?, photo_id = ?, archived = ?, updated = ? WHERE id = ?')
    .bind(f.name, f.sku, f.category, f.cost, f.price, f.old_price, f.note, photoId, archived, Date.now(), id));
  if (Array.isArray(b.variants)) {
    // нужный список размер × цвет: совпавшие строки остаются, новые добавляются, лишние убираются (только с нулём на складе)
    const key = (v) => `${v.size}|${v.color}`.toLowerCase();
    const want = new Map(cleanVariants(b.variants).map((v, i) => [key(v), { ...v, pos: i }]));
    const { results: cur } = await env.DB.prepare('SELECT id, size, color, qty, gone FROM variants WHERE product_id = ?').bind(id).all();
    for (const c of cur) {
      const w = want.get(key(c));
      if (w) {
        st.push(env.DB.prepare('UPDATE variants SET size = ?, color = ?, pos = ?, gone = 0 WHERE id = ?').bind(w.size, w.color, w.pos, c.id));
        want.delete(key(c));
      } else if (!c.gone) {
        if (c.qty !== 0) throw new HttpError(400, `Нельзя убрать «${label(c)}»: на складе ${c.qty} шт. Сначала продайте или спишите.`);
        st.push(env.DB.prepare('UPDATE variants SET gone = 1 WHERE id = ?').bind(c.id));
      }
    }
    for (const w of want.values()) st.push(env.DB.prepare('INSERT INTO variants (product_id, size, color, pos) VALUES (?, ?, ?, ?)').bind(id, w.size, w.color, w.pos));
  }
  await env.DB.batch(st);
  return json({ ok: true });
}

async function deleteProduct(env, id) {
  const p = await env.DB.prepare('SELECT photo_id FROM products WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Товар не найден');
  const used = await env.DB.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1').bind(id).first();
  if (used) throw new HttpError(400, 'Товар уже продавался — его нельзя удалить, только убрать в архив');
  await env.DB.batch([
    env.DB.prepare('DELETE FROM moves WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM waits WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM variants WHERE product_id = ?').bind(id),
    env.DB.prepare('DELETE FROM photos WHERE id = ?').bind(p.photo_id || 0),
    env.DB.prepare('DELETE FROM products WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

// приход, списание, пересчёт по строкам размер × цвет
async function stockOp(env, b) {
  const kind = b.kind;
  if (!['in', 'writeoff', 'adjust'].includes(kind)) throw new HttpError(400, 'Неизвестная операция');
  const id = int(b.product_id, 1, 1e12);
  const p = id && await env.DB.prepare('SELECT * FROM products WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Товар не найден');
  const { results: vs } = await env.DB.prepare('SELECT id, size, color, qty FROM variants WHERE product_id = ? AND gone = 0').bind(id).all();
  const V = new Map(vs.map((v) => [v.id, v])), todo = [];
  for (const l of Array.isArray(b.lines) ? b.lines : []) {
    const v = V.get(int(l.variant_id, 1, 1e12)), q = int(l.qty, 0, 1e6);
    if (!v || q === null) continue;
    const d = kind === 'in' ? q : kind === 'writeoff' ? -q : q - v.qty;
    if (!d) continue;
    if (kind === 'writeoff' && q > Math.max(0, v.qty)) throw new HttpError(400, `Нельзя списать ${q} шт «${label(v)}»: на складе ${Math.max(0, v.qty)}`);
    todo.push({ v, d });
  }
  if (!todo.length) throw new HttpError(400, kind === 'adjust' ? 'Количество не изменилось' : 'Укажите количество');
  const now = Date.now(), day = okDay(b.day), note = str(b.note, 200);
  let cost = p.cost, unit = p.cost;
  if (kind === 'in') {
    const c = need(dec(b.cost, 0, 1e9), 'Себестоимость указана неверно');
    if (c !== null) {
      // новая себестоимость = средняя между тем, что лежит на складе, и новым приходом
      const inQ = todo.reduce((a, t) => a + t.d, 0), have = Math.max(0, vs.reduce((a, v) => a + v.qty, 0));
      unit = money(c);
      cost = money((have * p.cost + inQ * unit) / (have + inQ));
    }
  }
  const st = [];
  for (const { v, d } of todo) {
    st.push(env.DB.prepare('UPDATE variants SET qty = qty + ? WHERE id = ?').bind(d, v.id));
    st.push(env.DB.prepare(moveSql).bind(now, day, kind, id, v.id, d, kind === 'in' ? unit : p.cost, null, note));
  }
  st.push(env.DB.prepare('UPDATE products SET cost = ?, updated = ? WHERE id = ?').bind(cost, now, id));
  await env.DB.batch(st);
  let waiting = [];
  if (kind === 'in') {
    const vids = todo.map((t) => t.v.id);
    const { results } = await env.DB.prepare(`${WAIT_SQL} WHERE w.done = 0 AND w.product_id = ? AND (w.variant_id IS NULL OR w.variant_id IN (SELECT value FROM json_each(?))) ORDER BY w.created`)
      .bind(id, JSON.stringify(vids)).all();
    waiting = results;
  }
  return json({ ok: true, cost, waiting });
}

async function moves(env, id) {
  const { results } = await env.DB.prepare(`SELECT m.id, m.ts, m.day, m.kind, m.qty, m.cost, m.order_id, m.note, v.size, v.color
    FROM moves m LEFT JOIN variants v ON v.id = m.variant_id WHERE m.product_id = ? ORDER BY m.ts DESC, m.id DESC LIMIT 300`).bind(id).all();
  return json({ moves: results });
}

// ---------- лист ожидания ----------

const WAIT_SQL = `SELECT w.*, p.name AS product, p.price, p.photo_id, v.size, v.color,
  CASE WHEN w.variant_id IS NULL THEN (SELECT COALESCE(SUM(qty), 0) FROM variants WHERE product_id = w.product_id AND gone = 0) ELSE COALESCE(v.qty, 0) END AS have
  FROM waits w JOIN products p ON p.id = w.product_id LEFT JOIN variants v ON v.id = w.variant_id`;
async function waits(env, url) {
  const pid = int(url.searchParams.get('product'), 1, 1e12);
  const { results } = await env.DB.prepare(`${WAIT_SQL}${pid ? ' WHERE w.product_id = ?' : ''} ORDER BY w.done, w.created DESC LIMIT 1000`).bind(...(pid ? [pid] : [])).all();
  return json({ waits: await Promise.all(results.map(async (w) => ({ ...w, photo_url: await photoUrl(env, w.photo_id) }))) });
}
async function addWait(env, b) {
  const pid = int(b.product_id, 1, 1e12);
  const p = pid && await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(pid).first();
  if (!p) throw new HttpError(404, 'Товар не найден');
  let vid = int(b.variant_id, 1, 1e12);
  if (vid && !await env.DB.prepare('SELECT 1 FROM variants WHERE id = ? AND product_id = ?').bind(vid, pid).first()) vid = null;
  const c = await upsertClient(env, b.client || {});
  if (!c.name && !c.phone && !c.insta) throw new HttpError(400, 'Укажите, кто ждёт: имя, телефон или Instagram');
  const r = await env.DB.prepare('INSERT INTO waits (product_id, variant_id, client_id, name, phone, insta, note, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(pid, vid, c.id, c.name, c.phone, c.insta, str(b.note, 300), Date.now()).run();
  return json({ id: r.meta.last_row_id });
}
async function updateWait(env, id, b) {
  const w = await env.DB.prepare('SELECT * FROM waits WHERE id = ?').bind(id).first();
  if (!w) throw new HttpError(404, 'Запись не найдена');
  await env.DB.prepare('UPDATE waits SET done = ?, note = ? WHERE id = ?').bind(b.done === undefined ? w.done : (b.done ? 1 : 0), b.note === undefined ? w.note : str(b.note, 300), id).run();
  return json({ ok: true });
}

// ---------- закупка: что заканчивается при нынешней скорости продаж ----------

async function restock(env, url) {
  const weeks = int(url.searchParams.get('weeks'), 1, 12) || 3;
  const { results } = await env.DB.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.qty, p.name, p.cost, p.price, p.photo_id,
      COALESCE((SELECT SUM(i.qty) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE i.variant_id = v.id AND ${LIVE} AND o.day >= ?), 0) AS sold30,
      (SELECT COUNT(*) FROM waits w WHERE w.done = 0 AND w.product_id = v.product_id AND (w.variant_id = v.id OR w.variant_id IS NULL)) AS waiting,
      (SELECT m.note FROM moves m WHERE m.product_id = v.product_id AND m.kind = 'in' AND m.note != '' AND m.note != 'Начальный остаток' ORDER BY m.ts DESC LIMIT 1) AS supplier
    FROM variants v JOIN products p ON p.id = v.product_id WHERE v.gone = 0 AND p.archived = 0`).bind(kgDay(-30)).all();
  const list = [];
  for (const r of results) {
    const perDay = r.sold30 / 30, have = Math.max(0, r.qty);
    const need = Math.max(Math.ceil(perDay * 7 * weeks) - have, r.waiting > 0 && have === 0 ? r.waiting : 0);
    if (need <= 0) continue;
    list.push({ ...r, per_week: Math.round(perDay * 7 * 10) / 10, days_left: perDay > 0 ? Math.floor(have / perDay) : null, need, photo_url: await photoUrl(env, r.photo_id) });
  }
  list.sort((a, b) => (a.days_left ?? 999) - (b.days_left ?? 999) || b.need - a.need);
  return json({ weeks, items: list });
}

// ---------- клиенты ----------

async function upsertClient(env, c = {}) {
  const name = str(c.name, 80), phone = phoneNorm(c.phone), insta = instaNorm(c.insta), city = str(c.city, 60), address = str(c.address, 200);
  const snap = { name, phone, insta, city, address };
  if (!name && !phone && !insta) return { id: null, ...snap };
  let row = null;
  const cid = int(c.id, 1, 1e12);
  if (cid) row = await env.DB.prepare('SELECT id FROM clients WHERE id = ?').bind(cid).first();
  if (!row && phone) row = await env.DB.prepare('SELECT id FROM clients WHERE phone = ? ORDER BY id LIMIT 1').bind(phone).first();
  if (!row && insta) row = await env.DB.prepare('SELECT id FROM clients WHERE insta = ? ORDER BY id LIMIT 1').bind(insta).first();
  if (row) {
    await env.DB.prepare(`UPDATE clients SET name = COALESCE(NULLIF(?, ''), name), phone = COALESCE(NULLIF(?, ''), phone), insta = COALESCE(NULLIF(?, ''), insta),
      city = COALESCE(NULLIF(?, ''), city), address = COALESCE(NULLIF(?, ''), address) WHERE id = ?`).bind(name, phone, insta, city, address, row.id).run();
    return { id: row.id, ...snap };
  }
  const r = await env.DB.prepare('INSERT INTO clients (name, phone, insta, city, address, created) VALUES (?, ?, ?, ?, ?, ?)').bind(name, phone, insta, city, address, Date.now()).run();
  return { id: r.meta.last_row_id, ...snap };
}

async function clients(env) {
  const { results } = await env.DB.prepare(`SELECT c.*, COUNT(o.id) AS n, COALESCE(SUM(o.goods), 0) AS spent, MAX(o.day) AS last
    FROM clients c LEFT JOIN orders o ON o.client_id = c.id AND ${LIVE} GROUP BY c.id ORDER BY last IS NULL, last DESC, c.id DESC`).all();
  return json({ clients: results });
}
async function updateClient(env, id, b) {
  const c = await env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first();
  if (!c) throw new HttpError(404, 'Клиент не найден');
  const v = (k, max, fn = str) => (b[k] === undefined ? c[k] : fn(b[k], max));
  await env.DB.prepare('UPDATE clients SET name = ?, phone = ?, insta = ?, city = ?, address = ?, note = ?, birthday = ? WHERE id = ?')
    .bind(v('name', 80), v('phone', 0, phoneNorm), v('insta', 0, instaNorm), v('city', 60), v('address', 200), v('note', 1000), v('birthday', 0, bday), id).run();
  return json({ ok: true });
}
async function deleteClient(env, id) {
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET client_id = NULL WHERE client_id = ?').bind(id),
    env.DB.prepare('DELETE FROM clients WHERE id = ?').bind(id),
  ]);
  return json({ ok: true });
}

// ---------- заказы ----------

const ORDER_SQL = `SELECT o.*, (SELECT json_group_array(json_object('product_id', i.product_id, 'variant_id', i.variant_id, 'name', i.name,
  'size', i.size, 'color', i.color, 'qty', i.qty, 'price', i.price, 'cost', i.cost)) FROM order_items i WHERE i.order_id = o.id) AS items FROM orders o`;
const orderRow = (o) => ({ ...o, items: JSON.parse(o.items || '[]') });

async function orders(env, url) {
  const q = url.searchParams, where = [], bind = [];
  const from = q.get('from'), to = q.get('to'), cid = int(q.get('client'), 1, 1e12);
  if (DAY_RE.test(from || '')) { where.push('o.day >= ?'); bind.push(from); }
  if (DAY_RE.test(to || '')) { where.push('o.day <= ?'); bind.push(to); }
  if (cid) { where.push('o.client_id = ?'); bind.push(cid); }
  const lim = int(q.get('limit'), 1, 20000) || 500;
  const { results } = await env.DB.prepare(`${ORDER_SQL}${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY o.day DESC, o.id DESC LIMIT ${lim}`).bind(...bind).all();
  return json({ orders: results.map(orderRow) });
}
async function order(env, id) {
  const o = await env.DB.prepare(`${ORDER_SQL} WHERE o.id = ?`).bind(id).first();
  if (!o) throw new HttpError(404, 'Заказ не найден');
  return json({ order: orderRow(o) });
}

// проверка остатков: можно продать в минус только с allow_minus (предзаказ)
function checkStock(lines, allowMinus) {
  if (allowMinus) return;
  const want = new Map();
  for (const l of lines) want.set(l.v.id, (want.get(l.v.id) || 0) + l.qty);
  for (const [vid, q] of want) {
    const v = lines.find((l) => l.v.id === vid).v;
    if (q > v.qty) throw new HttpError(409, `Не хватает на складе: «${v.name}» ${label(v)} — есть ${Math.max(0, v.qty)} шт, нужно ${q}`, { short: true });
  }
}
const takeStmts = (env, lines, oid, kind, sign, note, now, day) => lines.flatMap((l) => [
  env.DB.prepare(sign > 0 ? 'UPDATE variants SET qty = qty + ?, gone = 0 WHERE id = ?' : 'UPDATE variants SET qty = qty - ? WHERE id = ?').bind(l.qty, l.v.id),
  env.DB.prepare(moveSql).bind(now, day, kind, l.v.product_id, l.v.id, sign * l.qty, l.cost ?? l.v.cost, oid, note),
]);

async function createOrder(env, b) {
  const items = Array.isArray(b.items) ? b.items.slice(0, 100) : [];
  const ids = items.map((i) => int(i.variant_id, 1, 1e12)).filter(Boolean);
  if (!ids.length) throw new HttpError(400, 'Добавьте товар в заказ');
  const { results: vs } = await env.DB.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.qty, p.name, p.cost, p.price
    FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids)).all();
  const V = new Map(vs.map((v) => [v.id, v])), ls = [];
  for (const it of items) {
    const v = V.get(int(it.variant_id, 1, 1e12));
    if (!v) throw new HttpError(400, 'Товар не найден — обновите страницу');
    const qty = int(it.qty, 1, 1e5);
    if (!qty) throw new HttpError(400, `Количество для «${v.name}» указано неверно`);
    const price = need(dec(it.price, 0, 1e9), `Цена для «${v.name}» указана неверно`);
    ls.push({ v, qty, price: money(price ?? v.price), cost: v.cost });
  }
  checkStock(ls, !!b.allow_minus);
  const discount = money(need(dec(b.discount, 0, 1e9), 'Скидка указана неверно'));
  const shipFee = money(need(dec(b.ship_fee, 0, 1e9), 'Доставка указана неверно'));
  const sub = ls.reduce((a, l) => a + l.qty * l.price, 0);
  if (discount > sub) throw new HttpError(400, 'Скидка больше суммы заказа');
  const goods = money(sub - discount), cost = money(ls.reduce((a, l) => a + l.qty * l.cost, 0));
  const c = await upsertClient(env, b.client || {});
  const now = Date.now(), day = okDay(b.day);
  const r = await env.DB.prepare(`INSERT INTO orders (day, client_id, name, phone, insta, city, address, ship, ship_fee, track, pay, paid, discount, goods, cost, status, note, source, created, updated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`)
    .bind(day, c.id, c.name, c.phone, c.insta, c.city, c.address, str(b.ship, 60), shipFee, str(b.track, 80), str(b.pay, 60), b.paid ? 1 : 0, discount, goods, cost, str(b.note, 1000), str(b.source, 60), now, now).run();
  const oid = r.meta.last_row_id;
  const st = ls.map((l) => env.DB.prepare('INSERT INTO order_items (order_id, product_id, variant_id, name, size, color, qty, price, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(oid, l.v.product_id, l.v.id, l.v.name, l.v.size, l.v.color, l.qty, l.price, l.cost));
  st.push(...takeStmts(env, ls, oid, 'sale', -1, '', now, day));
  try { await env.DB.batch(st); } catch (e) {
    await env.DB.batch([env.DB.prepare('DELETE FROM order_items WHERE order_id = ?').bind(oid), env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(oid)]);
    throw e;
  }
  return order(env, oid);
}

async function itemLines(env, oid) {
  const { results } = await env.DB.prepare(`SELECT i.qty, i.cost, v.id, v.product_id, v.size, v.color, v.qty AS have, i.name
    FROM order_items i JOIN variants v ON v.id = i.variant_id WHERE i.order_id = ?`).bind(oid).all();
  return results.map((r) => ({ qty: r.qty, cost: r.cost, v: { id: r.id, product_id: r.product_id, size: r.size, color: r.color, qty: r.have, name: r.name } }));
}

async function updateOrder(env, id, b) {
  const o = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!o) throw new HttpError(404, 'Заказ не найден');
  const st = [], set = {}, now = Date.now();
  if (b.status !== undefined && b.status !== o.status) {
    if (!STATUSES.includes(b.status)) throw new HttpError(400, 'Неизвестный статус');
    const was = !DEAD.includes(o.status), will = !DEAD.includes(b.status);
    if (was !== will) {
      const ls = await itemLines(env, id);
      if (was) st.push(...takeStmts(env, ls, id, b.status, 1, b.status === 'return' ? 'Возврат' : 'Отмена заказа', now, kgDay()));
      else {
        checkStock(ls, !!b.allow_minus);
        st.push(...takeStmts(env, ls, id, 'sale', -1, 'Заказ восстановлен', now, kgDay()));
      }
    }
    set.status = b.status;
  }
  if (b.paid !== undefined) set.paid = b.paid ? 1 : 0;
  for (const [k, max] of [['pay', 60], ['ship', 60], ['source', 60], ['track', 80], ['note', 1000], ['name', 80], ['city', 60], ['address', 200]]) if (b[k] !== undefined) set[k] = str(b[k], max);
  if (b.phone !== undefined) set.phone = phoneNorm(b.phone);
  if (b.insta !== undefined) set.insta = instaNorm(b.insta);
  if (b.ship_fee !== undefined) set.ship_fee = money(need(dec(b.ship_fee, 0, 1e9), 'Доставка указана неверно'));
  if (b.day !== undefined && DAY_RE.test(b.day)) set.day = b.day;
  const ks = Object.keys(set);
  st.push(env.DB.prepare(`UPDATE orders SET ${ks.map((k) => k + ' = ?').join(', ')}${ks.length ? ', ' : ''}updated = ? WHERE id = ?`).bind(...ks.map((k) => set[k]), now, id));
  await env.DB.batch(st);
  return order(env, id);
}

async function deleteOrder(env, id) {
  const o = await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(id).first();
  if (!o) throw new HttpError(404, 'Заказ не найден');
  const st = [];
  if (!DEAD.includes(o.status)) st.push(...takeStmts(env, await itemLines(env, id), id, 'cancel', 1, 'Заказ удалён', Date.now(), kgDay()));
  st.push(env.DB.prepare('DELETE FROM order_items WHERE order_id = ?').bind(id), env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id));
  await env.DB.batch(st);
  return json({ ok: true });
}

// ---------- расходы ----------

async function expenses(env, url) {
  const from = okDay(url.searchParams.get('from'), '0000-01-01'), to = okDay(url.searchParams.get('to'), '9999-12-31');
  const { results } = await env.DB.prepare('SELECT * FROM expenses WHERE day BETWEEN ? AND ? ORDER BY day DESC, id DESC LIMIT 2000').bind(from, to).all();
  return json({ expenses: results });
}
async function addExpense(env, b) {
  const amount = dec(b.amount, 0.01, 1e9);
  if (!amount) throw new HttpError(400, 'Введите сумму');
  const r = await env.DB.prepare('INSERT INTO expenses (day, category, amount, note, created) VALUES (?, ?, ?, ?, ?)')
    .bind(okDay(b.day), str(b.category, 60) || 'Прочее', money(amount), str(b.note, 300), Date.now()).run();
  return json({ id: r.meta.last_row_id });
}

// ---------- сводка и отчёты ----------

const kpiSql = (env, from, to) => env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(goods), 0) AS goods, COALESCE(SUM(cost), 0) AS cost,
  COALESCE(SUM(ship_fee), 0) AS ship, COALESCE(SUM(CASE WHEN paid = 0 THEN goods + ship_fee ELSE 0 END), 0) AS unpaid
  FROM orders o WHERE ${LIVE} AND day BETWEEN ? AND ?`).bind(from, to);
const expSql = (env, from, to) => env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM expenses WHERE day BETWEEN ? AND ?').bind(from, to);
const STOCK_SQL = `SELECT COALESCE(SUM(v.qty), 0) AS units, COALESCE(SUM(v.qty * p.cost), 0) AS cost, COALESCE(SUM(v.qty * p.price), 0) AS price
  FROM variants v JOIN products p ON p.id = v.product_id WHERE v.qty > 0 AND v.gone = 0 AND p.archived = 0`;
const kpi = (r, e) => { const k = r.results[0]; return { n: k.n, goods: money(k.goods), cost: money(k.cost), profit: money(k.goods - k.cost), ship: money(k.ship), unpaid: money(k.unpaid), exp: money(e.results[0].s) }; };

async function home(env) {
  const t = kgDay(), m0 = t.slice(0, 8) + '01', d14 = kgDay(-13);
  const [td, te, mo, me, ser, un, nw, sk] = await env.DB.batch([
    kpiSql(env, t, t), expSql(env, t, t), kpiSql(env, m0, t), expSql(env, m0, t),
    env.DB.prepare(`SELECT day, SUM(goods) AS goods, SUM(goods - cost) AS profit, COUNT(*) AS n FROM orders o WHERE ${LIVE} AND day >= ? GROUP BY day`).bind(d14),
    env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(goods + ship_fee), 0) AS s FROM orders o WHERE ${LIVE} AND paid = 0`),
    env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'"),
    env.DB.prepare(STOCK_SQL),
  ]);
  const { results: wr } = await env.DB.prepare(`SELECT COUNT(*) AS n FROM (${WAIT_SQL} WHERE w.done = 0) WHERE have > 0`).all();
  const { results: bd } = await env.DB.prepare('SELECT id, name, insta FROM clients WHERE birthday = ? ORDER BY id LIMIT 20').bind(t.slice(5)).all();
  return json({
    today: t, day: kpi(td, te), month: kpi(mo, me), series: ser.results, waits_ready: wr[0].n, bdays: bd,
    unpaid: { n: un.results[0].n, sum: money(un.results[0].s) }, fresh: nw.results[0].n,
    stock: { units: sk.results[0].units, cost: money(sk.results[0].cost), price: money(sk.results[0].price) },
  });
}

async function report(env, url) {
  const from = okDay(url.searchParams.get('from'), kgDay().slice(0, 8) + '01'), to = okDay(url.searchParams.get('to'));
  const J = `FROM order_items i JOIN orders o ON o.id = i.order_id WHERE ${LIVE} AND o.day BETWEEN ? AND ?`;
  const [k, e, ser, top, cats, pays, ships, dead, units, ec, sk, src] = await env.DB.batch([
    kpiSql(env, from, to), expSql(env, from, to),
    env.DB.prepare(`SELECT day, SUM(goods) AS goods, SUM(goods - cost) AS profit, COUNT(*) AS n FROM orders o WHERE ${LIVE} AND day BETWEEN ? AND ? GROUP BY day ORDER BY day`).bind(from, to),
    env.DB.prepare(`SELECT i.product_id, MAX(i.name) AS name, SUM(i.qty) AS qty, SUM(i.qty * i.price) AS rev, SUM(i.qty * (i.price - i.cost)) AS profit ${J} GROUP BY i.product_id ORDER BY qty DESC, rev DESC LIMIT 20`).bind(from, to),
    env.DB.prepare(`SELECT COALESCE(p.category, '') AS category, SUM(i.qty) AS qty, SUM(i.qty * i.price) AS rev, SUM(i.qty * (i.price - i.cost)) AS profit
      FROM order_items i JOIN orders o ON o.id = i.order_id LEFT JOIN products p ON p.id = i.product_id WHERE ${LIVE} AND o.day BETWEEN ? AND ? GROUP BY p.category ORDER BY rev DESC`).bind(from, to),
    env.DB.prepare(`SELECT pay, COUNT(*) AS n, SUM(goods + ship_fee) AS sum FROM orders o WHERE ${LIVE} AND day BETWEEN ? AND ? GROUP BY pay ORDER BY sum DESC`).bind(from, to),
    env.DB.prepare(`SELECT ship, COUNT(*) AS n FROM orders o WHERE ${LIVE} AND day BETWEEN ? AND ? GROUP BY ship ORDER BY n DESC`).bind(from, to),
    env.DB.prepare(`SELECT status, COUNT(*) AS n, COALESCE(SUM(goods), 0) AS sum FROM orders o WHERE status IN ('cancel', 'return') AND day BETWEEN ? AND ? GROUP BY status`).bind(from, to),
    env.DB.prepare(`SELECT COALESCE(SUM(i.qty), 0) AS q ${J}`).bind(from, to),
    env.DB.prepare('SELECT category, SUM(amount) AS s FROM expenses WHERE day BETWEEN ? AND ? GROUP BY category ORDER BY s DESC').bind(from, to),
    env.DB.prepare(STOCK_SQL),
    env.DB.prepare(`SELECT source, COUNT(*) AS n, SUM(goods) AS rev, SUM(goods - cost) AS profit FROM orders o WHERE ${LIVE} AND day BETWEEN ? AND ? GROUP BY source ORDER BY rev DESC`).bind(from, to),
  ]);
  return json({
    from, to, sources: src.results, kpi: { ...kpi(k, e), units: units.results[0].q }, series: ser.results, top: top.results, cats: cats.results,
    pays: pays.results, ships: ships.results, dead: dead.results, exp_cats: ec.results,
    stock: { units: sk.results[0].units, cost: money(sk.results[0].cost), price: money(sk.results[0].price) },
  });
}

// ---------- маршруты ----------

// ---------- клиенты: вернуть, поздравить, предложить новинку ----------

async function reach(env) {
  const { results } = await env.DB.prepare(`SELECT c.id, c.name, c.phone, c.insta, c.birthday, COUNT(o.id) AS n, COALESCE(SUM(o.goods), 0) AS spent, MAX(o.day) AS last,
      (SELECT i.size FROM order_items i JOIN orders o2 ON o2.id = i.order_id WHERE o2.client_id = c.id AND i.size != '' AND o2.status NOT IN ('cancel', 'return')
        GROUP BY i.size ORDER BY SUM(i.qty) DESC LIMIT 1) AS size
    FROM clients c LEFT JOIN orders o ON o.client_id = c.id AND ${LIVE} GROUP BY c.id`).all();
  return json({ today: kgDay(), clients: results });
}
// кому предложить товар: брали такой же размер (или такую же категорию, если у товара нет размеров), но этот товар ещё не покупали
async function offer(env, id) {
  const p = await env.DB.prepare('SELECT id, category FROM products WHERE id = ?').bind(id).first();
  if (!p) throw new HttpError(404, 'Товар не найден');
  const { results: vs } = await env.DB.prepare("SELECT DISTINCT size FROM variants WHERE product_id = ? AND qty > 0 AND gone = 0 AND size != ''").bind(id).all();
  const sizes = new Set(vs.map((v) => v.size.toLowerCase()));
  const { results } = await env.DB.prepare(`SELECT c.id, c.name, c.phone, c.insta, MAX(o.day) AS last, COUNT(DISTINCT o.id) AS n,
      MAX(i.product_id = ?) AS bought, MAX(p.category = ? AND ? != '') AS cat, json_group_array(DISTINCT i.size) AS sizes
    FROM clients c JOIN orders o ON o.client_id = c.id AND ${LIVE} JOIN order_items i ON i.order_id = o.id LEFT JOIN products p ON p.id = i.product_id
    WHERE c.phone != '' OR c.insta != '' GROUP BY c.id`).bind(id, p.category, p.category).all();
  const out = [];
  for (const r of results) {
    if (r.bought) continue;
    const match = [...new Set(JSON.parse(r.sizes || '[]').filter((s) => s && sizes.has(String(s).toLowerCase())))];
    if (sizes.size ? !match.length : !r.cat) continue;
    out.push({ id: r.id, name: r.name, phone: r.phone, insta: r.insta, last: r.last, n: r.n, cat: !!r.cat, sizes: match });
  }
  out.sort((a, b) => b.cat - a.cat || String(b.last).localeCompare(String(a.last)));
  return json({ category: p.category, clients: out.slice(0, 200) });
}
// для «Когда покупают»: время оформления заказов за 120 дней
async function times(env) {
  const from = kgDay(-120);
  const { results } = await env.DB.prepare(`SELECT day, created FROM orders o WHERE ${LIVE} AND day >= ?`).bind(from).all();
  return json({ from, orders: results });
}
// для достижений: всего продаж, выручка, постоянные клиенты, выручка по дням
async function stats(env) {
  const [a, d, rep] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(goods), 0) AS rev FROM orders o WHERE ${LIVE}`),
    env.DB.prepare(`SELECT day, SUM(goods) AS goods FROM orders o WHERE ${LIVE} GROUP BY day ORDER BY day DESC LIMIT 1000`),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM (SELECT client_id FROM orders o WHERE ${LIVE} AND client_id IS NOT NULL GROUP BY client_id HAVING COUNT(*) >= 2)`),
  ]);
  return json({ today: kgDay(), orders: a.results[0].n, revenue: money(a.results[0].rev), repeat: rep.results[0].n, days: d.results.map((r) => [r.day, money(r.goods)]) });
}

export async function api(req, env, path) {
  const m = req.method, url = new URL(req.url), parts = path.split('/');
  const body = async () => { try { return await req.json() || {}; } catch { throw new HttpError(400, 'Неверный запрос'); } };
  if (path === 'login' && m === 'POST') return login(req, env, await body());
  if (parts[0] === 'photo' && m === 'GET') return photo(env, int(parts[1], 1, 1e12), url);
  if (!await authed(req, env)) return fail(401, 'Войдите заново');
  const b = m === 'POST' ? await body() : {};
  const id = int(parts[1], 1, 1e12);
  if (parts.length > 1 && !id) return fail(404, 'Не найдено');
  switch (`${m} ${parts[0]}${parts.length > 1 ? '/:id' : ''}`) {
    case 'GET boot': return boot(env);
    case 'POST settings': return saveSettings(env, b);
    case 'POST password': return changePass(env, b);
    case 'GET home': return home(env);
    case 'GET report': return report(env, url);
    case 'GET products': return products(env);
    case 'POST products': return createProduct(env, b);
    case 'POST products/:id': return updateProduct(env, id, b);
    case 'DELETE products/:id': return deleteProduct(env, id);
    case 'GET moves/:id': return moves(env, id);
    case 'POST stock': return stockOp(env, b);
    case 'GET orders': return orders(env, url);
    case 'GET orders/:id': return order(env, id);
    case 'POST orders': return createOrder(env, b);
    case 'POST orders/:id': return updateOrder(env, id, b);
    case 'DELETE orders/:id': return deleteOrder(env, id);
    case 'GET clients': return clients(env);
    case 'POST clients/:id': return updateClient(env, id, b);
    case 'DELETE clients/:id': return deleteClient(env, id);
    case 'GET waits': return waits(env, url);
    case 'POST waits': return addWait(env, b);
    case 'POST waits/:id': return updateWait(env, id, b);
    case 'DELETE waits/:id': await env.DB.prepare('DELETE FROM waits WHERE id = ?').bind(id).run(); return json({ ok: true });
    case 'GET restock': return restock(env, url);
    case 'GET reach': return reach(env);
    case 'GET offer/:id': return offer(env, id);
    case 'GET times': return times(env);
    case 'GET stats': return stats(env);
    case 'GET badge': return json({ fresh: (await env.DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'new'").first()).n });
    case 'GET expenses': return expenses(env, url);
    case 'POST expenses': return addExpense(env, b);
    case 'DELETE expenses/:id': await env.DB.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run(); return json({ ok: true });
  }
  return fail(404, 'Не найдено');
}

