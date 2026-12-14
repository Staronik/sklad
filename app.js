'use strict';
// Склад — учёт товаров Instagram-магазина: товары (размер × цвет), остатки, приход, продажи, клиенты, расходы, отчёты.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => isoDay(new Date());
  const addDays = (day, k) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + k); return isoDay(d); };
  const dayRu = (d) => (d ? `${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}${d.slice(0, 4) !== today().slice(0, 4) ? ' ' + d.slice(0, 4) : ''}` : '');
  const ymName = (ym) => `${MONTHS[+ym.slice(5) - 1]} ${ym.slice(0, 4)}`;
  const num = (n) => (Math.round((+n || 0) * 100) / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  const cur = () => S.set?.currency || '';
  const money = (n) => `${num(n)}${cur() ? ' ' + cur() : ''}`;
  const inNum = (n) => (n === null || n === undefined || n === '' ? '' : String(n).replace('.', ','));
  const parseNum = (v) => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); if (!s) return null; const n = +s; return Number.isFinite(n) ? n : NaN; };
  const vlabel = (v) => [v.size, v.color].filter(Boolean).join(' / ');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const plural = (n, a, b, c) => { const m = Math.abs(n) % 100, k = m % 10; return k === 1 && m !== 11 ? a : k >= 2 && k <= 4 && (m < 10 || m >= 20) ? b : c; };
  const waNum = (p) => {
    let d = String(p || '').replace(/\D/g, '');
    if (d.length === 10 && d[0] === '0') d = '996' + d.slice(1);
    else if (d.length === 9) d = '996' + d;
    return d;
  };
  const phoneRu = (p) => { const d = String(p || ''); return d.length === 12 && d.startsWith('996') ? `+996 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : d ? '+' + d : ''; };
  const STATUS = { new: 'Новый', sent: 'Отправлен', done: 'Получен', cancel: 'Отменён', return: 'Возврат' };
  const DEAD = ['cancel', 'return'];
  const MOVE = { in: 'Приход', sale: 'Продажа', cancel: 'Отмена заказа', return: 'Возврат', writeoff: 'Списание', adjust: 'Пересчёт' };
  const linesOf = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const sizesPreset = () => String(S.set?.sizes || '').split(/[\s,;]+/).filter(Boolean);

  const ICON = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2 .8 3.5 2.8 3.5 5.7"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    wallet: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    left: '<path d="M15 18l-6-6 6-6"/>',
    right: '<path d="M9 18l6-6-6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    in: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>',
    out: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 17v3h16v-3"/>',
    count: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h9"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>',
    check: '<path d="M5 12.5 10 17l9-10"/>',
    chat: '<path d="M4 20l1.5-4A8 8 0 1 1 9 19.4z"/>',
    insta: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
    cards: '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17v.5"/>',
    truck: '<path d="M2 6h12v10H2zM14 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.3"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    face: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.2 4.3 1.2 6 0"/>',
    erase: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="m12 9 6 6M18 9l-6 6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    gift: '<rect x="4" y="9" width="16" height="12" rx="1"/><path d="M3 9h18M12 9v12M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z"/>',
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

  const S = { token: null, set: null, products: null, pmap: new Map(), vmap: new Map(), clients: null, orders: null, seq: 0, acts: {},
    f: { pq: '', pcat: '', pst: 'all', pmode: 'table', oq: '', ost: 'all', cq: '', rper: 'month', rfrom: '', rto: '', em: today().slice(0, 7), rw: 3 }, draft: null, sel: new Set(), selMode: false };
  try {
    S.token = localStorage.getItem('sk_token');
    S.f.pmode = localStorage.getItem('sk_pmode') || (innerWidth < 700 ? 'cards' : 'table');
    S.draft = JSON.parse(localStorage.getItem('sk_draft') || 'null');
  } catch { /* приватный режим */ }
  // data-mode="local": всё хранится в телефоне (local.js), без сервера и без пароля
  const LOCAL = document.documentElement.dataset.mode === 'local';
  if (LOCAL) S.token = 'local';
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
  const localApi = () => (window.__sk || window.__skError ? Promise.resolve(window.__sk) : new Promise((r) => addEventListener('sk-ready', () => r(window.__sk), { once: true })));
  const newDraft = () => ({ items: [], client: {}, ship: '', ship_fee: '', discount: '', pay: '', paid: false, day: '', note: '', source: '' });
  if (!S.draft || !Array.isArray(S.draft.items)) S.draft = newDraft();
  const saveDraft = () => { try { localStorage.setItem('sk_draft', JSON.stringify(S.draft)); } catch { /* */ } };

  // ---------- сервер ----------
  async function api(path, body, method) {
    let r;
    if (LOCAL) {
      const sk = await localApi();
      if (!sk) throw new Error('Не удалось открыть память телефона. ' + (window.__skError?.message || ''));
      r = await sk.call(path, body, method);
    } else {
      try {
        r = await fetch('api/' + path, {
          method: method || (body ? 'POST' : 'GET'),
          headers: { 'content-type': 'application/json', ...(S.token ? { authorization: 'Bearer ' + S.token } : {}) },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch { throw new Error('Нет связи с интернетом'); }
    }
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== 'login') { logout(); throw new Error(d.error || 'Войдите заново'); }
    if (!r.ok) { const e = new Error(d.error || 'Ошибка ' + r.status); e.status = r.status; e.data = d; throw e; }
    if (body || method) scheduleBadge();
    return d;
  }
  async function loadProducts() {
    const d = await api('products');
    S.products = d.products;
    S.pmap = new Map(d.products.map((p) => [p.id, p]));
    S.vmap = new Map();
    for (const p of d.products) for (const v of p.variants) S.vmap.set(v.id, { p, v });
  }
  async function ensure() {
    if (!S.set) { S.set = (await api('boot')).settings; const h = $('#lock h2'); if (h && S.set.name) h.textContent = S.set.name; }
    if (!S.products) await loadProducts();
  }
  function logout() {
    if (LOCAL) return;
    S.token = null; S.set = null; S.products = null; S.clients = null; S.orders = null;
    try { localStorage.removeItem('sk_token'); } catch { /* */ }
    render();
  }

  // ---------- мелочи интерфейса ----------
  let toastT;
  function toast(msg, bad = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.className = ''; }, bad ? 4500 : 2600);
  }
  async function run(btn, fn) {
    if (btn) { if (btn.disabled) return; btn.disabled = true; btn.classList.add('busy'); }
    try { return await fn(); } catch (e) { toast(e.message, true); } finally { if (btn) { btn.disabled = false; btn.classList.remove('busy'); } }
  }
  function sheet(title, html, { wide = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Закрыть">${ic('x')}</button></div>
      <div class="sheet-body">${html}</div></div>`;
    document.body.append(wrap);
    document.body.classList.add('locked');
    const el = $('.sheet', wrap);
    el.close = () => { wrap.remove(); if (!$('.sheet-wrap')) document.body.classList.remove('locked'); el.onclose?.(); };
    wrap.addEventListener('mousedown', (e) => { wrap.downOnBg = e.target === wrap; });
    wrap.addEventListener('click', (e) => { if ((e.target === wrap && wrap.downOnBg) || e.target.closest('[data-close]')) el.close(); });
    requestAnimationFrame(() => wrap.classList.add('open'));
    return el;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const w = $$('.sheet-wrap').pop(); if (w) $('.sheet', w).close(); } });
  function ask(text, ok = 'Да', danger = false) {
    return new Promise((res) => {
      const el = sheet('Подтвердите', `<p class="ask">${esc(text)}</p><div class="row-btns"><button class="btn ghost" data-close>Отмена</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div>`);
      let v = false;
      el.onclose = () => res(v);
      $('[data-yes]', el).onclick = () => { v = true; el.close(); };
    });
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea');
      t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toast('Скопировано');
  }
  async function compress(file, max = 1080) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Не удалось открыть фото')); i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.82);
    } finally { URL.revokeObjectURL(url); }
  }
  function csv(name, rows) {
    const cell = (c) => { const v = typeof c === 'number' ? String(c).replace('.', ',') : String(c ?? ''); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const s = '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
    offerFile(new File([s], name, { type: 'text/csv' }), 'Файл для Excel готов');
  }
  async function shareFile(file) {
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: file.name }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return true;
  }
  // окно с кнопкой: «Поделиться» на телефоне разрешено только прямо по нажатию
  function offerFile(file, title, hint = '') {
    const kb = Math.max(1, Math.round(file.size / 1024));
    const el = sheet(title, `<p class="muted">${esc(file.name)} · ${kb > 1024 ? (kb / 1024).toFixed(1) + ' МБ' : kb + ' КБ'}</p>${hint ? `<p class="muted small">${hint}</p>` : ''}
      <button class="btn primary wide" data-s="go">${ic('out')} ${navigator.canShare ? 'Отправить / сохранить' : 'Скачать файл'}</button>`);
    return new Promise((res) => {
      let done = false;
      el.onclose = () => res(done);
      $('[data-s=go]', el).onclick = async () => { done = await shareFile(file); if (done) el.close(); };
    });
  }
  const initials = (name) => esc(String(name || '?').trim().slice(0, 2).toUpperCase());
  const thumb = (p, cls = 'th') => (p?.photo_url ? `<img class="${cls}" src="${esc(p.photo_url)}" alt="" loading="lazy">` : `<div class="${cls} noimg">${initials(p?.name)}</div>`);
  const stockCls = (q) => (q <= 0 ? 'out' : q <= +(S.set?.low || 0) ? 'low' : 'ok');
  const inStockSizes = (p) => p.variants.filter((v) => v.qty > 0);
  const uniq = (arr) => [...new Set(arr)];

  // ---------- оболочка и навигация ----------
  const NAV = [
    ['', 'home', 'Сводка', ''], ['products', 'box', 'Товары', ''], ['sell', 'plus', 'Продать', 'sell'], ['orders', 'bag', 'Заказы', ''],
    ['clients', 'users', 'Клиенты', 'm-hide'], ['waits', 'clock', 'Ждут товар', 'm-hide'], ['restock', 'cart', 'Закупка', 'm-hide'], ['reach', 'heart', 'Вернуть клиентов', 'm-hide'], ['report', 'chart', 'Отчёты', 'm-hide'], ['expenses', 'wallet', 'Расходы', 'm-hide'], ['calc', 'calc', 'Калькулятор', 'm-hide'], ['ach', 'trophy', 'Достижения', 'm-hide'], ['settings', 'gear', 'Настройки', 'm-hide'], ['more', 'more', 'Ещё', 'd-hide'],
  ];
  const SECTION = { p: 'products', o: 'orders', c: 'clients' };
  function shell(name) {
    if (!$('.shell')) {
      $('#app').innerHTML = `<div class="shell">
        <nav class="nav"><div class="brand"><span class="logo">${ic('box')}</span><span class="brand-name"></span></div>
          ${NAV.map(([h, i, t, c]) => `<a href="#/${h}" class="nav-a ${c}" data-nav="${h}">${ic(i)}<span>${t}</span></a>`).join('')}</nav>
        <main class="main"><header class="top"><a class="back icon-btn" hidden aria-label="Назад">${ic('left')}</a>
          <div class="top-t"><h1></h1></div><div class="top-act"></div></header><div id="view"></div></main></div>`;
    }
    $('.brand-name').textContent = S.set?.name || 'Склад';
    const sec = SECTION[name] || name;
    const inMore = ['clients', 'waits', 'restock', 'reach', 'calc', 'ach', 'report', 'expenses', 'settings'].includes(sec);
    for (const a of $$('[data-nav]')) a.classList.toggle('on', a.dataset.nav === sec || (a.dataset.nav === 'more' && inMore));
  }
  function top(title, actions = '', back = '') {
    $('.top h1').textContent = title;
    $('.top-act').innerHTML = actions;
    const b = $('.top .back');
    b.hidden = !back;
    if (back) b.href = back;
    document.title = `${title} · ${S.set?.name || 'Склад'}`;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a || a.closest('.sheet-wrap')) return;
    const fn = S.acts[a.dataset.act];
    if (fn) { e.preventDefault(); fn(a, e); }
  });
  const COMMON = {
    new: () => productForm(null),
    in: () => pickProduct('Приход: выберите товар', (p) => stockForm(p, 'in')),
    exp: () => expenseForm(),
    retry: () => render(),
  };
  const refresh = async () => { await loadProducts(); render(); };

  async function render() {
    const seq = ++S.seq, alive = () => seq === S.seq;
    if (!S.token) return loginView();
    const h = location.hash.replace(/^#\/?/, '');
    const [name, rid] = h.split('/');
    shell(name);
    S.acts = { ...COMMON };
    const view = $('#view');
    view.onclick = view.oninput = view.onchange = view.onkeydown = null;
    if (!S.products) view.innerHTML = '<div class="loading">Загрузка…</div>';
    try {
      await ensure();
      if (!alive()) return;
      shell(name);
      const fn = VIEWS[name] || homeView;
      await fn(view, +rid || null, alive);
      if (alive() && !S.set.name && !$('.sheet-wrap')) setupForm();
    } catch (e) {
      if (!alive() || !S.token) return;
      view.innerHTML = `<div class="empty">${ic('alert')}<p>${esc(e.message)}</p><button class="btn" data-act="retry">Повторить</button></div>`;
    }
    if (alive()) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', () => { $$('.sheet-wrap').forEach((w) => $('.sheet', w).close()); render(); });

  // ---------- вход ----------
  function loginView() {
    $('#app').innerHTML = `<div class="login"><form class="login-card" autocomplete="on">
      <div class="logo big">${ic('box')}</div><h1>Склад</h1><p class="muted">Учёт товаров вашего магазина</p>
      <input type="text" name="username" autocomplete="username" value="owner" hidden>
      <label class="fld"><span>Пароль</span><input type="password" name="password" autocomplete="current-password" required autofocus></label>
      <button class="btn primary wide">Войти</button></form></div>`;
    const f = $('.login-card');
    f.onsubmit = (e) => {
      e.preventDefault();
      run($('button', f), async () => {
        const d = await api('login', { password: f.password.value });
        S.token = d.token;
        try { localStorage.setItem('sk_token', d.token); } catch { /* */ }
        $('#app').innerHTML = '';
        render();
      });
    };
  }
  function setupForm() {
    const el = sheet('Добро пожаловать!', `<p class="muted">Пара слов о магазине — они будут в тексте для Instagram и сообщениях клиентам. Всё можно поменять в настройках.</p>
      ${LOCAL ? `<p class="muted small">Все данные хранятся только в этом телефоне — без интернета и без серверов.${!STANDALONE ? ' <b>Сначала установите Склад на экран «Домой»</b> (подсказка на главной) и работайте всегда из значка.' : ''}</p>` : ''}
      <form class="form" data-s="setup">
        <label class="fld"><span>Название магазина</span><input name="name" required maxlength="80" placeholder="Например, Мой стиль"></label>
        <label class="fld"><span>Instagram</span><input name="insta" placeholder="@имя_магазина"></label>
        <label class="fld"><span>WhatsApp для заказов</span><input name="wa" inputmode="tel" placeholder="0700 123 456"></label>
        <button class="btn primary wide">Начать работу</button></form>`);
    const f = $('form', el);
    f.onsubmit = (e) => {
      e.preventDefault();
      run($('button', f), async () => {
        S.set = (await api('settings', { name: f.name.value, insta: f.insta.value, wa: f.wa.value })).settings;
        el.close(); render();
      });
    };
  }

  // ---------- график: столбики выручки по дням (или по месяцам для длинного периода) ----------
  function chartPts(series, from, to) {
    const M = new Map(series.map((s) => [s.day, s]));
    const days = [];
    for (let d = from; d <= to && days.length < 800; d = addDays(d, 1)) days.push(d);
    if (days.length > 62) {
      const G = new Map();
      for (const d of days) {
        const k = d.slice(0, 7), s = M.get(d);
        if (!G.has(k)) G.set(k, { key: k, goods: 0, profit: 0, n: 0, label: `${MON[+k.slice(5) - 1]} ${k.slice(2, 4)}` });
        if (s) { const g = G.get(k); g.goods += s.goods; g.profit += s.profit; g.n += s.n; }
      }
      return [...G.values()].map((g) => ({ ...g, tip: ymName(g.key) }));
    }
    return days.map((d) => { const s = M.get(d) || {}; return { key: d, goods: s.goods || 0, profit: s.profit || 0, n: s.n || 0, label: dayRu(d), tip: dayRu(d) }; });
  }
  function barsChart(series, from, to) {
    const pts = chartPts(series, from, to);
    const W = 600, H = 150, max = Math.max(1, ...pts.map((p) => p.goods)), n = pts.length, step = W / n, bw = Math.max(2, Math.min(28, step - 2));
    const rtop = (x, y, w, h) => { const r = Math.min(4, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
    const bars = pts.map((p, i) => {
      const h = p.goods > 0 ? Math.max(3, (p.goods / max) * (H - 8)) : 0, x = i * step + (step - bw) / 2;
      const tip = `${p.tip}: ${money(p.goods)} · прибыль ${money(p.profit)} · ${p.n} ${plural(p.n, 'заказ', 'заказа', 'заказов')}`;
      return `<g data-tip="${esc(tip)}"><rect x="${i * step}" y="0" width="${step}" height="${H}" fill="transparent"/>${h ? `<path class="bar" d="${rtop(x, H - h, bw, h)}"/>` : ''}</g>`;
    }).join('');
    const total = pts.reduce((a, p) => a + p.goods, 0);
    const ax = n > 1 ? [pts[0], pts[Math.floor((n - 1) / 2)], pts[n - 1]] : pts;
    return `<div class="chart" role="img" aria-label="Выручка за период: ${esc(money(total))}">
      <div class="chart-max">${esc(money(max))}</div>
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" y1="${H - 0.5}" x2="${W}" y2="${H - 0.5}" class="base"/>
        <line x1="0" y1="8" x2="${W}" y2="8" class="grid"/>${bars}</svg>
      <div class="chart-x">${ax.map((p) => `<span>${esc(p.label)}</span>`).join('')}</div><div class="chart-tip" hidden></div></div>`;
  }
  function wireCharts(root) {
    for (const c of $$('.chart', root)) {
      const tip = $('.chart-tip', c), svg = $('svg', c);
      const show = (e) => {
        const g = e.target.closest('[data-tip]');
        $$('.bar.hot', svg).forEach((b) => b.classList.remove('hot'));
        if (!g) { tip.hidden = true; return; }
        $('.bar', g)?.classList.add('hot');
        tip.textContent = g.dataset.tip; tip.hidden = false;
        const r = c.getBoundingClientRect(), x = e.clientX - r.left;
        tip.style.left = Math.max(4, Math.min(r.width - tip.offsetWidth - 4, x - tip.offsetWidth / 2)) + 'px';
      };
      svg.addEventListener('pointermove', show);
      svg.addEventListener('pointerdown', show);
      svg.addEventListener('pointerleave', () => { tip.hidden = true; $$('.bar.hot', svg).forEach((b) => b.classList.remove('hot')); });
    }
  }

  // ---------- копия данных и установка (режим «всё в телефоне») ----------
  const BK_DAYS = 7;
  const lastBackup = () => +lsGet('sk_bk') || 0;
  const backupDue = () => Date.now() - lastBackup() > BK_DAYS * 864e5;
  const installSteps = () => (IOS
    ? `<ol class="steps-i"><li>Откройте эту страницу в <b>Safari</b>.</li><li>Нажмите «Поделиться» ${ic('out')} внизу экрана.</li><li>Выберите <b>«На экран „Домой“»</b> → «Добавить».</li><li>Открывайте Склад <b>только со значка</b> — данные в Safari и в значке хранятся отдельно.</li></ol>`
    : `<ol class="steps-i"><li>Откройте эту страницу в <b>Chrome</b>.</li><li>Меню ⋮ → <b>«Установить приложение»</b> или «Добавить на главный экран».</li><li>Открывайте Склад <b>только со значка</b>.</li></ol>`);
  async function makeBackup(btn) {
    await run(btn, async () => {
      const sk = await localApi();
      const file = await sk.backup();
      const ok = await offerFile(file, 'Копия готова', 'Отправьте файл себе в Telegram или сохраните в «Файлы». По нему всё можно восстановить на любом телефоне.');
      if (ok) { lsSet('sk_bk', String(Date.now())); toast('Копия сохранена'); render(); }
    });
  }
  async function restoreBackup(file) {
    if (!file) return;
    if (!await ask('Загрузить копию? Всё, что сейчас в приложении, заменится данными из файла.', 'Загрузить', true)) return;
    await run(null, async () => {
      const sk = await localApi();
      const r = await sk.restore(file);
      toast('Копия загружена' + (r.at ? ' от ' + new Date(r.at).toLocaleDateString('ru-RU') : ''));
      setTimeout(() => location.reload(), 800);
    });
  }

  // ---------- сводка ----------
  function lowItems() {
    const low = +S.set.low, out = [];
    for (const p of S.products) {
      if (p.archived) continue;
      for (const v of p.variants) if (v.qty > 0 && v.qty <= low) out.push({ p, v });
    }
    return out.sort((a, b) => a.v.qty - b.v.qty);
  }
  async function homeView(view, _, alive) {
    top(S.set.name || 'Склад');
    const d = await api('home');
    if (!alive()) return;
    const h = new Date().getHours();
    const hi = h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер';
    const low = lowItems(), outN = S.products.filter((p) => !p.archived && p.qty <= 0).length;
    const net = d.month.profit - d.month.exp;
    const days14 = [];
    for (let i = 13; i >= 0; i--) days14.push(addDays(d.today, -i));
    const SM = new Map(d.series.map((x) => [x.day, x.goods])), mx = Math.max(1, ...days14.map((x) => SM.get(x) || 0));
    const spark = days14.map((x, i) => { const v = SM.get(x) || 0; return `<i style="height:${v ? Math.max(8, Math.round((v / mx) * 100)) : 4}%"${i === 13 ? ' class="now"' : ''} title="${esc(dayRu(x) + ': ' + money(v))}"></i>`; }).join('');
    view.innerHTML = `
      <section class="hero">
        <div class="hero-h"><span>${hi}!</span><span>${new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
        <div class="hero-l">Продано сегодня</div>
        <div class="hero-v">${money(d.day.goods)}</div>
        <div class="hero-s">${d.day.n} ${plural(d.day.n, 'заказ', 'заказа', 'заказов')} · прибыль ${money(d.day.profit)}</div>
        <div class="spark" aria-hidden="true">${spark}</div>
        <div class="hero-m">
          <a href="#/report"><small>Выручка за месяц</small><b>${money(d.month.goods)}</b></a>
          <a href="#/report"><small>Чистая прибыль</small><b>${money(net)}</b></a>
        </div>
      </section>
      <div class="quick">
        <a class="q" href="#/sell"><span class="qi qi-1">${ic('bag')}</span><span>Продажа</span></a>
        <button class="q" data-act="in"><span class="qi qi-2">${ic('in')}</span><span>Приход</span></button>
        <button class="q" data-act="new"><span class="qi qi-3">${ic('box')}</span><span>Товар</span></button>
        <button class="q" data-act="exp"><span class="qi qi-4">${ic('wallet')}</span><span>Расход</span></button>
      </div>
      ${S.products.length ? goalCard(d) : ''}
      ${LOCAL && !STANDALONE && !lsGet('sk_noinst') ? `<div class="hint-card install">${ic('in')}<div><b>Установите Склад на телефон</b>${installSteps()}<button class="link" data-act="noinst">Понятно, скрыть</button></div></div>` : ''}
      ${LOCAL && S.products.length && backupDue() ? `<a class="alert warn" href="#/settings">${ic('download')}<span><b>Сохраните копию данных</b> — ${lastBackup() ? 'последняя была ' + dayRu(isoDay(new Date(lastBackup()))) : 'вы ещё ни разу не сохраняли'}. Всё хранится только в этом телефоне.</span>${ic('right')}</a>` : ''}
      ${!S.products.length ? `<div class="hint-card">${ic('box')}<div><b>Начните с товаров</b><p>Добавьте товар: фото, размеры, цвета, количество, себестоимость и цену продажи. Потом оформляйте продажи — остатки и прибыль посчитаются сами.</p><button class="btn primary" data-act="new">${ic('plus')} Добавить первый товар</button></div></div>` : ''}
      ${d.fresh ? `<a class="alert" href="#/orders" data-ost="new">${ic('truck')}<span><b>${d.fresh} ${plural(d.fresh, 'заказ ждёт', 'заказа ждут', 'заказов ждут')}</b> отправки</span>${ic('right')}</a>` : ''}
      ${d.bdays?.length ? `<a class="alert bd" href="#/reach">${ic('gift')}<span><b>Сегодня день рождения у ${esc(d.bdays.slice(0, 3).map((c) => c.name || '@' + c.insta).join(', '))}${d.bdays.length > 3 ? ` и ещё ${d.bdays.length - 3}` : ''}</b> — поздравьте, сообщение готово</span>${ic('right')}</a>` : ''}
      ${d.waits_ready ? `<a class="alert ok" href="#/waits">${ic('clock')}<span><b>${d.waits_ready} ${plural(d.waits_ready, 'клиент ждёт', 'клиента ждут', 'клиентов ждут')}</b> — товар уже есть, напишите им</span>${ic('right')}</a>` : ''}
      ${d.unpaid.n ? `<a class="alert warn" href="#/orders" data-ost="unpaid">${ic('wallet')}<span><b>${d.unpaid.n} ${plural(d.unpaid.n, 'заказ', 'заказа', 'заказов')} не оплачено</b> на ${money(d.unpaid.sum)}</span>${ic('right')}</a>` : ''}
      <section class="card"><div class="card-h"><h3>Склад</h3><a href="#/products" class="link">Все товары ${ic('right')}</a></div>
        <div class="mini3"><div><b>${num(d.stock.units)}</b><small>штук</small></div><div><b>${num(d.stock.cost)}</b><small>${esc(cur())} · себестоимость</small></div><div><b>${num(d.stock.price)}</b><small>${esc(cur())} · по цене</small></div></div></section>
      <section class="card"><div class="card-h"><h3>Заканчиваются</h3><a href="#/restock" class="link">${ic('cart')} Что закупить</a></div>
        <p class="muted small sub">осталось ${+S.set.low} шт и меньше${outN ? ` · нет в наличии: ${outN}` : ''}</p>
        ${low.length ? `<div class="low-list">${low.slice(0, 6).map(({ p, v }) => `<a class="low" href="#/p/${p.id}">${thumb(p)}<span class="low-n">${esc(p.name)}<small>${esc(vlabel(v) || 'без размера')}</small></span><b class="stock ${stockCls(v.qty)}">${v.qty} шт</b></a>`).join('')}</div>${low.length > 6 ? `<a class="link more-low" href="#/products" data-lowall>Все ${low.length} ${ic('right')}</a>` : ''}` : '<p class="muted pad">Всё в порядке — ничего не заканчивается.</p>'}
      </section>`;
    wireCharts(view);
    view.onclick = (e) => {
      const a = e.target.closest('[data-ost]');
      if (a) S.f.ost = a.dataset.ost;
      if (e.target.closest('[data-lowall]')) { S.f.pst = 'low'; S.f.pmode = 'cards'; }
    };
    S.acts.noinst = () => { lsSet('sk_noinst', '1'); render(); };
    S.acts.goal = () => goalForm();
  }

  // ---------- товары ----------
  function filteredProducts() {
    const q = S.f.pq.trim().toLowerCase(), low = +S.set.low, st = S.f.pst;
    return S.products.filter((p) => {
      if (st === 'arch' ? !p.archived : p.archived) return false;
      if (S.f.pcat && p.category !== S.f.pcat) return false;
      if (st === 'in' && p.qty <= 0) return false;
      if (st === 'low' && !p.variants.some((v) => v.qty > 0 && v.qty <= low)) return false;
      if (st === 'out' && p.qty > 0) return false;
      if (q && !`${p.name} ${p.sku} ${p.category} ${p.variants.map(vlabel).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function productsView(view) {
    top('Товары', `<button class="btn ${S.selMode ? 'primary' : 'ghost'} sm lbl" data-act="selm" title="Подборка для клиента">${ic('image')}<span>Подборка</span></button><button class="btn primary sm" data-act="new">${ic('plus')}<span>Товар</span></button>`);
    const cats = uniq(S.products.map((p) => p.category).filter(Boolean)).sort((a, b) => a.localeCompare(b, 'ru'));
    if (S.f.pcat && !cats.includes(S.f.pcat)) S.f.pcat = '';
    const chip = (k, t) => `<button class="chip${S.f.pst === k ? ' on' : ''}" data-pst="${k}">${t}</button>`;
    view.innerHTML = `
      <div class="toolbar">
        <label class="search">${ic('search')}<input type="search" placeholder="Поиск: название, артикул, размер" value="${esc(S.f.pq)}" data-f="pq"></label>
        ${cats.length ? `<select data-f="pcat" class="sel"><option value="">Все категории</option>${cats.map((c) => `<option${c === S.f.pcat ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
        <div class="seg" role="group" aria-label="Вид"${S.selMode ? ' hidden' : ''}><button data-mode="table" class="${S.f.pmode === 'table' ? 'on' : ''}" title="Таблица">${ic('table')}<span>Таблица</span></button><button data-mode="cards" class="${S.f.pmode === 'cards' ? 'on' : ''}" title="Карточки">${ic('cards')}<span>Карточки</span></button></div>
      </div>
      <div class="chips">${chip('all', 'Все')}${chip('in', 'В наличии')}${chip('low', 'Заканчиваются')}${chip('out', 'Нет в наличии')}${chip('arch', 'Архив')}</div>
      ${S.selMode ? `<div class="sel-hint">${ic('image')}<span><b>Подборка для клиента.</b> Нажимайте на товары, которые хотите показать, — получится одна картинка с номерами и текст с ценами.</span></div>` : ''}
      <div id="plist"></div>
      ${S.selMode ? `<div class="sell-bar selbar"><span><b data-selc>${S.sel.size}</b> выбрано</span><div class="selbar-b"><button class="btn ghost sm" data-act="selm">Готово</button><button class="btn primary sm" data-act="selgo">${ic('out')} Отправить</button></div></div>` : ''}`;
    const draw = () => {
      const list = filteredProducts(), box = $('#plist', view);
      if (!S.products.length) { box.innerHTML = `<div class="empty">${ic('box')}<p>Товаров пока нет</p><button class="btn primary" data-act="new">${ic('plus')} Добавить товар</button></div>`; return; }
      if (!list.length) { box.innerHTML = '<div class="empty"><p>Ничего не найдено</p></div>'; return; }
      box.innerHTML = S.f.pmode === 'table' && !S.selMode ? stockTable(list) : `<div class="pgrid">${list.map(productCard).join('')}</div>`;
    };
    draw();
    view.oninput = (e) => {
      const f = e.target.dataset.f;
      if (f === 'pq') { S.f.pq = e.target.value; draw(); }
    };
    view.onchange = (e) => {
      const t = e.target;
      if (t.dataset.f === 'pcat') { S.f.pcat = t.value; draw(); return; }
      if (t.matches('.cell')) saveCell(t, draw);
    };
    view.onkeydown = (e) => { if (e.key === 'Enter' && e.target.matches('.cell')) e.target.blur(); };
    view.onclick = (e) => {
      const card = S.selMode && e.target.closest('.pcard');
      if (card) {
        e.preventDefault();
        const id = +card.dataset.id;
        if (S.sel.has(id)) S.sel.delete(id); else S.sel.add(id);
        card.classList.toggle('picked', S.sel.has(id));
        $('[data-selc]', view).textContent = S.sel.size;
        return;
      }
      const c = e.target.closest('[data-pst]');
      if (c) { S.f.pst = c.dataset.pst; $$('[data-pst]', view).forEach((x) => x.classList.toggle('on', x === c)); draw(); return; }
      const m = e.target.closest('[data-mode]');
      if (m) {
        S.f.pmode = m.dataset.mode;
        try { localStorage.setItem('sk_pmode', S.f.pmode); } catch { /* */ }
        $$('[data-mode]', view).forEach((x) => x.classList.toggle('on', x === m)); draw();
      }
    };
    S.acts.csv = () => exportProducts();
    S.acts.selm = () => { S.selMode = !S.selMode; if (!S.selMode) S.sel.clear(); render(); };
    S.acts.selgo = (b) => run(b, () => selectionSheet([...S.sel].map((id) => S.pmap.get(id)).filter(Boolean)));
  }
  function productCard(p) {
    const ins = inStockSizes(p), d = disc(p);
    return `<a class="pcard${p.archived ? ' arch' : ''}${S.selMode ? ' selectable' : ''}${S.selMode && S.sel.has(p.id) ? ' picked' : ''}" href="#/p/${p.id}" data-id="${p.id}"><div class="pc-ph">${thumb(p, 'pc-img')}<span class="pc-badge ${stockCls(p.qty)}">${p.qty > 0 ? p.qty + ' шт' : 'нет'}</span>${d ? `<span class="pc-sale">−${d}%</span>` : ''}${S.selMode ? `<span class="pc-check">${ic('check')}</span>` : ''}</div>
      <div class="pc-b"><div class="pc-name">${esc(p.name)}</div>
        <div class="pc-meta">${esc([p.category, p.sku && 'арт. ' + p.sku].filter(Boolean).join(' · '))}</div>
        <div class="pc-row"><span><b>${money(p.price)}</b>${d ? ` <s>${num(p.old_price)}</s>` : ''}</span></div>
        ${ins.length && vlabel(ins[0]) ? `<div class="pc-sz">${uniq(ins.map((v) => v.size || v.color)).slice(0, 8).map((s) => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
      </div></a>`;
  }
  // таблица остатков: фото | товар | размер | цвет | количество | себестоимость | цена продажи | прибыль с 1 шт | суммы
  function stockTable(list) {
    let tq = 0, tc = 0, tp = 0;
    const rows = list.map((p) => {
      const vs = p.variants.length ? p.variants : [{ id: 0, size: '', color: '', qty: 0 }];
      const rs = vs.length, prof = p.price - p.cost;
      return vs.map((v, i) => {
        tq += v.qty; tc += v.qty * p.cost; tp += v.qty * p.price;
        const first = i === 0;
        return `<tr class="${first ? 'first' : ''}${p.archived ? ' arch' : ''}">
          ${first ? `<td rowspan="${rs}" class="t-ph"><a href="#/p/${p.id}">${thumb(p)}</a></td>
            <td rowspan="${rs}" class="t-name"><a href="#/p/${p.id}">${esc(p.name)}</a><small>${esc([p.category, p.sku && 'арт. ' + p.sku].filter(Boolean).join(' · '))}</small></td>` : ''}
          <td>${esc(v.size) || '<span class="muted">—</span>'}</td>
          <td>${esc(v.color) || '<span class="muted">—</span>'}</td>
          <td class="num"><input class="cell q ${stockCls(v.qty)}" data-v="${v.id}" data-p="${p.id}" value="${v.qty}" inputmode="numeric" aria-label="Количество ${esc(p.name)} ${esc(vlabel(v))}"></td>
          ${first ? `<td rowspan="${rs}" class="num"><input class="cell" data-p="${p.id}" data-k="cost" value="${inNum(p.cost)}" inputmode="decimal" aria-label="Себестоимость ${esc(p.name)}"></td>
            <td rowspan="${rs}" class="num"><input class="cell" data-p="${p.id}" data-k="price" value="${inNum(p.price)}" inputmode="decimal" aria-label="Цена продажи ${esc(p.name)}"></td>
            <td rowspan="${rs}" class="num ${prof < 0 ? 'neg' : ''}">${num(prof)}<small>${pct(prof, p.price)}%</small></td>` : ''}
          <td class="num muted">${num(v.qty * p.cost)}</td>
          <td class="num">${num(v.qty * p.price)}</td></tr>`;
      }).join('');
    }).join('');
    return `<div class="tbl-wrap"><table class="stock-tbl">
      <thead><tr><th>Фото</th><th>Товар</th><th>Размер</th><th>Цвет</th><th class="num">Кол-во</th><th class="num">Себестоимость</th><th class="num">Цена продажи</th><th class="num">Прибыль с 1 шт</th><th class="num">Сумма по себест.</th><th class="num">Сумма по цене</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="4">Итого</td><td class="num">${num(tq)}</td><td colspan="3"></td><td class="num">${num(tc)}</td><td class="num">${num(tp)}</td></tr></tfoot>
    </table></div>
    <div class="tbl-foot"><span class="muted">Количество, себестоимость и цену можно менять прямо в таблице. Изменение количества записывается в историю как пересчёт.</span>
      <button class="btn ghost sm" data-act="csv">${ic('download')} Скачать для Excel</button></div>`;
  }
  async function saveCell(t, redraw) {
    const p = S.pmap.get(+t.dataset.p);
    if (!p) return;
    const val = parseNum(t.value);
    if (t.dataset.v) {
      const v = p.variants.find((x) => x.id === +t.dataset.v);
      if (!v) return;
      if (val === null || Number.isNaN(val) || val < 0 || val % 1) { toast('Количество — целое число от 0', true); t.value = v.qty; return; }
      if (val === v.qty) return;
      await run(t, async () => {
        await api('stock', { kind: 'adjust', product_id: p.id, lines: [{ variant_id: v.id, qty: val }], note: 'Правка в таблице' });
        await loadProducts(); redraw(); toast('Количество сохранено');
      });
    } else {
      const k = t.dataset.k;
      if (val === null || Number.isNaN(val) || val < 0) { toast('Введите число', true); t.value = inNum(p[k]); return; }
      if (val === p[k]) return;
      await run(t, async () => { await api('products/' + p.id, { [k]: val }); await loadProducts(); redraw(); toast('Сохранено'); });
    }
  }
  function exportProducts() {
    const rows = [['Товар', 'Категория', 'Артикул', 'Размер', 'Цвет', 'Количество', 'Себестоимость', 'Цена продажи', 'Прибыль с 1 шт', 'Сумма по себестоимости', 'Сумма по цене', 'В архиве']];
    for (const p of S.products) for (const v of p.variants) rows.push([p.name, p.category, p.sku, v.size, v.color, v.qty, p.cost, p.price, Math.round((p.price - p.cost) * 100) / 100, Math.round(v.qty * p.cost * 100) / 100, Math.round(v.qty * p.price * 100) / 100, p.archived ? 'да' : '']);
    csv(`остатки-${today()}.csv`, rows);
  }

  // сетка размер × цвет (или простой список)
  function matrixHtml(p) {
    const sizes = uniq(p.variants.map((v) => v.size)), colors = uniq(p.variants.map((v) => v.color));
    const cell = (v) => (v ? `<span class="mq ${stockCls(v.qty)}">${v.qty}</span>` : '<span class="muted">—</span>');
    if (sizes.length > 1 && colors.length > 1) {
      const find = (s, c) => p.variants.find((v) => v.size === s && v.color === c);
      return `<div class="tbl-wrap"><table class="mx"><thead><tr><th>Размер \\ цвет</th>${colors.map((c) => `<th>${esc(c) || '—'}</th>`).join('')}<th>Всего</th></tr></thead><tbody>
        ${sizes.map((s) => `<tr><th>${esc(s) || '—'}</th>${colors.map((c) => `<td>${cell(find(s, c))}</td>`).join('')}<td><b>${p.variants.filter((v) => v.size === s).reduce((a, v) => a + v.qty, 0)}</b></td></tr>`).join('')}
      </tbody></table></div>`;
    }
    return `<table class="mx list"><thead><tr><th>Размер</th><th>Цвет</th><th>Количество</th></tr></thead><tbody>${p.variants.map((v) => `<tr><td>${esc(v.size) || '—'}</td><td>${esc(v.color) || '—'}</td><td>${cell(v)}</td></tr>`).join('')}</tbody></table>`;
  }
  function igText(p) {
    const ins = inStockSizes(p), sizes = uniq(ins.map((v) => v.size).filter(Boolean)), colors = uniq(ins.map((v) => v.color).filter(Boolean));
    const wa = waNum(S.set.wa);
    return [
      `✨ ${p.name}`,
      disc(p) ? `🔥 Скидка −${disc(p)}%: ${money(p.price)} вместо ${money(p.old_price)}` : `💰 Цена: ${money(p.price)}`,
      sizes.length && `📏 Размеры в наличии: ${sizes.join(', ')}`,
      colors.length && `🎨 Цвета: ${colors.join(', ')}`,
      p.note || null,
      '',
      `📩 Заказ: ${wa ? `WhatsApp wa.me/${wa}` : 'пишите в Direct'}${wa ? ' или в Direct' : ''}`,
      S.set.insta ? `@${S.set.insta}` : null,
    ].filter((x) => x !== false && x !== null && x !== undefined && x !== 0).join('\n');
  }
  async function productView(view, id, alive) {
    let p = S.pmap.get(id);
    if (!p) { await loadProducts(); p = S.pmap.get(id); }
    if (!alive()) return;
    if (!p) { top('Товар', '', '#/products'); view.innerHTML = '<div class="empty"><p>Товар не найден</p></div>'; return; }
    top(p.name, `<button class="btn ghost sm" data-act="edit">${ic('edit')}<span>Изменить</span></button>`, '#/products');
    const prof = p.price - p.cost;
    view.innerHTML = `
      <div class="prod">
        <div class="prod-ph">${p.photo_url ? `<img src="${esc(p.photo_url)}" alt="${esc(p.name)}">` : `<button class="noimg big" data-act="edit">${ic('camera')}<span>Добавить фото</span></button>`}</div>
        <div class="prod-info">
          ${p.archived ? '<div class="pill warn">В архиве</div>' : ''}
          <div class="muted">${esc([p.category, p.sku && 'арт. ' + p.sku].filter(Boolean).join(' · ') || 'Без категории')}</div>
          <h2>${esc(p.name)}</h2>
          <div class="prices">
            <div><span>Цена продажи${disc(p) ? ` <em class="sale">−${disc(p)}%</em>` : ''}</span><b>${money(p.price)}${disc(p) ? ` <s class="old">${num(p.old_price)}</s>` : ''}</b></div>
            <div><span>Себестоимость</span><b>${money(p.cost)}</b></div>
            <div><span>Прибыль с 1 шт</span><b class="${prof < 0 ? 'neg' : 'pos'}">${money(prof)} <small>${pct(prof, p.price)}%</small></b></div>
          </div>
          <div class="stock-line"><span class="stock ${stockCls(p.qty)}">${p.qty} шт на складе</span><span class="muted">на ${money(Math.max(0, p.qty) * p.cost)} по себестоимости</span></div>
          <div class="acts">
            <button class="btn primary" data-act="sell1">${ic('bag')} Продать</button>
            <button class="btn" data-act="stin">${ic('in')} Приход</button>
            <button class="btn" data-act="stoff">${ic('out')} Списать</button>
            <button class="btn" data-act="stcount">${ic('count')} Пересчёт</button>
            <button class="btn" data-act="ig">${ic('insta')} Текст для Instagram</button>
            <button class="btn" data-act="story">${ic('image')} Сторис</button>
          </div>
        </div>
      </div>
      <section class="card"><h3>Остатки по размерам и цветам</h3>${matrixHtml(p)}</section>
      <section class="card"><h3>Продажи</h3><div class="mini">
        <div><span>За 30 дней</span><b>${p.sold30} шт</b></div><div><span>Всего продано</span><b>${p.sold} шт</b></div>
        <div><span>Последняя продажа</span><b>${p.last_sale ? dayRu(p.last_sale) : '—'}</b></div></div>
        ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}</section>
      <section class="card"><div class="card-h"><h3>Ждут этот товар</h3><button class="link" data-act="wadd">${ic('plus')} Клиент ждёт</button></div><div id="pwaits" class="wl"><p class="muted">Загрузка…</p></div></section>
      <section class="card" id="offer" hidden></section>
      <section class="card"><h3>История движения</h3><div id="moves" class="muted">Загрузка…</div></section>
      <div class="danger-zone">
        <button class="btn ghost" data-act="arch">${ic('archive')} ${p.archived ? 'Вернуть из архива' : 'Убрать в архив'}</button>
        ${p.sold ? '' : `<button class="btn ghost danger-t" data-act="del">${ic('trash')} Удалить товар</button>`}
      </div>`;
    Object.assign(S.acts, {
      edit: () => productForm(p),
      sell1: () => pickVariant(p, (v) => { addToDraft(p, v); location.hash = '#/sell'; }),
      stin: () => stockForm(p, 'in'),
      stoff: () => stockForm(p, 'writeoff'),
      stcount: () => stockForm(p, 'adjust'),
      ig: () => igSheet(p),
      story: (b) => run(b, async () => offerImage(await storyImage(p), 'Сторис готова', IMG_HINT)),
      wadd: () => addWaitSheet(p, () => render()),
      arch: (b) => run(b, async () => { await api('products/' + p.id, { archived: !p.archived }); toast(p.archived ? 'Товар вернулся из архива' : 'Товар в архиве'); await refresh(); }),
      del: async (b) => {
        if (!await ask(`Удалить «${p.name}» навсегда? История движения тоже удалится.`, 'Удалить', true)) return;
        await run(b, async () => { await api('products/' + p.id, null, 'DELETE'); toast('Товар удалён'); await loadProducts(); location.hash = '#/products'; });
      },
    });
    const [m, pw, of] = await Promise.all([api('moves/' + p.id).catch(() => ({ moves: [] })), api('waits?product=' + p.id).catch(() => ({ waits: [] })), p.archived || p.qty <= 0 ? null : api('offer/' + p.id).catch(() => null)]);
    if (!alive()) return;
    if (of?.clients.length) {
      const ob = $('#offer', view), n = of.clients.length;
      ob.hidden = false;
      ob.innerHTML = `<div class="card-h"><h3>Кому предложить</h3></div><p class="muted">${n} ${plural(n, 'клиент брал', 'клиента брали', 'клиентов брали')} ${of.clients.some((c) => c.sizes.length) ? 'такие же размеры' : 'похожие товары'}, но этот товар ещё не покупали — напишите им о нём.</p>
        <button class="btn" data-act="offer">${ic('users')} Показать и написать</button>`;
      S.acts.offer = () => offerSheet(p, of);
    }
    let wl = pw.waits;
    const wbox = $('#pwaits', view);
    const drawW = () => {
      const act = wl.filter((x) => !x.done), dn = wl.filter((x) => x.done).slice(0, 5);
      wbox.innerHTML = wl.length ? [...act, ...dn].map((x) => waitRow(x, false)).join('') : '<p class="muted small">Нет нужного размера? Запишите клиента — после прихода Склад напомнит, кому написать.</p>';
    };
    drawW();
    wireWaits(wbox, (wid) => wl.find((x) => x.id === wid), async () => { wl = (await api('waits?product=' + p.id)).waits; drawW(); });
    $('#moves', view).outerHTML = m.moves.length ? `<div class="moves">${m.moves.map((x) => `
      <div class="mv"><span class="mv-k ${x.qty > 0 ? 'plus' : 'minus'}">${x.qty > 0 ? '+' : ''}${x.qty}</span>
        <span class="mv-b"><b>${MOVE[x.kind] || x.kind}${x.order_id && x.kind !== 'in' ? ` · <a href="#/o/${x.order_id}">заказ №${x.order_id}</a>` : ''}</b>
        <small>${esc([vlabel(x), x.note, x.kind === 'in' && x.cost ? 'по ' + money(x.cost) : ''].filter(Boolean).join(' · '))}</small></span>
        <span class="mv-d">${dayRu(x.day)}</span></div>`).join('')}</div>` : '<p class="muted">Пока пусто</p>';
  }
  function igSheet(p) {
    const el = sheet('Текст для Instagram', `<p class="muted">Готовая подпись к посту или Reels: цена, размеры в наличии и куда писать. Покупатели перестанут спрашивать «цена?» в комментариях.</p>
      <textarea class="ig-text" rows="9">${esc(igText(p))}</textarea>
      <button class="btn primary wide" data-s="copy">${ic('copy')} Скопировать</button>`);
    $('[data-s=copy]', el).onclick = () => copy($('textarea', el).value);
  }

  // ---------- форма товара ----------
  function productForm(p) {
    const isNew = !p, preset = sizesPreset();
    const key = (s, c) => `${s}|${c}`.toLowerCase();
    const st = {
      sizes: p ? uniq(p.variants.map((v) => v.size).filter(Boolean)) : [],
      colors: p ? uniq(p.variants.map((v) => v.color).filter(Boolean)) : [],
      qty: new Map(p ? p.variants.map((v) => [key(v.size, v.color), v.qty]) : []),
      photo: undefined,
    };
    const cats = uniq(S.products.map((x) => x.category).filter(Boolean));
    const el = sheet(isNew ? 'Новый товар' : 'Изменить товар', `<form class="form" novalidate>
      <div class="photo-row"><label class="ph-pick">${p?.photo_url ? `<img src="${esc(p.photo_url)}" alt="">` : `<span class="ph-empty">${ic('camera')}<span>Фото</span></span>`}
        <input type="file" accept="image/*" hidden></label>
        <div class="photo-hint muted">Сфотографируйте товар или выберите из галереи.<br><button type="button" class="link" data-s="rmph" ${p?.photo_url ? '' : 'hidden'}>Убрать фото</button></div></div>
      <label class="fld"><span>Название *</span><input name="name" maxlength="120" required value="${esc(p?.name || '')}" placeholder="Например, Кардиган вязаный"></label>
      <div class="grid2">
        <label class="fld"><span>Категория</span><input name="category" maxlength="40" list="cats-dl" value="${esc(p?.category || '')}" placeholder="Кардиганы"><datalist id="cats-dl">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
        <label class="fld"><span>Артикул</span><input name="sku" maxlength="40" value="${esc(p?.sku || '')}" placeholder="необязательно"></label>
      </div>
      <div class="grid2">
        <label class="fld"><span>Себестоимость за 1 шт</span><input name="cost" inputmode="decimal" value="${inNum(p?.cost ?? '')}" placeholder="0"></label>
        <label class="fld"><span>Цена продажи</span><input name="price" inputmode="decimal" value="${inNum(p?.price ?? '')}" placeholder="0"></label>
      </div>
      <button type="button" class="link calc-link" data-s="calc">${ic('calc')} Посчитать себестоимость из юаней / долларов</button>
      <label class="fld"><span>Цена до скидки — если товар со скидкой</span><input name="old_price" inputmode="decimal" value="${p?.old_price ? inNum(p.old_price) : ''}" placeholder="не обязательно"><small class="muted">Будет зачёркнута в карточке, сторис и тексте для Instagram.</small></label>
      <div class="margin muted"></div>
      <div class="fld"><span>Размеры</span><div class="chips" data-s="sizes"></div>
        <div class="add-row"><input data-s="szin" maxlength="20" placeholder="Свой размер: XL, 38, Free size"><button type="button" class="btn sm" data-s="szadd">Добавить</button></div></div>
      <div class="fld"><span>Цвета</span><div class="chips" data-s="colors"></div>
        <div class="add-row"><input data-s="clin" maxlength="30" placeholder="Цвет: чёрный, бежевый"><button type="button" class="btn sm" data-s="cladd">Добавить</button></div></div>
      <div class="fld"><span>Количество на складе</span><div class="qmx" data-s="mx"></div></div>
      <label class="fld"><span>Описание / заметка</span><textarea name="note" rows="2" maxlength="1000" placeholder="Ткань, длина, особенности — попадёт в текст для Instagram">${esc(p?.note || '')}</textarea></label>
      <button class="btn primary wide" data-s="save">${isNew ? 'Добавить товар' : 'Сохранить'}</button>
    </form>`, { wide: true });
    const f = $('form', el);
    const combos = () => {
      const ss = st.sizes.length ? st.sizes : [''], cs = st.colors.length ? st.colors : [''];
      return ss.flatMap((s) => cs.map((c) => ({ size: s, color: c })));
    };
    const drawChips = () => {
      const extra = st.sizes.filter((s) => !preset.includes(s));
      $('[data-s=sizes]', el).innerHTML = preset.map((s) => `<button type="button" class="chip${st.sizes.includes(s) ? ' on' : ''}" data-sz="${esc(s)}">${esc(s)}</button>`).join('')
        + extra.map((s) => `<button type="button" class="chip on" data-sz="${esc(s)}">${esc(s)} ×</button>`).join('');
      $('[data-s=colors]', el).innerHTML = st.colors.map((c) => `<button type="button" class="chip on" data-cl="${esc(c)}">${esc(c)} ×</button>`).join('') || '<span class="muted small">Без цвета — добавьте, если товар бывает разных цветов</span>';
      const cs = combos();
      $('[data-s=mx]', el).innerHTML = cs.map((c) => {
        const k = key(c.size, c.color);
        return `<div class="qrow"><span>${esc(vlabel(c) || 'Количество')}</span>
          <div class="stepper"><button type="button" data-q="-1" data-k="${esc(k)}" aria-label="Меньше">${ic('minus')}</button>
          <input inputmode="numeric" data-k="${esc(k)}" value="${st.qty.get(k) ?? 0}" aria-label="Количество ${esc(vlabel(c))}">
          <button type="button" data-q="1" data-k="${esc(k)}" aria-label="Больше">${ic('plus')}</button></div></div>`;
      }).join('') + (cs.length > 1 ? `<div class="qrow total"><span>Всего</span><b>${cs.reduce((a, c) => a + (+st.qty.get(key(c.size, c.color)) || 0), 0)} шт</b></div>` : '');
    };
    const sortSizes = () => {
      const idx = (s) => { const i = preset.indexOf(s); return i < 0 ? 1e3 : i; };
      st.sizes = st.sizes.map((s, i) => [s, i]).sort((a, b) => idx(a[0]) - idx(b[0]) || a[1] - b[1]).map((x) => x[0]);
    };
    const margin = () => {
      const c = parseNum(f.cost.value) || 0, pr = parseNum(f.price.value) || 0, old = parseNum(f.old_price.value) || 0;
      $('.margin', el).textContent = pr ? `Прибыль с 1 шт: ${money(pr - c)} (${pct(pr - c, pr)}% от цены${c ? `, наценка ${pct(pr - c, c)}%` : ''})${old > pr ? ` · скидка ${pct(old - pr, old)}%` : ''}` : '';
    };
    drawChips(); margin();
    const addTo = (list, inp, max) => {
      for (const raw of inp.value.split(/[,;]+/)) {
        const v = raw.trim().slice(0, max);
        if (v && !list.some((x) => x.toLowerCase() === v.toLowerCase())) list.push(v);
      }
      inp.value = ''; sortSizes(); drawChips();
    };
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('button, [data-sz], [data-cl]');
      if (!t) return;
      if (t.dataset.sz !== undefined) { const s = t.dataset.sz; st.sizes = st.sizes.includes(s) ? st.sizes.filter((x) => x !== s) : [...st.sizes, s]; sortSizes(); drawChips(); }
      else if (t.dataset.cl !== undefined) { st.colors = st.colors.filter((x) => x !== t.dataset.cl); drawChips(); }
      else if (t.dataset.q) {
        const k = t.dataset.k, v = Math.max(0, (+st.qty.get(k) || 0) + +t.dataset.q);
        st.qty.set(k, v); drawChips();
      } else if (t.dataset.s === 'calc') {
        const cs = sheet('Калькулятор закупки', '<div class="calc-host"></div>');
        calcBox($('.calc-host', cs), (r) => { f.cost.value = inNum(r.cost); f.price.value = inNum(r.price); margin(); cs.close(); toast('Себестоимость и цена вставлены'); });
      } else if (t.dataset.s === 'szadd') addTo(st.sizes, $('[data-s=szin]', el), 20);
      else if (t.dataset.s === 'cladd') addTo(st.colors, $('[data-s=clin]', el), 30);
      else if (t.dataset.s === 'rmph') {
        st.photo = null; t.hidden = true;
        $('.ph-pick', el).innerHTML = `<span class="ph-empty">${ic('camera')}<span>Фото</span></span><input type="file" accept="image/*" hidden>`;
      }
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.dataset.s === 'szin') { e.preventDefault(); addTo(st.sizes, e.target, 20); }
      if (e.target.dataset.s === 'clin') { e.preventDefault(); addTo(st.colors, e.target, 30); }
    });
    el.addEventListener('input', (e) => {
      if (e.target.matches('[data-k]')) { const v = Math.max(0, Math.round(parseNum(e.target.value) || 0)); st.qty.set(e.target.dataset.k, v); }
      if (['cost', 'price', 'old_price'].includes(e.target.name)) margin();
    });
    el.addEventListener('change', async (e) => {
      if (e.target.matches('[data-k]')) drawChips();
      if (e.target.type === 'file' && e.target.files[0]) {
        try {
          st.photo = await compress(e.target.files[0]);
          $('.ph-pick', el).innerHTML = `<img src="${st.photo}" alt=""><input type="file" accept="image/*" hidden>`;
          $('[data-s=rmph]', el).hidden = false;
        } catch (err) { toast(err.message, true); }
      }
    });
    f.onsubmit = (e) => e.preventDefault();
    $('[data-s=save]', el).onclick = (e) => {
      e.preventDefault();
      // незаписанный размер/цвет в поле — тоже добавить
      if ($('[data-s=szin]', el).value.trim()) addTo(st.sizes, $('[data-s=szin]', el), 20);
      if ($('[data-s=clin]', el).value.trim()) addTo(st.colors, $('[data-s=clin]', el), 30);
      const cost = parseNum(f.cost.value), price = parseNum(f.price.value), old = parseNum(f.old_price.value);
      if (!f.name.value.trim()) { toast('Введите название', true); f.name.focus(); return; }
      if (Number.isNaN(cost) || Number.isNaN(price) || Number.isNaN(old)) { toast('Себестоимость и цены — числа', true); return; }
      if (old && old <= (price || 0)) { toast('Цена до скидки должна быть больше цены продажи', true); f.old_price.focus(); return; }
      const body = { name: f.name.value, category: f.category.value, sku: f.sku.value, cost: cost ?? 0, price: price ?? 0, old_price: old ?? 0, note: f.note.value };
      if (st.photo !== undefined) body.photo = st.photo;
      const cs = combos();
      run(e.currentTarget, async () => {
        if (isNew) {
          const d = await api('products', { ...body, variants: cs.map((c) => ({ ...c, qty: +st.qty.get(key(c.size, c.color)) || 0 })) });
          await loadProducts(); el.close(); toast('Товар добавлен');
          if (location.hash === `#/p/${d.id}`) render(); else location.hash = `#/p/${d.id}`;
          return;
        }
        await api('products/' + p.id, { ...body, variants: cs });
        await loadProducts();
        const np = S.pmap.get(p.id), lines = [];
        for (const v of np.variants) {
          const want = st.qty.get(key(v.size, v.color));
          if (want !== undefined && +want !== v.qty) lines.push({ variant_id: v.id, qty: +want });
        }
        if (lines.length) { await api('stock', { kind: 'adjust', product_id: p.id, lines, note: 'Изменено в карточке' }); await loadProducts(); }
        el.close(); toast('Сохранено'); render();
      });
    };
    if (isNew) setTimeout(() => f.name.focus(), 250);
  }

  // ---------- приход / списание / пересчёт ----------
  function stockForm(p, kind) {
    const T = { in: ['Приход', 'Сколько пришло'], writeoff: ['Списание', 'Сколько списать'], adjust: ['Пересчёт', 'Сколько есть на самом деле'] };
    const el = sheet(`${T[kind][0]}: ${p.name}`, `<form class="form" novalidate>
      <div class="seg wide" role="group">${Object.keys(T).map((k) => `<button type="button" data-kind="${k}" class="${k === kind ? 'on' : ''}">${T[k][0]}</button>`).join('')}</div>
      <p class="muted small kind-hint"></p>
      <div class="qmx">${p.variants.map((v) => `<div class="qrow"><span>${esc(vlabel(v) || 'Количество')}<small>сейчас ${v.qty} шт</small></span>
        <div class="stepper"><button type="button" data-q="-1" aria-label="Меньше">${ic('minus')}</button><input inputmode="numeric" data-v="${v.id}" data-now="${v.qty}" placeholder="0" aria-label="${esc(vlabel(v))}"><button type="button" data-q="1" aria-label="Больше">${ic('plus')}</button></div></div>`).join('')}</div>
      <label class="fld k-in"><span>Себестоимость за 1 шт</span><input name="cost" inputmode="decimal" value="${inNum(p.cost)}"><small class="muted">Если закупка подорожала — впишите новую цену, средняя себестоимость пересчитается сама.</small></label>
      <div class="grid2"><label class="fld"><span>Дата</span><input type="date" name="day" value="${today()}" max="${today()}"></label>
        <label class="fld"><span class="k-note">Комментарий</span><input name="note" maxlength="200" list="wo-dl"><datalist id="wo-dl"><option value="Брак"><option value="Потеря"><option value="Подарок"><option value="Взяли себе"></datalist></label></div>
      <button class="btn primary wide" data-s="save">Сохранить</button></form>`);
    const f = $('form', el);
    const setKind = (k) => {
      kind = k;
      $('.sheet-head h2', el).textContent = `${T[k][0]}: ${p.name}`;
      $$('[data-kind]', el).forEach((b) => b.classList.toggle('on', b.dataset.kind === k));
      $('.kind-hint', el).textContent = k === 'in' ? 'Товар пришёл от поставщика — впишите, сколько штук каждого размера.' : k === 'writeoff' ? 'Брак, потеря, подарок — товар уйдёт со склада без продажи.' : 'Посчитали товар руками — впишите, сколько есть на самом деле. Остаток станет таким.';
      $('.k-in', el).hidden = k !== 'in';
      $('.k-note', el).textContent = k === 'in' ? 'Поставщик / комментарий' : k === 'writeoff' ? 'Причина' : 'Комментарий';
      for (const i of $$('[data-v]', el)) i.value = k === 'adjust' ? i.dataset.now : '';
    };
    setKind(kind);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.kind) setKind(b.dataset.kind);
      if (b.dataset.q) { const i = $('input', b.parentNode); i.value = Math.max(0, (Math.round(parseNum(i.value)) || 0) + +b.dataset.q); }
    });
    f.onsubmit = (e) => e.preventDefault();
    $('[data-s=save]', el).onclick = (e) => {
      const lines = [];
      for (const i of $$('[data-v]', el)) {
        const q = parseNum(i.value);
        if (q === null) continue;
        if (Number.isNaN(q) || q < 0 || q % 1) { toast('Количество — целое число', true); i.focus(); return; }
        if (kind === 'adjust' ? q !== +i.dataset.now : q > 0) lines.push({ variant_id: +i.dataset.v, qty: q });
      }
      if (!lines.length) { toast(kind === 'adjust' ? 'Ничего не изменилось' : 'Впишите количество', true); return; }
      run(e.currentTarget, async () => {
        const body = { kind, product_id: p.id, lines, day: f.day.value, note: f.note.value };
        if (kind === 'in') body.cost = f.cost.value;
        const r = await api('stock', body);
        el.close();
        toast(kind === 'in' ? `Приход: +${lines.reduce((a, l) => a + l.qty, 0)} шт` : kind === 'writeoff' ? 'Списано' : 'Остатки обновлены');
        await refresh();
        if (r.waiting?.length) waitNotify(p, r.waiting);
      });
    };
  }

  // ---------- выбор товара ----------
  function pickProduct(title, onPick, { variants = false } = {}) {
    const el = sheet(title, `<label class="search">${ic('search')}<input type="search" placeholder="Название, артикул, размер" data-s="q"></label>
      <button class="btn ghost sm add-new" data-s="new">${ic('plus')} Новый товар</button><div class="pick-list"></div>`, { wide: true });
    const draw = () => {
      const q = $('[data-s=q]', el).value.trim().toLowerCase();
      const list = S.products.filter((p) => !p.archived && (!q || `${p.name} ${p.sku} ${p.category} ${p.variants.map(vlabel).join(' ')}`.toLowerCase().includes(q)))
        .sort((a, b) => (b.qty > 0) - (a.qty > 0));
      $('.pick-list', el).innerHTML = list.length ? list.map((p) => `<div class="pick" data-p="${p.id}">${thumb(p)}<div class="pick-b"><b>${esc(p.name)}</b>
        <small>${money(p.price)} · <span class="stock ${stockCls(p.qty)}">${p.qty} шт</span></small>
        ${variants && (p.variants.length > 1 || vlabel(p.variants[0] || {})) ? `<div class="vchips">${p.variants.map((v) => `<button class="vchip ${stockCls(v.qty)}" data-v="${v.id}">${esc(vlabel(v) || 'шт')} <small>${v.qty}</small></button>`).join('')}</div>` : ''}
        </div></div>`).join('') : `<p class="muted pad">${S.products.length ? 'Ничего не найдено' : 'Товаров пока нет — добавьте первый.'}</p>`;
    };
    draw();
    $('[data-s=q]', el).oninput = draw;
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-s=new]')) { el.close(); productForm(null); return; }
      const vb = e.target.closest('[data-v]'), row = e.target.closest('[data-p]');
      if (!row) return;
      const p = S.pmap.get(+row.dataset.p);
      if (vb) { el.close(); onPick(p, p.variants.find((v) => v.id === +vb.dataset.v)); return; }
      if (!variants) { el.close(); onPick(p); return; }
      if (p.variants.length === 1) { el.close(); onPick(p, p.variants[0]); }
    });
    setTimeout(() => $('[data-s=q]', el).focus(), 250);
  }
  function pickVariant(p, cb) {
    if (p.variants.length === 1) { cb(p.variants[0]); return; }
    const el = sheet(`Какой размер? ${p.name}`, `<div class="vchips big">${p.variants.map((v) => `<button class="vchip ${stockCls(v.qty)}" data-v="${v.id}">${esc(vlabel(v))} <small>${v.qty} шт</small></button>`).join('')}</div>`);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { el.close(); cb(p.variants.find((v) => v.id === +b.dataset.v)); } });
  }

  // ---------- продажа ----------
  function addToDraft(p, v) {
    const it = S.draft.items.find((i) => i.vid === v.id);
    if (it) it.qty += 1; else S.draft.items.push({ vid: v.id, qty: 1, price: p.price });
    saveDraft();
    toast(`Добавлено: ${p.name}${vlabel(v) ? ' · ' + vlabel(v) : ''}`);
  }
  async function sellView(view, _, alive) {
    top('Новая продажа', `<button class="btn ghost sm" data-act="clear">Очистить</button>`);
    const D = S.draft;
    D.items = D.items.filter((i) => S.vmap.has(i.vid));
    const pays = linesOf(S.set.pays), ships = linesOf(S.set.ships);
    const opt = (list, val, empty) => `<option value="">${empty}</option>${uniq([...list, val].filter(Boolean)).map((x) => `<option${x === val ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
    const c = D.client;
    view.innerHTML = `
      <section class="card"><div class="card-h"><h3>Товары</h3><button class="btn sm" data-act="add">${ic('plus')} Добавить товар</button></div><div class="lines"></div></section>
      <section class="card"><h3>Покупатель</h3>
        <div class="grid2"><label class="fld"><span>Имя</span><input data-c="name" value="${esc(c.name || '')}" autocomplete="off" maxlength="80"></label>
          <label class="fld"><span>Телефон / WhatsApp</span><input data-c="phone" value="${esc(c.phone || '')}" inputmode="tel" autocomplete="off" maxlength="20"></label></div>
        <div class="sugg" hidden></div>
        <div class="grid2"><label class="fld"><span>Instagram</span><input data-c="insta" value="${esc(c.insta || '')}" placeholder="@ник" autocomplete="off" maxlength="60"></label>
          <label class="fld"><span>Город</span><input data-c="city" value="${esc(c.city || '')}" maxlength="60"></label></div>
        <label class="fld"><span>Адрес доставки</span><input data-c="address" value="${esc(c.address || '')}" maxlength="200"></label>
        ${c.id ? `<p class="muted small">Постоянный клиент · <button class="link" data-act="unlink">это другой человек</button></p>` : ''}
        ${linesOf(S.set.sources).length ? `<div class="fld"><span>Откуда клиент</span><div class="chips src-chips">${uniq([...linesOf(S.set.sources), D.source].filter(Boolean)).map((x) => `<button type="button" class="chip${x === D.source ? ' on' : ''}" data-src="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>` : ''}
      </section>
      <section class="card"><h3>Доставка и оплата</h3>
        <div class="grid2"><label class="fld"><span>Доставка</span><select data-d="ship">${opt(ships, D.ship, 'Не указано')}</select></label>
          <label class="fld"><span>Доставка, платит клиент</span><input data-d="ship_fee" inputmode="decimal" value="${esc(D.ship_fee)}" placeholder="0"></label></div>
        <div class="grid2"><label class="fld"><span>Скидка</span><input data-d="discount" inputmode="decimal" value="${esc(D.discount)}" placeholder="0"></label>
          <label class="fld"><span>Оплата</span><select data-d="pay">${opt(pays, D.pay, 'Не указано')}</select></label></div>
        <label class="check"><input type="checkbox" data-d="paid" ${D.paid ? 'checked' : ''}><span>Деньги уже получены</span></label>
        <div class="grid2"><label class="fld"><span>Дата продажи</span><input type="date" data-d="day" value="${esc(D.day || today())}" max="${today()}"></label>
          <label class="fld"><span>Комментарий</span><input data-d="note" value="${esc(D.note)}" maxlength="300"></label></div>
      </section>
      <div class="sell-bar"><div class="sb-t"><span class="muted">Итого</span><b class="sb-sum"></b><small class="sb-prof muted"></small></div>
        <button class="btn primary" data-act="go">${ic('check')} Оформить продажу</button></div>`;
    const drawLines = () => {
      const box = $('.lines', view);
      box.innerHTML = D.items.length ? D.items.map((it, i) => {
        const { p, v } = S.vmap.get(it.vid);
        const short = it.qty > v.qty;
        return `<div class="line"><a href="#/p/${p.id}">${thumb(p)}</a><div class="line-b"><b>${esc(p.name)}</b><small>${esc(vlabel(v) || '')}${short ? ` <span class="warn-t">на складе ${Math.max(0, v.qty)}</span>` : ''}</small>
          <div class="line-c"><div class="stepper sm"><button data-li="${i}" data-q="-1" aria-label="Меньше">${ic('minus')}</button><input data-li="${i}" data-lf="qty" value="${it.qty}" inputmode="numeric" aria-label="Количество"><button data-li="${i}" data-q="1" aria-label="Больше">${ic('plus')}</button></div>
          <span class="x">×</span><input class="price-in" data-li="${i}" data-lf="price" value="${inNum(it.price)}" inputmode="decimal" aria-label="Цена"><span class="line-sum">${money(it.qty * (parseNum(it.price) || 0))}</span></div></div>
          <button class="icon-btn" data-li="${i}" data-rm aria-label="Убрать">${ic('x')}</button></div>`;
      }).join('') : `<button class="empty-add" data-act="add">${ic('plus')}<span>Выберите товар из склада</span></button>`;
      totals();
    };
    const totals = () => {
      let sub = 0, cost = 0;
      for (const it of D.items) { const { p } = S.vmap.get(it.vid); sub += it.qty * (parseNum(it.price) || 0); cost += it.qty * p.cost; }
      const disc = parseNum(D.discount) || 0, fee = parseNum(D.ship_fee) || 0, goods = sub - disc;
      $('.sb-sum', view).textContent = money(goods + fee);
      $('.sb-prof', view).textContent = D.items.length ? `прибыль ${money(goods - cost)}${fee ? ` · с доставкой ${money(fee)}` : ''}` : '';
    };
    drawLines();
    Object.assign(S.acts, {
      add: () => pickProduct('Добавить в продажу', (p, v) => { addToDraft(p, v); drawLines(); }, { variants: true }),
      clear: async () => { if (D.items.length && !await ask('Очистить продажу?', 'Очистить', true)) return; S.draft = newDraft(); saveDraft(); render(); },
      unlink: () => { delete D.client.id; saveDraft(); render(); },
      go: (b) => submitSale(b, false),
    });
    let clients = S.clients;
    const sugg = $('.sugg', view);
    const suggest = async (q) => {
      q = q.trim().toLowerCase();
      if (q.length < 2) { sugg.hidden = true; return; }
      if (!clients) { try { clients = S.clients = (await api('clients')).clients; } catch { return; } }
      const dq = q.replace(/\D/g, '');
      const m = clients.filter((x) => x.name.toLowerCase().includes(q) || x.insta.includes(q.replace(/^@/, '')) || (dq.length >= 3 && x.phone.includes(dq))).slice(0, 5);
      sugg.innerHTML = m.map((x) => `<button class="sg" data-cid="${x.id}"><b>${esc(x.name || (x.insta && '@' + x.insta) || phoneRu(x.phone))}</b><small>${esc([x.insta && '@' + x.insta, phoneRu(x.phone), x.city, x.n && `${x.n} ${plural(x.n, 'заказ', 'заказа', 'заказов')}`].filter(Boolean).join(' · '))}</small></button>`).join('');
      sugg.hidden = !m.length;
    };
    view.oninput = (e) => {
      const t = e.target;
      if (t.dataset.c) { D.client[t.dataset.c] = t.value; saveDraft(); if (['name', 'phone', 'insta'].includes(t.dataset.c)) suggest(t.value); }
      else if (t.dataset.d && t.type !== 'checkbox') { D[t.dataset.d] = t.value; saveDraft(); totals(); }
      else if (t.dataset.lf) {
        const it = D.items[+t.dataset.li];
        if (t.dataset.lf === 'qty') it.qty = Math.max(1, Math.round(parseNum(t.value) || 1)); else it.price = t.value;
        saveDraft(); totals();
        const ls = t.closest('.line')?.querySelector('.line-sum');
        if (ls) ls.textContent = money(it.qty * (parseNum(it.price) || 0));
      }
    };
    view.onchange = (e) => {
      const t = e.target;
      if (t.dataset.d === 'paid') { D.paid = t.checked; saveDraft(); }
      if (t.tagName === 'SELECT' && t.dataset.d) { D[t.dataset.d] = t.value; saveDraft(); }
      if (t.dataset.lf === 'qty') drawLines();
    };
    view.onclick = (e) => {
      const sc = e.target.closest('[data-src]');
      if (sc) { D.source = D.source === sc.dataset.src ? '' : sc.dataset.src; saveDraft(); $$('[data-src]', view).forEach((x) => x.classList.toggle('on', x.dataset.src === D.source)); return; }
      const sg = e.target.closest('[data-cid]');
      if (sg) {
        const x = clients.find((k) => k.id === +sg.dataset.cid);
        D.client = { id: x.id, name: x.name, phone: x.phone ? phoneRu(x.phone) : '', insta: x.insta ? '@' + x.insta : '', city: x.city, address: x.address };
        saveDraft(); render(); return;
      }
      const b = e.target.closest('[data-li]');
      if (!b || b.tagName === 'INPUT') return;
      const i = +b.dataset.li;
      if (b.dataset.rm !== undefined) D.items.splice(i, 1);
      else if (b.dataset.q) D.items[i].qty = Math.max(1, D.items[i].qty + +b.dataset.q);
      saveDraft(); drawLines();
    };
    void alive;
  }
  async function submitSale(btn, allowMinus) {
    const D = S.draft;
    if (!D.items.length) { toast('Добавьте товар', true); return; }
    for (const it of D.items) if (Number.isNaN(parseNum(it.price))) { toast('Цена товара указана неверно', true); return; }
    const body = {
      items: D.items.map((i) => ({ variant_id: i.vid, qty: i.qty, price: parseNum(i.price) ?? 0 })),
      client: D.client, ship: D.ship, ship_fee: D.ship_fee, discount: D.discount, pay: D.pay, paid: D.paid, day: D.day || today(), note: D.note, source: D.source, allow_minus: allowMinus,
    };
    let retry = false;
    await run(btn, async () => {
      try {
        const d = await api('orders', body);
        S.draft = newDraft(); saveDraft(); S.clients = null; S.orders = null;
        await loadProducts();
        toast('Продажа оформлена');
        location.hash = '#/o/' + d.order.id;
        setTimeout(celebrate, 700);
      } catch (e) {
        if (e.status === 409 && e.data?.short) { retry = e.message; return; }
        throw e;
      }
    });
    if (retry && await ask(`${retry}. Всё равно оформить? Это предзаказ — остаток уйдёт в минус, пока не сделаете приход.`, 'Оформить')) submitSale(btn, true);
  }

  // ---------- заказы ----------
  const orderTotal = (o) => o.goods + o.ship_fee;
  const who = (o) => o.name || (o.insta && '@' + o.insta) || phoneRu(o.phone) || 'Покупатель';
  function orderCard(o) {
    const dead = DEAD.includes(o.status);
    return `<a class="ocard st-${o.status}${dead ? ' dead' : ''}" href="#/o/${o.id}">
      <div class="oc-top"><b>№${o.id}</b><span class="pill st-${o.status}">${STATUS[o.status]}</span>${!dead && !o.paid ? '<span class="pill warn">не оплачен</span>' : ''}<span class="oc-sum">${money(orderTotal(o))}</span></div>
      <div class="oc-who">${esc(who(o))}${o.insta && o.name ? ` <span class="muted">@${esc(o.insta)}</span>` : ''}${o.city ? ` <span class="muted">· ${esc(o.city)}</span>` : ''}</div>
      <div class="oc-items muted">${o.items.map((i) => `${esc(i.name)}${vlabel(i) ? ' ' + esc(vlabel(i)) : ''}${i.qty > 1 ? ' ×' + i.qty : ''}`).join(', ')}</div></a>`;
  }
  async function ordersView(view, _, alive) {
    top('Заказы', `<a class="btn primary sm" href="#/sell">${ic('plus')}<span>Продажа</span></a>`);
    if (!S.orders) S.orders = (await api('orders?limit=2000')).orders;
    if (!alive()) return;
    const F = [['all', 'Все'], ['new', 'Новые'], ['sent', 'Отправлены'], ['done', 'Получены'], ['unpaid', 'Не оплачены'], ['dead', 'Отмены и возвраты']];
    view.innerHTML = `<div class="toolbar"><label class="search">${ic('search')}<input type="search" data-f="oq" placeholder="Имя, телефон, @инстаграм, товар, №" value="${esc(S.f.oq)}"></label></div>
      <div class="chips">${F.map(([k, t]) => `<button class="chip${S.f.ost === k ? ' on' : ''}" data-ost="${k}">${t}</button>`).join('')}</div><div class="olist"></div>`;
    const draw = () => {
      const q = S.f.oq.trim().toLowerCase(), qd = q.replace(/\D/g, ''), st = S.f.ost;
      const list = S.orders.filter((o) => {
        const dead = DEAD.includes(o.status);
        if (st === 'dead' ? !dead : st !== 'all' && dead) return false;
        if (st === 'unpaid' && o.paid) return false;
        if (['new', 'sent', 'done'].includes(st) && o.status !== st) return false;
        if (q && !(`№${o.id} ${o.id} ${o.name} @${o.insta} ${o.city} ${o.track} ${o.items.map((i) => i.name).join(' ')}`.toLowerCase().includes(q) || (qd.length >= 3 && o.phone.includes(qd)))) return false;
        return true;
      });
      const box = $('.olist', view);
      if (!list.length) { box.innerHTML = `<div class="empty">${ic('bag')}<p>${S.orders.length ? 'Ничего не найдено' : 'Продаж пока нет'}</p>${S.orders.length ? '' : `<a class="btn primary" href="#/sell">${ic('plus')} Оформить продажу</a>`}</div>`; return; }
      let html = '', day = '';
      for (const o of list) {
        if (o.day !== day) {
          day = o.day;
          const ds = list.filter((x) => x.day === day && !DEAD.includes(x.status));
          html += `<div class="day-h"><span>${dayRu(day)}</span><span class="muted">${ds.length ? money(ds.reduce((a, x) => a + x.goods, 0)) : ''}</span></div>`;
        }
        html += orderCard(o);
      }
      box.innerHTML = html;
    };
    draw();
    view.oninput = (e) => { if (e.target.dataset.f === 'oq') { S.f.oq = e.target.value; draw(); } };
    view.onclick = (e) => { const c = e.target.closest('[data-ost]'); if (c) { S.f.ost = c.dataset.ost; $$('[data-ost]', view).forEach((x) => x.classList.toggle('on', x === c)); draw(); } };
  }
  function clientMsg(o) {
    const L = [`Здравствуйте${o.name ? ', ' + o.name : ''}! Ваш заказ №${o.id}:`];
    for (const i of o.items) L.push(`• ${i.name}${vlabel(i) ? ' (' + vlabel(i) + ')' : ''} — ${i.qty} шт × ${money(i.price)}`);
    if (o.discount) L.push(`Скидка: −${money(o.discount)}`);
    if (o.ship_fee || o.ship) L.push(`Доставка${o.ship ? ' (' + o.ship + ')' : ''}: ${o.ship_fee ? money(o.ship_fee) : 'бесплатно'}`);
    L.push(`Итого: ${money(orderTotal(o))}${o.paid ? ' — оплачено ✅' : ''}`);
    if (o.track) L.push(`Трек-номер: ${o.track}`);
    if (!o.paid && S.set.pay_info) L.push(`Оплата: ${S.set.pay_info.replace(/\n+/g, ', ')}`);
    L.push('', `Спасибо за покупку! ${S.set.name || ''}`.trim());
    return L.join('\n');
  }
  async function orderView(view, id, alive) {
    const { order: o } = await api('orders/' + id);
    if (!alive()) return;
    top(`Заказ №${o.id}`, '', '#/orders');
    const dead = DEAD.includes(o.status), sub = o.items.reduce((a, i) => a + i.qty * i.price, 0);
    const pays = linesOf(S.set.pays), ships = linesOf(S.set.ships);
    const opt = (list, val) => `<option value="">Не указано</option>${uniq([...list, val].filter(Boolean)).map((x) => `<option${x === val ? ' selected' : ''}>${esc(x)}</option>`).join('')}`;
    const wa = waNum(o.phone);
    view.innerHTML = `
      <div class="o-head"><span class="muted">${dayRu(o.day)}</span><span class="pill st-${o.status}">${STATUS[o.status]}</span></div>
      ${dead ? `<div class="alert warn">${ic('alert')}<span>Заказ ${o.status === 'return' ? 'возвращён' : 'отменён'} — товар вернулся на склад и не считается в выручке.</span></div>` : `
      <div class="steps">${['new', 'sent', 'done'].map((k, i) => `<button class="step${o.status === k ? ' on' : ''}${['new', 'sent', 'done'].indexOf(o.status) > i ? ' past' : ''}" data-st="${k}"><span>${i + 1}</span>${STATUS[k]}</button>`).join('')}</div>`}
      <section class="card pay-card ${o.paid ? 'ok' : ''}">
        <button class="pay-toggle" data-act="paid">${ic(o.paid ? 'check' : 'wallet')}<span>${o.paid ? 'Оплачено' : 'Не оплачено — нажмите, когда деньги придут'}</span></button>
        <label class="fld"><span>Способ оплаты</span><select data-o="pay">${opt(pays, o.pay)}</select></label>
      </section>
      <section class="card"><h3>Покупатель</h3>
        <label class="fld"><span>Откуда клиент</span><select data-o="source">${opt(linesOf(S.set.sources), o.source)}</select></label>
        <div class="who"><b>${esc(who(o))}</b>${o.insta ? `<span>@${esc(o.insta)}</span>` : ''}${o.phone ? `<span>${esc(phoneRu(o.phone))}</span>` : ''}${o.city || o.address ? `<span>${esc([o.city, o.address].filter(Boolean).join(', '))}</span>` : ''}</div>
        <div class="acts">
          ${wa ? `<a class="btn" href="https://wa.me/${wa}?text=${encodeURIComponent(clientMsg(o))}" target="_blank" rel="noopener">${ic('chat')} WhatsApp</a><a class="btn" href="tel:+${wa}">${ic('phone')} Позвонить</a>` : ''}
          ${o.insta ? `<a class="btn" href="https://ig.me/m/${encodeURIComponent(o.insta)}" target="_blank" rel="noopener">${ic('insta')} Direct</a>` : ''}
          <button class="btn primary" data-act="rcpt">${ic('image')} Чек картинкой</button>
          <button class="btn" data-act="msg">${ic('copy')} Текст для клиента</button>
          ${o.client_id ? `<a class="btn ghost" href="#/c/${o.client_id}">${ic('users')} Карточка клиента</a>` : ''}
        </div></section>
      <section class="card"><h3>Товары</h3>
        <div class="oitems">${o.items.map((i) => `<div class="oi"><a href="#/p/${i.product_id}">${thumb(S.pmap.get(i.product_id) || { name: i.name })}</a><span><b>${esc(i.name)}</b><small>${esc(vlabel(i))}</small></span><span class="num">${i.qty} × ${money(i.price)}</span></div>`).join('')}</div>
        <div class="sums">
          <div><span>Товары</span><b>${money(sub)}</b></div>
          ${o.discount ? `<div><span>Скидка</span><b>−${money(o.discount)}</b></div>` : ''}
          ${o.ship_fee ? `<div><span>Доставка</span><b>${money(o.ship_fee)}</b></div>` : ''}
          <div class="big"><span>Итого</span><b>${money(orderTotal(o))}</b></div>
          <div class="muted"><span>Себестоимость</span><b>${money(o.cost)}</b></div>
          <div><span>Прибыль</span><b class="${o.goods - o.cost < 0 ? 'neg' : 'pos'}">${money(o.goods - o.cost)}</b></div>
        </div></section>
      <section class="card"><h3>Доставка</h3><form class="form" data-s="of">
        <div class="grid2"><label class="fld"><span>Способ</span><select name="ship">${opt(ships, o.ship)}</select></label>
          <label class="fld"><span>Доставка, платит клиент</span><input name="ship_fee" inputmode="decimal" value="${inNum(o.ship_fee || '')}" placeholder="0"></label></div>
        <label class="fld"><span>Трек-номер / накладная</span><input name="track" value="${esc(o.track)}" maxlength="80"></label>
        <div class="grid2"><label class="fld"><span>Город</span><input name="city" value="${esc(o.city)}" maxlength="60"></label>
          <label class="fld"><span>Адрес</span><input name="address" value="${esc(o.address)}" maxlength="200"></label></div>
        <label class="fld"><span>Комментарий</span><textarea name="note" rows="2" maxlength="1000">${esc(o.note)}</textarea></label>
        <button class="btn primary" data-act="osave">Сохранить</button></form></section>
      <div class="danger-zone">
        ${dead ? `<button class="btn" data-act="revive">Восстановить заказ</button>` : `
          <button class="btn ghost" data-act="cancel">${ic('x')} Отменить заказ</button>
          <button class="btn ghost" data-act="ret">${ic('in')} Оформить возврат</button>`}
        <button class="btn ghost danger-t" data-act="odel">${ic('trash')} Удалить</button>
      </div>`;
    const upd = (b, body, msg) => run(b, async () => {
      try { await api('orders/' + o.id, body); } catch (e) {
        if (e.status === 409 && e.data?.short) {
          if (await ask(`${e.message}. Всё равно восстановить? Остаток уйдёт в минус.`, 'Восстановить')) { await api('orders/' + o.id, { ...body, allow_minus: true }); } else return;
        } else throw e;
      }
      S.orders = null; if ('status' in body) await loadProducts();
      toast(msg); render();
    });
    view.onclick = (e) => { const s = e.target.closest('[data-st]'); if (s && s.dataset.st !== o.status) upd(s, { status: s.dataset.st }, `Статус: ${STATUS[s.dataset.st]}`); };
    view.onchange = (e) => { const k = e.target.dataset.o; if (k === 'pay' || k === 'source') upd(null, { [k]: e.target.value }, 'Сохранено'); };
    Object.assign(S.acts, {
      paid: (b) => upd(b, { paid: !o.paid }, o.paid ? 'Отмечено: не оплачено' : 'Оплата получена'),
      rcpt: (b) => run(b, async () => offerImage(await receiptImage(o), 'Чек для клиента', `Отправьте клиенту в WhatsApp или Direct.${!o.paid && !S.set.pay_info ? ' Чтобы в чеке было «Куда оплатить», впишите реквизиты в Настройках.' : ''}`)),
      msg: () => { const el = sheet('Текст для клиента', `<textarea class="ig-text" rows="10">${esc(clientMsg(o))}</textarea><button class="btn primary wide" data-s="c">${ic('copy')} Скопировать</button>`); $('[data-s=c]', el).onclick = () => copy($('textarea', el).value); },
      osave: (b) => { const f = $('[data-s=of]', view); upd(b, { ship: f.ship.value, ship_fee: f.ship_fee.value, track: f.track.value, city: f.city.value, address: f.address.value, note: f.note.value }, 'Сохранено'); },
      cancel: async (b) => { if (await ask('Отменить заказ? Товар вернётся на склад.', 'Отменить заказ', true)) upd(b, { status: 'cancel' }, 'Заказ отменён, товар на складе'); },
      ret: async (b) => { if (await ask('Покупатель вернул товар? Он вернётся на склад, деньги уйдут из выручки.', 'Оформить возврат', true)) upd(b, { status: 'return' }, 'Возврат оформлен'); },
      revive: (b) => upd(b, { status: 'new' }, 'Заказ восстановлен'),
      odel: async (b) => {
        if (!await ask(`Удалить заказ №${o.id} совсем?${dead ? '' : ' Товар вернётся на склад.'}`, 'Удалить', true)) return;
        await run(b, async () => { await api('orders/' + o.id, null, 'DELETE'); S.orders = null; await loadProducts(); toast('Заказ удалён'); location.hash = '#/orders'; });
      },
    });
  }

  // ---------- клиенты ----------
  async function clientsView(view, _, alive) {
    top('Клиенты');
    S.clients = (await api('clients')).clients;
    if (!alive()) return;
    view.innerHTML = `<div class="toolbar"><label class="search">${ic('search')}<input type="search" data-f="cq" placeholder="Имя, телефон, @инстаграм, город" value="${esc(S.f.cq)}"></label>
      <button class="btn ghost sm" data-act="ccsv">${ic('download')} Excel</button></div>
      <p class="muted small">Клиенты добавляются сами, когда вы оформляете продажу с именем, телефоном или Instagram.</p><div class="clist"></div>`;
    const draw = () => {
      const q = S.f.cq.trim().toLowerCase(), qd = q.replace(/\D/g, '');
      const list = S.clients.filter((c) => !q || `${c.name} @${c.insta} ${c.city}`.toLowerCase().includes(q) || (qd.length >= 3 && c.phone.includes(qd)));
      $('.clist', view).innerHTML = list.length ? list.map((c) => `<a class="crow" href="#/c/${c.id}"><span class="av">${initials(c.name || c.insta || '?')}</span>
        <span class="cr-b"><b>${esc(c.name || (c.insta && '@' + c.insta) || phoneRu(c.phone))}</b><small>${esc([c.insta && c.name && '@' + c.insta, phoneRu(c.phone), c.city].filter(Boolean).join(' · '))}</small></span>
        <span class="cr-s"><b>${money(c.spent)}</b><small>${c.n} ${plural(c.n, 'заказ', 'заказа', 'заказов')}${c.last ? ' · ' + dayRu(c.last) : ''}</small></span></a>`).join('')
        : `<div class="empty">${ic('users')}<p>${S.clients.length ? 'Ничего не найдено' : 'Клиентов пока нет'}</p></div>`;
    };
    draw();
    view.oninput = (e) => { if (e.target.dataset.f === 'cq') { S.f.cq = e.target.value; draw(); } };
    S.acts.ccsv = () => csv(`клиенты-${today()}.csv`, [['Имя', 'Телефон', 'Instagram', 'Город', 'Адрес', 'Заказов', 'Потратил', 'Последний заказ', 'Заметка'],
      ...S.clients.map((c) => [c.name, c.phone ? '+' + c.phone : '', c.insta ? '@' + c.insta : '', c.city, c.address, c.n, c.spent, c.last || '', c.note])]);
  }
  async function clientView(view, id, alive) {
    if (!S.clients) S.clients = (await api('clients')).clients;
    const c = S.clients.find((x) => x.id === id);
    const os = c ? (await api('orders?client=' + id)).orders : [];
    if (!alive()) return;
    if (!c) { top('Клиент', '', '#/clients'); view.innerHTML = '<div class="empty"><p>Клиент не найден</p></div>'; return; }
    top(c.name || (c.insta && '@' + c.insta) || phoneRu(c.phone), '', '#/clients');
    const wa = waNum(c.phone);
    view.innerHTML = `
      <div class="mini">
        <div><span>Заказов</span><b>${c.n}</b></div><div><span>Потратил</span><b>${money(c.spent)}</b></div>
        <div><span>Средний чек</span><b>${money(c.n ? c.spent / c.n : 0)}</b></div><div><span>Последний заказ</span><b>${c.last ? dayRu(c.last) : '—'}</b></div></div>
      <div class="acts">${wa ? `<a class="btn" href="https://wa.me/${wa}" target="_blank" rel="noopener">${ic('chat')} WhatsApp</a><a class="btn" href="tel:+${wa}">${ic('phone')} Позвонить</a>` : ''}
        ${c.insta ? `<a class="btn" href="https://instagram.com/${encodeURIComponent(c.insta)}" target="_blank" rel="noopener">${ic('insta')} Профиль</a>` : ''}
        <button class="btn primary" data-act="sellto">${ic('bag')} Новая продажа</button></div>
      <section class="card"><h3>Данные</h3><form class="form" data-s="cf">
        <div class="grid2"><label class="fld"><span>Имя</span><input name="name" value="${esc(c.name)}" maxlength="80"></label>
          <label class="fld"><span>Телефон</span><input name="phone" value="${esc(phoneRu(c.phone))}" inputmode="tel" maxlength="20"></label></div>
        <div class="grid2"><label class="fld"><span>Instagram</span><input name="insta" value="${c.insta ? '@' + esc(c.insta) : ''}" maxlength="60"></label>
          <label class="fld"><span>Город</span><input name="city" value="${esc(c.city)}" maxlength="60"></label></div>
        <label class="fld"><span>Адрес</span><input name="address" value="${esc(c.address)}" maxlength="200"></label>
        <div class="fld"><span>День рождения</span><div class="bd-sel"><select name="bd_d" aria-label="День"><option value="">день</option>${Array.from({ length: 31 }, (_, i) => `<option value="${pad(i + 1)}"${c.birthday && +c.birthday.slice(3) === i + 1 ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>
          <select name="bd_m" aria-label="Месяц"><option value="">месяц</option>${MON_G.map((m, i) => `<option value="${pad(i + 1)}"${c.birthday && +c.birthday.slice(0, 2) === i + 1 ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
          <small class="muted">В день рождения Склад напомнит поздравить и подготовит сообщение со скидкой.</small></div>
        <label class="fld"><span>Заметка</span><textarea name="note" rows="2" maxlength="1000" placeholder="Размер, любимые цвета, особенности">${esc(c.note)}</textarea></label>
        <button class="btn primary" data-act="csave">Сохранить</button></form></section>
      <section class="card"><h3>Заказы</h3>${os.length ? os.map(orderCard).join('') : '<p class="muted">Заказов нет</p>'}</section>
      <div class="danger-zone"><button class="btn ghost danger-t" data-act="cdel">${ic('trash')} Удалить клиента</button></div>`;
    Object.assign(S.acts, {
      csave: (b) => run(b, async () => {
        const f = $('[data-s=cf]', view);
        if (!!f.bd_d.value !== !!f.bd_m.value) throw new Error('Выберите и день, и месяц рождения');
        await api('clients/' + id, { name: f.name.value, phone: f.phone.value, insta: f.insta.value, city: f.city.value, address: f.address.value, note: f.note.value, birthday: f.bd_d.value ? `${f.bd_m.value}-${f.bd_d.value}` : '' });
        S.clients = null; S.orders = null; toast('Сохранено'); render();
      }),
      sellto: () => { S.draft.client = { id: c.id, name: c.name, phone: phoneRu(c.phone), insta: c.insta ? '@' + c.insta : '', city: c.city, address: c.address }; saveDraft(); location.hash = '#/sell'; },
      cdel: async (b) => {
        if (!await ask('Удалить клиента? Его заказы останутся.', 'Удалить', true)) return;
        await run(b, async () => { await api('clients/' + id, null, 'DELETE'); S.clients = null; toast('Клиент удалён'); location.hash = '#/clients'; });
      },
    });
  }

  // ---------- отчёты ----------
  function period(k) {
    const t = today();
    if (k === 'today') return [t, t];
    if (k === 'week') return [addDays(t, -6), t];
    if (k === 'prev') { const d = new Date(t.slice(0, 8) + '01T12:00:00'); d.setDate(0); const e = isoDay(d); return [e.slice(0, 8) + '01', e]; }
    if (k === 'year') return [t.slice(0, 4) + '-01-01', t];
    if (k === 'custom') { const a = S.f.rfrom || t.slice(0, 8) + '01', b = S.f.rto || t; return a <= b ? [a, b] : [b, a]; }
    return [t.slice(0, 8) + '01', t];
  }
  async function reportView(view, _, alive) {
    top('Отчёты', `<button class="btn ghost sm" data-act="sumimg" title="Итоги картинкой">${ic('image')}<span>Итоги картинкой</span></button>`);
    const [from, to] = period(S.f.rper);
    const d = await api(`report?from=${from}&to=${to}`);
    if (!alive()) return;
    const k = d.kpi, net = k.profit - k.exp;
    const P = [['today', 'Сегодня'], ['week', '7 дней'], ['month', 'Этот месяц'], ['prev', 'Прошлый месяц'], ['year', 'Год'], ['custom', 'Свой период']];
    const tile = (l, v, s, cls = '') => `<div class="tile ${cls}"><div class="tile-l">${l}</div><div class="tile-v">${v}</div>${s ? `<div class="tile-s">${s}</div>` : ''}</div>`;
    const tbl = (head, rows) => (rows.length ? `<div class="tbl-wrap"><table class="rep"><thead><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">Нет данных за период</p>');
    const since30 = addDays(today(), -30), old = Date.now() - 30 * 864e5;
    const stale = S.products.filter((p) => !p.archived && p.qty > 0 && (p.last_sale ? p.last_sale < since30 : p.created < old)).sort((a, b) => b.qty * b.cost - a.qty * a.cost);
    const dead = Object.fromEntries(d.dead.map((x) => [x.status, x]));
    view.innerHTML = `
      <div class="chips">${P.map(([key, t]) => `<button class="chip${S.f.rper === key ? ' on' : ''}" data-per="${key}">${t}</button>`).join('')}</div>
      ${S.f.rper === 'custom' ? `<div class="grid2 narrow"><label class="fld"><span>С</span><input type="date" data-r="rfrom" value="${from}"></label><label class="fld"><span>По</span><input type="date" data-r="rto" value="${to}"></label></div>` : ''}
      <p class="muted small">${dayRu(from)}${from !== to ? ' — ' + dayRu(to) : ''}</p>
      <div class="tiles">
        ${tile('Выручка', money(k.goods), `${k.n} ${plural(k.n, 'заказ', 'заказа', 'заказов')} · ${k.units} шт`, 'accent')}
        ${tile('Прибыль с товаров', money(k.profit), `себестоимость ${money(k.cost)} · маржа ${pct(k.profit, k.goods)}%`)}
        ${tile('Расходы', money(k.exp), '<a href="#/expenses" class="link">реклама, аренда и др.</a>')}
        ${tile('Чистая прибыль', money(net), 'прибыль минус расходы', net < 0 ? 'neg' : 'pos')}
        ${tile('Средний чек', money(k.n ? k.goods / k.n : 0), k.ship ? `доставка от клиентов: ${money(k.ship)}` : '')}
        ${tile('Не оплачено', money(k.unpaid), `отмены: ${dead.cancel?.n || 0} · возвраты: ${dead.return?.n || 0}${dead.return ? ' на ' + money(dead.return.sum) : ''}`)}
      </div>
      <section class="card"><h3>Выручка ${(new Date(to) - new Date(from)) / 864e5 + 1 > 62 ? 'по месяцам' : 'по дням'}</h3>${barsChart(d.series, from, to)}</section>
      <section class="card"><h3>Что продаётся лучше всего</h3>${tbl(['Товар', 'Продано', `Выручка, ${esc(cur())}`, 'Прибыль'], d.top.map((r) => [`<a href="#/p/${r.product_id}">${esc(r.name)}</a>`, `${r.qty} шт`, num(r.rev), `<span class="${r.profit < 0 ? 'neg' : ''}">${num(r.profit)}</span>`]))}</section>
      <div class="two">
        <section class="card"><h3>По категориям</h3>${tbl(['Категория', 'Шт', `Выручка, ${esc(cur())}`, 'Прибыль'], d.cats.map((r) => [esc(r.category || 'Без категории'), r.qty, num(r.rev), num(r.profit)]))}</section>
        <section class="card"><h3>Способы оплаты</h3>${tbl(['Оплата', 'Заказов', 'Сумма'], d.pays.map((r) => [esc(r.pay || 'Не указано'), r.n, money(r.sum)]))}</section>
        <section class="card"><h3>Доставка</h3>${tbl(['Способ', 'Заказов'], d.ships.map((r) => [esc(r.ship || 'Не указано'), r.n]))}</section>
        <section class="card"><h3>Расходы по статьям</h3>${tbl(['Статья', 'Сумма'], d.exp_cats.map((r) => [esc(r.category), money(r.s)]))}</section>
      </div>
      ${sourcesCard(d)}
      <section class="card" id="btime"><h3>Когда покупают</h3><p class="muted">Загрузка…</p></section>
      <section class="card"><h3>Склад сейчас</h3><div class="mini">
        <div><span>Штук на складе</span><b>${num(d.stock.units)}</b></div><div><span>По себестоимости</span><b>${money(d.stock.cost)}</b></div>
        <div><span>По цене продажи</span><b>${money(d.stock.price)}</b></div><div><span>Будущая прибыль</span><b class="pos">${money(d.stock.price - d.stock.cost)}</b></div></div></section>
      <section class="card"><h3>Залежались — не продаются 30+ дней</h3>
        ${stale.length ? `<p class="muted small">В них заморожено ${money(stale.reduce((a, p) => a + p.qty * p.cost, 0))}. Сделайте скидку, Reels или подборку в сторис.</p>${tbl(['Товар', 'Шт', `Заморожено, ${esc(cur())}`, 'Продажа'], stale.slice(0, 20).map((p) => [`<a href="#/p/${p.id}">${esc(p.name)}</a>`, p.qty, num(p.qty * p.cost), p.last_sale ? dayRu(p.last_sale) : 'не было']))}` : '<p class="muted">Таких товаров нет 👍</p>'}</section>
      <div class="acts"><button class="btn primary" data-act="sumimg">${ic('image')} Итоги картинкой</button><button class="btn ghost" data-act="ocsv">${ic('download')} Продажи за период в Excel</button></div>`;
    S.acts.sumimg = (b) => run(b, async () => offerImage(await summaryImage(d, from, to), 'Итоги картинкой', IMG_HINT));
    wireCharts(view);
    bestTimeCard($('#btime', view));
    view.onclick = (e) => { const c = e.target.closest('[data-per]'); if (c) { S.f.rper = c.dataset.per; render(); } };
    view.onchange = (e) => { if (e.target.dataset.r) { S.f[e.target.dataset.r] = e.target.value; render(); } };
    S.acts.ocsv = (b) => run(b, async () => {
      const { orders } = await api(`orders?from=${from}&to=${to}&limit=20000`);
      const rows = [['№', 'Дата', 'Статус', 'Оплачен', 'Оплата', 'Покупатель', 'Телефон', 'Instagram', 'Город', 'Доставка', 'Откуда клиент', 'Товар', 'Размер', 'Цвет', 'Кол-во', 'Цена', 'Себестоимость', 'Скидка заказа', 'Доставка (клиент)', 'Сумма заказа', 'Прибыль заказа']];
      for (const o of orders.slice().reverse()) o.items.forEach((i, n) => rows.push([o.id, o.day, STATUS[o.status], o.paid ? 'да' : 'нет', o.pay, o.name, o.phone ? '+' + o.phone : '', o.insta ? '@' + o.insta : '', o.city, o.ship, o.source, i.name, i.size, i.color, i.qty, i.price, i.cost,
        n ? '' : o.discount, n ? '' : o.ship_fee, n ? '' : orderTotal(o), n ? '' : Math.round((o.goods - o.cost) * 100) / 100]));
      csv(`продажи-${from}-${to}.csv`, rows);
    });
  }

  // ---------- расходы ----------
  function expenseForm(after) {
    const cats = linesOf(S.set.exp_cats);
    const el = sheet('Новый расход', `<form class="form" novalidate>
      <div class="chips">${cats.map((c, i) => `<button type="button" class="chip${i === 0 ? ' on' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="grid2"><label class="fld"><span>Сумма</span><input name="amount" inputmode="decimal" required placeholder="0"></label>
        <label class="fld"><span>Дата</span><input type="date" name="day" value="${today()}" max="${today()}"></label></div>
      <label class="fld"><span>Комментарий</span><input name="note" maxlength="300" placeholder="Например, таргет на неделю"></label>
      <button class="btn primary wide" data-s="save">Сохранить</button></form>`);
    let cat = cats[0] || 'Прочее';
    const f = $('form', el);
    el.addEventListener('click', (e) => { const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; $$('[data-cat]', el).forEach((x) => x.classList.toggle('on', x === c)); } });
    f.onsubmit = (e) => e.preventDefault();
    $('[data-s=save]', el).onclick = (e) => {
      const a = parseNum(f.amount.value);
      if (!a || Number.isNaN(a) || a <= 0) { toast('Введите сумму', true); f.amount.focus(); return; }
      run(e.currentTarget, async () => {
        await api('expenses', { amount: a, day: f.day.value, category: cat, note: f.note.value });
        el.close(); toast('Расход записан');
        if (after) after(); else render();
      });
    };
    setTimeout(() => f.amount.focus(), 250);
  }
  async function expensesView(view, _, alive) {
    top('Расходы', `<button class="btn primary sm" data-act="exp">${ic('plus')}<span>Расход</span></button>`);
    const m = S.f.em;
    const { expenses: list } = await api(`expenses?from=${m}-01&to=${m}-31`);
    if (!alive()) return;
    const total = list.reduce((a, x) => a + x.amount, 0);
    const shift = (k) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
    view.innerHTML = `<div class="month-nav"><button class="icon-btn" data-m="-1" aria-label="Предыдущий месяц">${ic('left')}</button><b>${ymName(m)}</b>
        <button class="icon-btn" data-m="1" aria-label="Следующий месяц" ${m >= today().slice(0, 7) ? 'disabled' : ''}>${ic('right')}</button></div>
      <div class="tiles"><div class="tile accent"><div class="tile-l">Расходы за месяц</div><div class="tile-v">${money(total)}</div></div></div>
      <p class="muted small">Записывайте рекламу в Instagram, аренду, упаковку, доставку за свой счёт — тогда отчёт покажет настоящую чистую прибыль.</p>
      <section class="card">${list.length ? list.map((x) => `<div class="exp"><span class="exp-b"><b>${esc(x.category)}</b><small>${dayRu(x.day)}${x.note ? ' · ' + esc(x.note) : ''}</small></span><b>${money(x.amount)}</b>
        <button class="icon-btn" data-del="${x.id}" aria-label="Удалить">${ic('trash')}</button></div>`).join('') : '<p class="muted">В этом месяце расходов нет</p>'}</section>`;
    view.onclick = async (e) => {
      const b = e.target.closest('[data-m]');
      if (b) { S.f.em = shift(+b.dataset.m); render(); return; }
      const d = e.target.closest('[data-del]');
      if (d && await ask('Удалить этот расход?', 'Удалить', true)) run(d, async () => { await api('expenses/' + d.dataset.del, null, 'DELETE'); toast('Удалено'); render(); });
    };
  }

  // ---------- настройки ----------
  function settingsView(view) {
    top('Настройки');
    const s = S.set;
    view.innerHTML = `
      <section class="card"><h3>Магазин</h3><form class="form" data-s="sf">
        <label class="fld"><span>Название магазина</span><input name="name" value="${esc(s.name)}" maxlength="80"></label>
        <div class="grid2"><label class="fld"><span>Instagram</span><input name="insta" value="${s.insta ? '@' + esc(s.insta) : ''}" maxlength="60"></label>
          <label class="fld"><span>WhatsApp для заказов</span><input name="wa" value="${esc(s.wa)}" inputmode="tel" maxlength="30"></label></div>
        <div class="grid2"><label class="fld"><span>Валюта</span><input name="currency" value="${esc(s.currency)}" maxlength="12"></label>
          <label class="fld"><span>«Заканчивается», когда осталось</span><input name="low" value="${esc(s.low)}" inputmode="numeric"></label></div>
        <label class="fld"><span>Реквизиты для оплаты</span><textarea name="pay_info" rows="2" maxlength="300" placeholder="Например: MBank 0700 123 456 (Айгуль К.)">${esc(s.pay_info || '')}</textarea><small class="muted">Попадут в чек и текст для клиента, если заказ ещё не оплачен.</small></label>
        <label class="fld"><span>Размеры для быстрого выбора (через пробел)</span><input name="sizes" value="${esc(s.sizes)}" maxlength="400"><small class="muted">Например: 42 44 46 48 50 или S M L XL</small></label>
        <div class="grid3">
          <label class="fld"><span>Способы оплаты</span><textarea name="pays" rows="5">${esc(s.pays)}</textarea></label>
          <label class="fld"><span>Способы доставки</span><textarea name="ships" rows="5">${esc(s.ships)}</textarea></label>
          <label class="fld"><span>Статьи расходов</span><textarea name="exp_cats" rows="5">${esc(s.exp_cats)}</textarea></label>
          <label class="fld"><span>Откуда приходят клиенты</span><textarea name="sources" rows="5">${esc(s.sources || '')}</textarea></label>
        </div><small class="muted">Каждый вариант — с новой строки.</small>
        <button class="btn primary" data-act="ssave">Сохранить</button></form></section>
      <section class="card"><h3>Выгрузка в Excel</h3><div class="acts">
        <button class="btn" data-act="csvp">${ic('download')} Товары и остатки</button>
        <button class="btn" data-act="csvo">${ic('download')} Все продажи</button>
        <a class="btn" href="#/clients">${ic('users')} Клиенты — на их странице</a></div></section>
      ${LOCAL ? `
      <section class="card"><h3>Код для входа</h3><div id="sec"><p class="muted">…</p></div></section>
      <section class="card"><h3>Цифра на значке</h3><div id="badge-set"></div></section>
      <section class="card"><h3>Копия данных</h3>
        <p class="muted">Все товары, продажи, клиенты и фото хранятся <b>только в этом телефоне</b>. Раз в неделю сохраняйте копию — отправьте файл себе в Telegram или сохраните в «Файлы». Если телефон потеряется или сломается, копию можно загрузить на новом телефоне.</p>
        <p>Последняя копия: <b>${lastBackup() ? new Date(lastBackup()).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'ещё не сохраняли'}</b></p>
        <div class="acts"><button class="btn primary" data-act="bk">${ic('download')} Сохранить копию</button>
          <label class="btn">${ic('out')} Загрузить копию<input type="file" accept=".json,application/json" data-s="restore" hidden></label></div></section>
      <section class="card"><h3>Установка на телефон</h3>${STANDALONE ? '<p class="muted">Склад установлен и работает без интернета.</p>' : installSteps()}</section>
      <section class="card"><h3>Начать с чистого листа</h3><p class="muted small">Удалит все товары, продажи, клиентов и расходы из этого телефона. Сначала сохраните копию.</p>
        <button class="btn ghost danger-t" data-act="wipe">${ic('trash')} Удалить все данные</button></section>` : `
      <section class="card"><h3>Пароль</h3><form class="form" data-s="pf">
        <div class="grid2"><label class="fld"><span>Текущий пароль</span><input type="password" name="old" autocomplete="current-password"></label>
          <label class="fld"><span>Новый пароль</span><input type="password" name="new" autocomplete="new-password" placeholder="от 8 символов, латиница"></label></div>
        <button class="btn" data-act="psave">Сменить пароль</button></form></section>
      <section class="card"><h3>На телефон</h3><p class="muted">Откройте эту страницу в Chrome на телефоне → меню ⋮ → «Добавить на главный экран». На iPhone: Safari → «Поделиться» → «На экран Домой». Приложение будет открываться как обычное.</p></section>
      <div class="danger-zone"><button class="btn ghost" data-act="logout">${ic('logout')} Выйти</button></div>`}`;
    view.onchange = (e) => { if (e.target.dataset.s === 'restore') { restoreBackup(e.target.files[0]); e.target.value = ''; } };
    if ($('#sec', view)) securityCard($('#sec', view));
    if ($('#badge-set', view)) badgeCard($('#badge-set', view));
    Object.assign(S.acts, {
      ssave: (b) => run(b, async () => {
        const f = $('[data-s=sf]', view), body = {};
        for (const k of ['name', 'insta', 'wa', 'currency', 'low', 'sizes', 'pays', 'ships', 'exp_cats', 'sources', 'pay_info']) body[k] = f[k].value;
        S.set = (await api('settings', body)).settings; toast('Сохранено'); render();
      }),
      psave: (b) => run(b, async () => {
        const f = $('[data-s=pf]', view);
        const d = await api('password', { old: f.old.value, new: f.new.value });
        S.token = d.token; try { localStorage.setItem('sk_token', d.token); } catch { /* */ }
        f.reset(); toast('Пароль изменён');
      }),
      csvp: () => exportProducts(),
      bk: (b) => makeBackup(b),
      wipe: async (b) => {
        if (!await ask('Удалить ВСЕ данные из этого телефона? Товары, продажи, клиенты, расходы и фото пропадут.', 'Удалить всё', true)) return;
        if (!await ask('Точно? Без сохранённой копии вернуть данные будет невозможно.', 'Да, удалить', true)) return;
        await run(b, async () => { await (await localApi()).wipe(); S.products = null; S.set = null; S.orders = null; S.clients = null; lsSet('sk_bk', ''); toast('Все данные удалены'); location.hash = '#/'; render(); });
      },
      csvo: (b) => run(b, async () => { S.f.rper = 'custom'; S.f.rfrom = '2000-01-01'; S.f.rto = today(); location.hash = '#/report'; toast('Нажмите «Продажи за период в Excel» внизу'); }),
      logout: () => logout(),
    });
  }
  function moreView(view) {
    top('Ещё');
    const L = [['clients', 'users', 'Клиенты', 'кто покупает и сколько'], ['waits', 'clock', 'Ждут товар', 'кто ждёт размер — напомнить после прихода'], ['restock', 'cart', 'Закупка', 'что и сколько докупить'], ['reach', 'heart', 'Вернуть клиентов', 'давно не покупали, дни рождения'], ['calc', 'calc', 'Калькулятор закупки', 'юани и карго → себестоимость и цена'], ['ach', 'trophy', 'Достижения', 'рекорды, серии, салют за успехи'], ['report', 'chart', 'Отчёты', 'выручка, прибыль, итоги картинкой'], ['expenses', 'wallet', 'Расходы', 'реклама, аренда, упаковка'], ['settings', 'gear', 'Настройки', 'магазин, оплата, доставка, пароль']];
    view.innerHTML = `<div class="more">${L.map(([h, i, t, s]) => `<a href="#/${h}" class="more-a">${ic(i)}<span><b>${t}</b><small>${s}</small></span>${ic('right')}</a>`).join('')}</div>`;
  }

  // ---------- скидка ----------
  const disc = (p) => (p.old_price > p.price && p.price > 0 ? Math.round((1 - p.price / p.old_price) * 100) : 0);
  const priceTxt = (p) => (disc(p) ? `${money(p.price)} вместо ${money(p.old_price)}` : money(p.price));

  // ---------- картинки: сторис, подборка, итоги ----------
  const FONT = 'Manrope, system-ui, -apple-system, sans-serif';
  const GRAD = ['#ec4f86', '#b9378f', '#6b3fd4'];
  const IMG_HINT = IOS ? 'Нажмите «Отправить» → «Сохранить изображение» или сразу выберите Instagram / WhatsApp.' : 'Нажмите «Отправить» и выберите Instagram, WhatsApp или «Сохранить».';
  async function fontsReady() {
    try { await Promise.all(['600', '800'].map((w) => document.fonts.load(`${w} 40px Manrope`, 'Аа12'))); } catch { /* будет системный шрифт */ }
  }
  const loadImg = (url) => new Promise((res) => {
    if (!url) { res(null); return; }
    const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url;
  });
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  function rr(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  const grad = (g, x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, GRAD[0]); gr.addColorStop(0.48, GRAD[1]); gr.addColorStop(1, GRAD[2]); return gr; };
  function photo(g, img, x, y, w, h, r, name) {
    g.save(); rr(g, x, y, w, h, r); g.clip();
    if (img) {
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      g.drawImage(img, x + (w - iw) / 2, y + (h - ih) * 0.4, iw, ih);
    } else {
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#fde9f1'); gr.addColorStop(1, '#efe8fd');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = GRAD[1]; g.font = `800 ${Math.round(Math.min(w, h) / 4)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(name || '?').trim().slice(0, 2).toUpperCase(), x + w / 2, y + h / 2);
      g.textBaseline = 'alphabetic';
    }
    g.restore();
  }
  // перенос по словам: не больше max строк, лишнее — многоточием
  function wrap(g, text, maxW, max) {
    const out = [];
    let line = '';
    for (const w of String(text || '').split(/\s+/).filter(Boolean)) {
      const t = line ? line + ' ' + w : w;
      if (!line || g.measureText(t).width <= maxW) line = t; else { out.push(line); line = w; }
    }
    if (line) out.push(line);
    if (out.length > max) { out.length = max; out[max - 1] += '…'; }
    return out.map((l) => { while (g.measureText(l).width > maxW && l.length > 2) l = l.slice(0, -2) + '…'; return l; });
  }
  // уменьшает шрифт, пока текст не влезет в ширину; оставляет шрифт выставленным
  function fit(g, text, maxW, size, weight = 800, min = 20) {
    let s = size;
    g.font = `${weight} ${s}px ${FONT}`;
    while (s > min && g.measureText(text).width > maxW) { s -= 2; g.font = `${weight} ${s}px ${FONT}`; }
    return s;
  }
  // цена + зачёркнутая старая цена
  function drawPrice(g, p, x, y, size, align, color) {
    const main = money(p.price), old = disc(p) ? num(p.old_price) : '', os = Math.round(size * 0.55), gap = size * 0.3;
    g.font = `800 ${size}px ${FONT}`; const w1 = g.measureText(main).width;
    g.font = `600 ${os}px ${FONT}`; const w2 = old ? g.measureText(old).width : 0;
    const x0 = align === 'center' ? x - (w1 + (old ? gap + w2 : 0)) / 2 : x;
    g.textAlign = 'left';
    g.font = `800 ${size}px ${FONT}`; g.fillStyle = color; g.fillText(main, x0, y);
    if (old) {
      const ox = x0 + w1 + gap;
      g.font = `600 ${os}px ${FONT}`; g.fillStyle = '#9a8f88'; g.fillText(old, ox, y);
      g.fillRect(ox - 3, y - os * 0.34, w2 + 6, Math.max(2, Math.round(os / 12)));
    }
  }
  function saleBadge(g, d, right, top, size) {
    g.font = `800 ${size}px ${FONT}`;
    const t = `−${d}%`, h = Math.round(size * 1.6), w = g.measureText(t).width + size;
    g.fillStyle = '#ffd84d'; rr(g, right - w, top, w, h, h / 2); g.fill();
    g.fillStyle = '#1f1b17'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, right - w / 2, top + h / 2 + 1); g.textBaseline = 'alphabetic';
  }
  const toFile = (c, name) => new Promise((res, rej) => c.toBlob((b) => (b ? res(new File([b], name, { type: 'image/jpeg' })) : rej(new Error('Не удалось сделать картинку'))), 'image/jpeg', 0.92));
  // окно с готовой картинкой и кнопкой «Отправить» (на телефоне — прямо по нажатию)
  function offerImage(file, title, hint = '', extra = '') {
    const url = URL.createObjectURL(file);
    const el = sheet(title, `<img class="shot" src="${url}" alt="${esc(title)}">${hint ? `<p class="muted small">${hint}</p>` : ''}
      <button class="btn primary wide" data-s="go">${ic('out')} ${navigator.canShare ? 'Отправить или сохранить' : 'Скачать картинку'}</button>${extra}`, { wide: true });
    el.onclose = () => setTimeout(() => URL.revokeObjectURL(url), 2000);
    $('[data-s=go]', el).onclick = () => shareFile(file);
    return el;
  }

  // сторис 1080×1920: фото, название, цена (со скидкой), размеры в наличии, куда писать
  async function storyImage(p) {
    await fontsReady();
    const W = 1080, H = 1920, [c, g] = canvas(W, H);
    g.fillStyle = grad(g, 0, 0, W, H); g.fillRect(0, 0, W, H);
    const glow = (x, y, r, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
    glow(W * 0.85, 300, 560, 0.24); glow(120, H * 0.82, 640, 0.15);
    // название магазина — ниже верхней полоски Instagram
    const shop = S.set.name || 'Склад';
    g.textAlign = 'center'; g.fillStyle = '#fff'; fit(g, shop, W - 180, 52); g.fillText(shop, W / 2, 252);
    if (S.set.insta) { g.font = `600 32px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.82)'; g.fillText('@' + S.set.insta, W / 2, 298); }
    // нижняя карточка
    const ins = inStockSizes(p), sizes = uniq(ins.map((v) => v.size).filter(Boolean)), colors = uniq(ins.map((v) => v.color).filter(Boolean));
    let chips = (sizes.length ? sizes : colors).slice(0, 8);
    g.font = `800 56px ${FONT}`; const nl = wrap(g, p.name, 800, 2);
    const wa = waNum(S.set.wa), foot = wa ? `Заказ в WhatsApp: ${phoneRu(wa)}` : 'Заказ — пишите в Direct';
    g.font = `600 38px ${FONT}`;
    const cw = (t) => g.measureText(t).width + 44;
    while (chips.length && chips.reduce((a, t) => a + cw(t) + 14, -14) > 800) chips = chips.slice(0, -1);
    const ph = 46 + nl.length * 66 + 16 + 92 + (chips.length ? 26 + 64 : 0) + 34 + 36 + 44;
    const PB = 1720, PT = PB - ph, top0 = 340;
    // фото уходит под карточку
    g.save(); g.shadowColor = 'rgba(40,0,50,.35)'; g.shadowBlur = 70; g.shadowOffsetY = 26; g.fillStyle = '#fff'; rr(g, 90, top0, 900, PT + 90 - top0, 56); g.fill(); g.restore();
    photo(g, await loadImg(p.photo_url), 90, top0, 900, PT + 90 - top0, 56, p.name);
    if (disc(p)) saleBadge(g, disc(p), 960, top0 + 30, 54);
    g.save(); g.shadowColor = 'rgba(40,0,50,.25)'; g.shadowBlur = 50; g.shadowOffsetY = 16; g.fillStyle = '#fff'; rr(g, 90, PT, 900, ph, 52); g.fill(); g.restore();
    let y = PT + 46;
    g.textAlign = 'center'; g.fillStyle = '#1f1b17'; g.font = `800 56px ${FONT}`;
    for (const l of nl) { g.fillText(l, W / 2, y + 52); y += 66; }
    y += 16;
    drawPrice(g, p, W / 2, y + 78, 86, 'center', grad(g, 300, y, 780, y + 92));
    y += 92;
    if (chips.length) {
      y += 26;
      g.font = `600 38px ${FONT}`;
      let x = W / 2 - chips.reduce((a, t) => a + cw(t) + 14, -14) / 2;
      for (const t of chips) {
        const w = cw(t);
        g.fillStyle = '#faf5f0'; rr(g, x, y, w, 64, 20); g.fill();
        g.strokeStyle = '#e6dbd0'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#1f1b17'; g.textAlign = 'center'; g.fillText(t, x + w / 2, y + 45);
        x += w + 14;
      }
      y += 64;
    }
    y += 34;
    g.textAlign = 'center'; g.fillStyle = '#7b716a'; fit(g, foot, 820, 32, 600); g.fillText(foot, W / 2, y + 30);
    return toFile(c, `story-${p.id}.jpg`);
  }

  // подборка для клиента: до 6 товаров с номерами на одной картинке 1080×1350
  const LAYOUT = {
    1: [[0, 0, 1, 1]],
    2: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
    3: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    4: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    5: [[0, 0, 1 / 3, 0.5], [1 / 3, 0, 1 / 3, 0.5], [2 / 3, 0, 1 / 3, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
    6: [[0, 0, 1 / 3, 0.5], [1 / 3, 0, 1 / 3, 0.5], [2 / 3, 0, 1 / 3, 0.5], [0, 0.5, 1 / 3, 0.5], [1 / 3, 0.5, 1 / 3, 0.5], [2 / 3, 0.5, 1 / 3, 0.5]],
  };
  async function collageImage(list) {
    await fontsReady();
    const W = 1080, H = 1350, [c, g] = canvas(W, H), items = list.slice(0, 6);
    g.fillStyle = '#f7f1eb'; g.fillRect(0, 0, W, H);
    g.fillStyle = grad(g, 0, 0, W, 120); g.fillRect(0, 0, W, 120);
    const shop = S.set.name || 'Склад', side = S.set.insta ? '@' + S.set.insta : (waNum(S.set.wa) ? phoneRu(waNum(S.set.wa)) : '');
    g.textAlign = 'left'; g.fillStyle = '#fff'; fit(g, shop, side ? 560 : 980, 44); g.fillText(shop, 50, 76);
    if (side) { g.textAlign = 'right'; g.font = `600 30px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.86)'; g.fillText(side, W - 50, 74); }
    const imgs = await Promise.all(items.map((p) => loadImg(p.photo_url)));
    const L = LAYOUT[items.length] || LAYOUT[6], AX = 30, AY = 140, AW = W - 60, AH = H - 140 - 30, GAP = 20;
    items.forEach((p, i) => {
      const [fx, fy, fw, fh] = L[i], x = AX + fx * AW + GAP / 2, y = AY + fy * AH + GAP / 2, w = fw * AW - GAP, h = fh * AH - GAP;
      const fs = Math.round(Math.max(28, Math.min(42, w / 11))), cap = Math.round(fs * 2.9 + 12);
      g.save(); g.shadowColor = 'rgba(60,30,40,.16)'; g.shadowBlur = 30; g.shadowOffsetY = 10; g.fillStyle = '#fff'; rr(g, x, y, w, h, 28); g.fill(); g.restore();
      photo(g, imgs[i], x + 10, y + 10, w - 20, h - cap - 10, 20, p.name);
      const r = Math.round(fs * 0.85), cx = x + 22 + r, cy = y + 22 + r;
      g.fillStyle = grad(g, cx - r, cy - r, cx + r, cy + r); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.font = `800 ${Math.round(r * 1.1)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), cx, cy + 1); g.textBaseline = 'alphabetic';
      if (disc(p)) saleBadge(g, disc(p), x + w - 22, y + 22, Math.round(fs * 0.7));
      g.textAlign = 'left'; g.fillStyle = '#1f1b17'; g.font = `600 ${Math.round(fs * 0.7)}px ${FONT}`;
      g.fillText(wrap(g, p.name, w - 40, 1)[0] || '', x + 20, y + h - cap + 14 + fs * 0.66);
      drawPrice(g, p, x + 20, y + h - 22, fs, 'left', '#a8435a');
    });
    return toFile(c, `podborka-${today()}.jpg`);
  }
  function selectionText(list) {
    const rows = list.map((p, i) => {
      const sz = uniq(inStockSizes(p).map((v) => v.size).filter(Boolean));
      return `${i + 1}. ${p.name} — ${priceTxt(p)}${sz.length ? ` (размеры: ${sz.join(', ')})` : ''}`;
    });
    return ['Здравствуйте! Подобрала для вас 💕', '', ...rows, '', 'Какой номер понравился? Подскажу по размеру 😊', S.set.name ? `— ${S.set.name}` : ''].join('\n').trim();
  }
  async function selectionSheet(list) {
    if (!list.length) { toast('Выберите товары — нажмите на карточки', true); return; }
    const file = await collageImage(list), n = Math.min(6, list.length);
    const el = offerImage(file, 'Подборка для клиента',
      `${n} ${plural(n, 'товар', 'товара', 'товаров')} с номерами — клиенту легко ответить «хочу №2».${list.length > 6 ? ' На картинку влезает 6 товаров, в тексте — все.' : ''}`,
      `<label class="fld sel-txt"><span>Текст сообщения</span><textarea class="ig-text" rows="8">${esc(selectionText(list))}</textarea></label>
       <div class="row-btns"><button class="btn" data-s="copy">${ic('copy')} Скопировать текст</button><a class="btn" data-s="wa" href="https://wa.me/" target="_blank" rel="noopener">${ic('chat')} В WhatsApp</a></div>`);
    $('[data-s=copy]', el).onclick = () => copy($('textarea', el).value);
    $('[data-s=wa]', el).onclick = (e) => { e.currentTarget.href = 'https://wa.me/?text=' + encodeURIComponent($('textarea', el).value); };
  }

  // итоги периода картинкой 1080×1350: выручка, прибыль, заказы, график, лучший товар
  async function summaryImage(d, from, to) {
    await fontsReady();
    const W = 1080, H = 1350, [c, g] = canvas(W, H), k = d.kpi, net = k.profit - k.exp, t = today();
    const lastDay = (ym) => { const x = new Date(+ym.slice(0, 4), +ym.slice(5), 0); return isoDay(x); };
    const ym = from.slice(0, 7), first = from.slice(8) === '01', sameM = to.slice(0, 7) === ym;
    const label = first && sameM && to === lastDay(ym) ? `Итоги: ${ymName(ym).toLowerCase()}` : first && sameM && to === t ? `Итоги: ${ymName(ym).toLowerCase()} · на ${dayRu(t)}` : `Итоги: ${dayRu(from)}${from !== to ? ' — ' + dayRu(to) : ''}`;
    g.fillStyle = grad(g, 0, 0, W, H); g.fillRect(0, 0, W, H);
    g.textAlign = 'left'; g.fillStyle = '#fff'; fit(g, S.set.name || 'Склад', 920, 46); g.fillText(S.set.name || 'Склад', 70, 104);
    g.font = `600 34px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.86)'; g.fillText(label, 70, 152);
    g.save(); g.shadowColor = 'rgba(40,0,50,.3)'; g.shadowBlur = 60; g.shadowOffsetY = 20; g.fillStyle = '#fff'; rr(g, 40, 196, W - 80, H - 236, 48); g.fill(); g.restore();
    const X = 90, CW = W - 180;
    g.fillStyle = '#7b716a'; g.font = `600 32px ${FONT}`; g.fillText('Выручка', X, 280);
    const rev = money(k.goods); fit(g, rev, CW, 100); g.fillStyle = grad(g, X, 300, X + 700, 400); g.fillText(rev, X, 384);
    const stats = [['Чистая прибыль', money(net)], ['Заказов', num(k.n)], ['Продано', `${num(k.units)} шт`]], sw = (CW - 40) / 3;
    stats.forEach(([l, v], i) => {
      const x = X + i * (sw + 20);
      g.fillStyle = '#f7f1eb'; rr(g, x, 424, sw, 124, 24); g.fill();
      g.fillStyle = '#7b716a'; g.font = `600 25px ${FONT}`; g.fillText(l, x + 22, 466);
      g.fillStyle = i === 0 && net < 0 ? '#bd3a2c' : '#1f1b17'; fit(g, v, sw - 44, 38); g.fillText(v, x + 22, 522);
    });
    // столбики выручки
    const pts = chartPts(d.series, from, to), n = pts.length, max = Math.max(1, ...pts.map((p) => p.goods));
    g.fillStyle = '#7b716a'; g.font = `600 27px ${FONT}`; g.fillText(n > 0 && pts[0].key.length === 7 ? 'Выручка по месяцам' : 'Выручка по дням', X, 612);
    const BY = 640, BH = 170, step = CW / Math.max(1, n), bw = Math.max(3, Math.min(44, step - 6));
    g.fillStyle = '#efe6dd'; g.fillRect(X, BY + BH, CW, 2);
    if (n > 1) { g.fillStyle = '#9a8f88'; g.font = `600 22px ${FONT}`; g.textAlign = 'left'; g.fillText(pts[0].label, X, BY + BH + 30); g.textAlign = 'right'; g.fillText(pts[n - 1].label, X + CW, BY + BH + 30); g.textAlign = 'left'; }
    pts.forEach((p, i) => {
      if (!p.goods) return;
      const h = Math.max(6, (p.goods / max) * BH), x = X + i * step + (step - bw) / 2, r = Math.min(8, bw / 2);
      g.fillStyle = grad(g, x, BY + BH - h, x, BY + BH);
      g.beginPath(); g.moveTo(x, BY + BH); g.lineTo(x, BY + BH - h + r); g.arcTo(x, BY + BH - h, x + r, BY + BH - h, r); g.lineTo(x + bw - r, BY + BH - h); g.arcTo(x + bw, BY + BH - h, x + bw, BY + BH - h + r, r); g.lineTo(x + bw, BY + BH); g.closePath(); g.fill();
    });
    // лучший товар и следующие за ним
    const top3 = d.top.slice(0, 3);
    g.fillStyle = '#7b716a'; g.font = `600 27px ${FONT}`; g.textAlign = 'left'; g.fillText('Лучший товар', X, 878);
    if (top3.length) {
      const b = top3[0], bp = S.pmap.get(b.product_id);
      photo(g, await loadImg(bp?.photo_url), X, 900, 200, 200, 28, b.name);
      g.fillStyle = '#1f1b17'; g.font = `800 42px ${FONT}`;
      const nl = wrap(g, b.name, CW - 230, 2);
      nl.forEach((l, i) => g.fillText(l, X + 230, 948 + i * 50));
      g.fillStyle = '#7b716a'; g.font = `600 30px ${FONT}`; g.fillText(`продано ${b.qty} шт · ${money(b.rev)}`, X + 230, 948 + nl.length * 50 + 6);
      top3.slice(1).forEach((r, i) => {
        const y = 1170 + i * 52;
        g.fillStyle = '#b9378f'; g.font = `800 32px ${FONT}`; g.fillText(`${i + 2}.`, X, y);
        g.fillStyle = '#1f1b17'; g.font = `600 32px ${FONT}`;
        const tail = ` — ${r.qty} шт`, tw = g.measureText(tail).width;
        g.fillText((wrap(g, r.name, CW - 60 - tw, 1)[0] || '') + tail, X + 52, y);
      });
    } else { g.fillStyle = '#1f1b17'; g.font = `600 34px ${FONT}`; g.fillText('Продаж за этот период пока нет', X, 940); }
    return toFile(c, `itogi-${from}.jpg`);
  }

  // ---------- лист ожидания ----------
  const waitMsg = (w) => `Здравствуйте${w.name ? ', ' + w.name : ''}! ${w.product}${vlabel(w) ? ' (' + vlabel(w) + ')' : ''} снова в наличии ✨ Цена: ${money(w.price)}. Оставить для вас?${S.set.name ? '\n— ' + S.set.name : ''}`;
  function waitRow(w, product = true) {
    const wa = waNum(w.phone), who = w.name || (w.insta ? '@' + w.insta : phoneRu(w.phone));
    const contact = [w.name && w.phone ? phoneRu(w.phone) : '', w.name && w.insta ? '@' + w.insta : ''].filter(Boolean).join(' · ');
    return `<div class="wt${w.done ? ' done' : ''}">
      ${product ? `<a href="#/p/${w.product_id}">${thumb({ photo_url: w.photo_url, name: w.product })}</a>` : ''}
      <div class="wt-b"><b>${esc(who)}</b><small>${esc([product ? w.product : '', vlabel(w) || 'любой размер', w.note].filter(Boolean).join(' · '))}</small>
        <small>${w.done ? 'написали ✓' : w.have > 0 ? `<span class="ok-t">есть: ${w.have} шт</span>` : 'пока нет'} · с ${dayRu(isoDay(new Date(w.created)))}${contact ? ' · ' + esc(contact) : ''}</small></div>
      <div class="wt-a">
        ${wa ? `<a class="icon-btn wa" href="https://wa.me/${wa}?text=${encodeURIComponent(waitMsg(w))}" target="_blank" rel="noopener" aria-label="Написать в WhatsApp">${ic('chat')}</a>` : ''}
        ${w.insta ? `<a class="icon-btn" href="https://ig.me/m/${encodeURIComponent(w.insta)}" target="_blank" rel="noopener" data-wcopy="${w.id}" aria-label="Написать в Direct">${ic('insta')}</a>` : ''}
        ${w.done ? `<button class="icon-btn" data-wdel="${w.id}" aria-label="Удалить">${ic('trash')}</button>` : `<button class="icon-btn ok" data-wdone="${w.id}" aria-label="Написали — отметить">${ic('check')}</button>`}
      </div></div>`;
  }
  function wireWaits(box, find, after) {
    box.onclick = async (e) => {
      const t = e.target.closest('[data-wdone],[data-wdel],[data-wcopy]');
      if (!t) return;
      if (t.dataset.wcopy) { const w = find(+t.dataset.wcopy); if (w) { await copy(waitMsg(w)); toast('Текст скопирован — вставьте его в Direct'); } return; }
      e.preventDefault();
      if (t.dataset.wdone) await run(t, async () => { await api('waits/' + t.dataset.wdone, { done: true }); toast('Отмечено: написали'); await after(); });
      else if (await ask('Удалить запись из листа ожидания?', 'Удалить', true)) await run(t, async () => { await api('waits/' + t.dataset.wdel, null, 'DELETE'); toast('Удалено'); await after(); });
    };
  }
  function addWaitSheet(p, after) {
    const vs = p.variants, many = vs.length > 1 || !!vlabel(vs[0] || {});
    let vid = vs.find((v) => v.qty <= 0)?.id || 0;
    if (!many) vid = 0;
    const el = sheet(`Ждёт: ${p.name}`, `<form class="form" novalidate>
      <p class="muted small">Запишите клиента — когда сделаете приход, Склад сразу покажет, кому написать, и подготовит сообщение.</p>
      ${many ? `<div class="fld"><span>Какой размер / цвет ждёт</span><div class="vchips">
        <button type="button" class="vchip${!vid ? ' on' : ''}" data-wv="0">Любой</button>
        ${vs.map((v) => `<button type="button" class="vchip ${stockCls(v.qty)}${vid === v.id ? ' on' : ''}" data-wv="${v.id}">${esc(vlabel(v) || 'шт')} <small>${v.qty}</small></button>`).join('')}</div></div>` : ''}
      <div class="grid2"><label class="fld"><span>Имя</span><input name="name" maxlength="80" placeholder="Айгуль"></label>
        <label class="fld"><span>Телефон / WhatsApp</span><input name="phone" inputmode="tel" maxlength="30" placeholder="0700 123 456"></label></div>
      <label class="fld"><span>Instagram</span><input name="insta" maxlength="60" placeholder="@имя"></label>
      <label class="fld"><span>Заметка</span><input name="note" maxlength="300" placeholder="Например, нужно до 20 декабря"></label>
      <button class="btn primary wide" data-s="save">Записать</button></form>`);
    const f = $('form', el);
    f.onsubmit = (e) => e.preventDefault();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-wv]');
      if (b) { vid = +b.dataset.wv; $$('[data-wv]', el).forEach((x) => x.classList.toggle('on', x === b)); }
    });
    $('[data-s=save]', el).onclick = (e) => {
      const c = { name: f.name.value, phone: f.phone.value, insta: f.insta.value };
      if (!c.name.trim() && !c.phone.trim() && !c.insta.trim()) { toast('Укажите имя, телефон или Instagram', true); f.name.focus(); return; }
      run(e.currentTarget, async () => {
        await api('waits', { product_id: p.id, variant_id: vid || null, client: c, note: f.note.value });
        el.close(); toast('Записали в лист ожидания'); after?.();
      });
    };
    setTimeout(() => f.name.focus(), 250);
  }
  // после прихода: кто ждал этот товар
  function waitNotify(p, list) {
    let wl = list;
    const el = sheet('Этот товар ждут!', `<p class="muted">Пришёл товар, который ${list.length === 1 ? 'ждёт 1 клиент' : `ждут ${list.length} ${plural(list.length, 'клиент', 'клиента', 'клиентов')}`}. Нажмите WhatsApp или Direct — сообщение уже готово. Потом отметьте ✓.</p><div class="wl"></div>`, { wide: true });
    const box = $('.wl', el);
    const draw = () => { box.innerHTML = wl.map((w) => waitRow(w, false)).join(''); };
    draw();
    wireWaits(box, (id) => wl.find((x) => x.id === id), async () => {
      const ids = new Set(list.map((x) => x.id));
      wl = (await api('waits?product=' + p.id)).waits.filter((x) => ids.has(x.id));
      draw();
    });
  }
  async function waitsView(view, _, alive) {
    top('Ждут товар', `<button class="btn primary sm" data-act="wnew">${ic('plus')}<span>Записать</span></button>`);
    let { waits: wl } = await api('waits');
    if (!alive()) return;
    const draw = () => {
      const ready = wl.filter((w) => !w.done && w.have > 0), wait = wl.filter((w) => !w.done && w.have <= 0), done = wl.filter((w) => w.done).slice(0, 30);
      view.innerHTML = `<p class="muted small">Клиенты, которые ждут нужный размер или товар. Когда товар придёт, нажмите WhatsApp или Direct — сообщение уже готово, — и отметьте ✓.</p>
        ${ready.length ? `<section class="card hi"><h3>Уже есть в наличии — напишите (${ready.length})</h3>${ready.map((w) => waitRow(w)).join('')}</section>` : ''}
        <section class="card"><h3>Ждут поступления${wait.length ? ` (${wait.length})` : ''}</h3>${wait.length ? wait.map((w) => waitRow(w)).join('') : `<p class="muted">Сейчас никто не ждёт. Записать клиента можно здесь или на странице товара.</p>`}</section>
        ${done.length ? `<section class="card"><h3>Уже написали</h3>${done.map((w) => waitRow(w)).join('')}</section>` : ''}`;
    };
    draw();
    wireWaits(view, (id) => wl.find((x) => x.id === id), async () => { wl = (await api('waits')).waits; draw(); });
    S.acts.wnew = () => pickProduct('Кто ждёт: выберите товар', (p) => addWaitSheet(p, () => render()));
  }

  // ---------- закупка: что и сколько докупить ----------
  async function restockView(view, _, alive) {
    const wk = S.f.rw || 3, wkT = (n) => `${n} ${plural(n, 'неделю', 'недели', 'недель')}`;
    top('Закупка');
    const d = await api('restock?weeks=' + wk);
    if (!alive()) return;
    const G = new Map();
    for (const it of d.items) { const k = String(it.supplier || '').trim(); if (!G.has(k)) G.set(k, []); G.get(k).push(it); }
    const groups = [...G.entries()].sort((a, b) => (!a[0]) - (!b[0]));
    const units = d.items.reduce((a, x) => a + x.need, 0), sum = d.items.reduce((a, x) => a + x.need * x.cost, 0);
    const row = (x) => `<a class="rs" href="#/p/${x.product_id}">${thumb({ photo_url: x.photo_url, name: x.name })}<span class="rs-b"><b>${esc(x.name)}</b><small>${esc(vlabel(x) || 'без размера')}</small>
      <small>${x.qty > 0 ? `осталось ${x.qty} шт` : '<span class="neg">нет в наличии</span>'}${x.per_week ? ` · продаётся ~${num(x.per_week)} в неделю` : ''}${x.days_left !== null && x.qty > 0 ? ` · хватит на ${x.days_left} ${plural(x.days_left, 'день', 'дня', 'дней')}` : ''}${x.waiting ? ` · <span class="ok-t">ждут: ${x.waiting}</span>` : ''}</small></span><b class="rs-n">+${x.need}</b></a>`;
    view.innerHTML = `
      <p class="muted small">Склад смотрит, как продавался каждый размер за последние 30 дней, и считает, сколько докупить, чтобы хватило на выбранный срок. Плюс размеры, которые ждут клиенты.</p>
      <div class="chips">${[2, 3, 4, 6].map((n) => `<button class="chip${wk === n ? ' on' : ''}" data-rw="${n}">на ${wkT(n)}</button>`).join('')}</div>
      ${d.items.length ? `<div class="tiles"><div class="tile accent"><div class="tile-l">Докупить</div><div class="tile-v">${num(units)} шт</div><div class="tile-s">${d.items.length} ${plural(d.items.length, 'позиция', 'позиции', 'позиций')}</div></div>
        <div class="tile"><div class="tile-l">Примерно на</div><div class="tile-v">${money(sum)}</div><div class="tile-s">по себестоимости</div></div></div>
      ${groups.map(([s, list]) => `<section class="card"><h3>${esc(s || 'Поставщик не указан')}</h3><div class="rs-list">${list.map(row).join('')}</div></section>`).join('')}
      <div class="acts"><button class="btn primary" data-act="rshare">${ic('out')} Отправить список</button><button class="btn" data-act="rcopy">${ic('copy')} Скопировать</button></div>
      <p class="muted small">Поставщик берётся из комментария к последнему приходу. Пишите при приходе, например, «Дордой, контейнер 12» — и список разделится по поставщикам.</p>`
    : `<div class="empty">${ic('cart')}<p>Пока докупать нечего — при нынешних продажах товара хватает.</p></div>`}`;
    const text = () => [`Закупка на ${dayRu(today())} (запас на ${wkT(wk)})`,
      ...groups.flatMap(([s, list]) => ['', `${s || 'Без поставщика'}:`, ...list.map((x) => `• ${x.name}${vlabel(x) ? ' — ' + vlabel(x) : ''} — ${x.need} шт`)]),
      '', `Итого: ${units} шт ≈ ${money(sum)}`].join('\n');
    view.onclick = (e) => { const c = e.target.closest('[data-rw]'); if (c) { S.f.rw = +c.dataset.rw; render(); } };
    S.acts.rcopy = () => copy(text());
    S.acts.rshare = async () => {
      if (navigator.share) { try { await navigator.share({ text: text() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      copy(text());
    };
  }

  // ---------- цель на месяц ----------
  function goalCard(d) {
    const goal = +S.set.goal || 0;
    if (!goal) return `<button class="goal-set" data-act="goal">${ic('target')}<span><b>Поставьте цель на месяц</b><small>Например, продать на 300 000 ${esc(cur())} — Склад покажет, сколько продавать в день</small></span>${ic('right')}</button>`;
    const done = d.month.goods, k = Math.min(1, done / goal), left = Math.max(0, goal - done), R = 40, C = 2 * Math.PI * R;
    const now = new Date(), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), daysLeft = dim - now.getDate() + 1;
    return `<button class="goal" data-act="goal" aria-label="Цель на месяц: выполнено ${pct(done, goal)}%">
      <span class="ring-w"><svg viewBox="0 0 100 100" class="ring" aria-hidden="true"><defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GRAD[0]}"/><stop offset=".5" stop-color="${GRAD[1]}"/><stop offset="1" stop-color="${GRAD[2]}"/></linearGradient></defs>
        <circle cx="50" cy="50" r="${R}" class="ring-bg"/>${k > 0 ? `<circle cx="50" cy="50" r="${R}" class="ring-fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - k)).toFixed(1)}" transform="rotate(-90 50 50)"/>` : ''}</svg>
        <b class="ring-t">${pct(done, goal)}%</b></span>
      <span class="goal-b"><small>Цель на ${MONTHS[now.getMonth()].toLowerCase()}</small><b>${money(done)} <span>из ${num(goal)}</span></b>
        <small>${done >= goal ? '🎉 Цель выполнена! Можно ставить больше' : `осталось ${money(left)} · <span class="nw">по ${money(Math.ceil(left / daysLeft))} в день</span>`}</small></span>${ic('edit')}</button>`;
  }
  function goalForm() {
    const g0 = +S.set.goal || 0;
    const el = sheet('Цель на месяц', `<form class="form" novalidate><p class="muted">На сколько хотите продать за месяц? На главной появится кольцо: сколько уже сделано и сколько продавать в день до конца месяца.</p>
      <label class="fld"><span>Цель, ${esc(cur())}</span><input name="goal" inputmode="numeric" value="${g0 || ''}" placeholder="300000"></label>
      <div class="chips">${[100000, 200000, 300000, 500000].map((v) => `<button type="button" class="chip" data-g="${v}">${num(v)}</button>`).join('')}</div>
      <div class="row-btns">${g0 ? '<button type="button" class="btn ghost" data-s="off">Убрать цель</button>' : ''}<button class="btn primary" data-s="save">Сохранить</button></div></form>`);
    const f = $('form', el);
    f.onsubmit = (e) => e.preventDefault();
    const save = (v, btn) => run(btn, async () => { S.set = (await api('settings', { goal: String(v) })).settings; el.close(); toast(v ? 'Цель сохранена' : 'Цель убрана'); render(); });
    el.addEventListener('click', (e) => {
      const c = e.target.closest('[data-g]');
      if (c) { f.goal.value = c.dataset.g; return; }
      const b = e.target.closest('[data-s]');
      if (b?.dataset.s === 'off') save(0, b);
      if (b?.dataset.s === 'save') {
        const v = parseNum(f.goal.value);
        if (!v || Number.isNaN(v) || v < 0) { toast('Введите сумму', true); f.goal.focus(); return; }
        save(Math.round(v), b);
      }
    });
    setTimeout(() => f.goal.focus(), 250);
  }

  // ---------- код и Face ID ----------
  // Код — от посторонних глаз: данные лежат в памяти телефона, код не даёт открыть приложение.
  const PIN_K = 'sk_pin', BIO_K = 'sk_bio', LOCK_AFTER = 60000;
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch { /* */ } };
  const pinData = () => { try { return JSON.parse(lsGet(PIN_K) || 'null'); } catch { return null; } };
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  const bioName = IOS ? 'Face ID' : 'отпечатку';
  async function pinHash(pin, salt) {
    const data = new TextEncoder().encode(salt + ':' + pin);
    if (crypto.subtle) return b64(await crypto.subtle.digest('SHA-256', data));
    let h = 7; for (const x of data) h = (h * 31 + x) | 0; return String(h);
  }
  async function setPin(pin) { const s = b64(crypto.getRandomValues(new Uint8Array(16))); lsSet(PIN_K, JSON.stringify({ s, h: await pinHash(pin, s) })); }
  async function checkPin(pin) { const d = pinData(); return !!d && d.h === await pinHash(pin, d.s); }
  async function bioAvailable() { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } }
  async function bioEnable() {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Склад' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'sklad', displayName: `${S.set?.name || 'Склад'} — вход` },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000, attestation: 'none',
    } });
    lsSet(BIO_K, b64(cred.rawId));
  }
  async function bioCheck() {
    const id = lsGet(BIO_K);
    if (!id) return false;
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: unb64(id) }], userVerification: 'required', timeout: 60000 } });
      return true;
    } catch { return false; }
  }
  // клавиатура для кода: 4 точки и кнопки 0–9
  function pinPad(box, { title, bio = false, foot = '', onCode, onBio }) {
    box.innerHTML = `<div class="pin"><p class="pin-t">${esc(title)}</p><p class="pin-s"></p><div class="pin-dots">${'<i></i>'.repeat(4)}</div>
      <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}
        ${bio ? `<button type="button" class="pin-x" data-bio aria-label="Войти по ${bioName}">${ic('face')}</button>` : '<span></span>'}
        <button type="button" data-n="0">0</button><button type="button" class="pin-x" data-del aria-label="Стереть">${ic('erase')}</button></div>${foot}</div>`;
    let code = '', busy = false;
    const dots = () => $$('.pin-dots i', box).forEach((d, i) => d.classList.toggle('on', i < code.length));
    const ctl = {
      reset(msg = '', bad = false) {
        code = ''; busy = false; dots(); $('.pin-s', box).textContent = msg; $('.pin-s', box).classList.toggle('bad', bad);
        if (bad) { const d = $('.pin-dots', box); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); navigator.vibrate?.(120); }
      },
      title(t) { $('.pin-t', box).textContent = t; },
    };
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b || busy) return;
      if (b.dataset.n !== undefined && code.length < 4) {
        code += b.dataset.n; dots();
        if (code.length === 4) { busy = true; const c = code; setTimeout(() => onCode(c, ctl), 140); }
      } else if (b.hasAttribute('data-del')) { code = code.slice(0, -1); dots(); } else if (b.hasAttribute('data-bio')) onBio?.(ctl);
    };
    return ctl;
  }
  let lockedAt = 0, hiddenAt = 0, fails = 0, pauseUntil = 0;
  function lock() {
    if (!pinData() || $('#lock')) return;
    lockedAt = Date.now();
    const el = document.createElement('div');
    el.id = 'lock'; el.className = 'lock';
    el.innerHTML = `<div class="lock-in"><div class="logo big">${ic('box')}</div><h2>${esc(S.set?.name || 'Склад')}</h2><div class="lock-pad"></div></div>`;
    document.body.append(el);
    document.documentElement.classList.add('lockd');
    const bio = !!lsGet(BIO_K);
    const tryBio = async () => { if (await bioCheck()) unlock(); };
    const draw = () => pinPad($('.lock-pad', el), {
      title: 'Введите код', bio, foot: '<button type="button" class="link pin-forgot" data-forgot>Забыли код?</button>',
      onCode: async (c, p) => {
        if (Date.now() < pauseUntil) { p.reset(`Подождите ${Math.ceil((pauseUntil - Date.now()) / 1000)} сек`, true); return; }
        if (await checkPin(c)) { fails = 0; unlock(); return; }
        fails++;
        if (fails >= 5) { pauseUntil = Date.now() + 30000; fails = 3; p.reset('Много ошибок. Подождите 30 секунд', true); } else p.reset(`Неверный код. Осталось попыток: ${5 - fails}`, true);
      },
      onBio: tryBio,
    });
    draw();
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-forgot]')) {
        $('.lock-pad', el).innerHTML = `<div class="forgot"><h3>Забыли код?</h3><p class="muted">Код нельзя подсмотреть или восстановить — так ваши данные защищены от чужих. Можно удалить все данные из этого телефона и начать заново, а потом загрузить сохранённую копию: Настройки → Копия данных.</p>
          <button class="btn danger wide" data-wipe>Удалить данные и начать заново</button><button class="btn ghost wide" data-back>Назад</button></div>`;
        return;
      }
      if (e.target.closest('[data-back]')) { draw(); return; }
      const w = e.target.closest('[data-wipe]');
      if (w) {
        if (!w.dataset.sure) { w.dataset.sure = '1'; w.textContent = 'Точно? Нажмите ещё раз — всё удалится'; return; }
        w.disabled = true;
        try { await (await localApi())?.wipe(); } catch { /* */ }
        lsDel(PIN_K); lsDel(BIO_K); lsSet('sk_bk', '');
        location.hash = '#/'; location.reload();
      }
    });
    if (bio && !document.hidden) tryBio();
  }
  function unlock() {
    const el = $('#lock');
    document.documentElement.classList.remove('lockd');
    if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (pinData() && !$('#lock') && hiddenAt && Date.now() - hiddenAt > LOCK_AFTER) lock();
  });
  function pinFlow(mode, after) {
    const el = sheet(mode === 'off' ? 'Убрать код' : mode === 'set' ? 'Поставить код' : 'Сменить код', '<div class="pin-host"></div>');
    const T = { old: 'Введите текущий код', new: 'Придумайте код из 4 цифр', again: 'Повторите код' };
    let step = mode === 'set' ? 'new' : 'old', first = '';
    pinPad($('.pin-host', el), {
      title: T[step],
      onCode: async (c, p) => {
        if (step === 'old') {
          if (!await checkPin(c)) { p.reset('Неверный код', true); return; }
          if (mode === 'off') { lsDel(PIN_K); lsDel(BIO_K); el.close(); toast('Код убран'); after(); return; }
          step = 'new'; p.title(T.new); p.reset(); return;
        }
        if (step === 'new') { first = c; step = 'again'; p.title(T.again); p.reset(); return; }
        if (c !== first) { step = 'new'; p.title(T.new); p.reset('Коды не совпали — попробуйте ещё раз', true); return; }
        await setPin(c); el.close(); toast(mode === 'set' ? 'Код поставлен' : 'Код изменён'); after();
      },
    });
  }
  async function securityCard(box) {
    const has = !!pinData(), bioOk = await bioAvailable(), bio = !!lsGet(BIO_K);
    box.innerHTML = has
      ? `<p class="muted">Код включён. Если свернуть приложение больше чем на минуту, оно закроется и спросит код.${bio ? ` Вход по ${bioName} включён.` : ''}</p>
        <div class="acts"><button class="btn" data-s="change">${ic('lock')} Сменить код</button>
          ${bioOk ? `<button class="btn" data-s="bio">${ic('face')} ${bio ? 'Выключить' : 'Включить'} вход по ${bioName}</button>` : ''}
          <button class="btn ghost danger-t" data-s="off">Убрать код</button></div>`
      : `<p class="muted">Поставьте код из 4 цифр${bioOk ? ` и вход по ${bioName}` : ''} — тогда никто не откроет ваши продажи и прибыль, если возьмёт телефон.</p>
        <button class="btn primary" data-s="set">${ic('lock')} Поставить код</button>`;
    const again = () => securityCard(box);
    box.onclick = async (e) => {
      const b = e.target.closest('[data-s]');
      if (!b) return;
      const s = b.dataset.s;
      if (s === 'set' || s === 'change' || s === 'off') { pinFlow(s, again); return; }
      if (s === 'bio') {
        if (bio) { lsDel(BIO_K); toast(`Вход по ${bioName} выключен`); again(); return; }
        await run(b, async () => {
          try { await bioEnable(); } catch (err) { throw new Error(err.name === 'NotAllowedError' ? 'Отменено' : `Не получилось включить ${bioName}`); }
          toast(`Вход по ${bioName} включён`); again();
        });
      }
    };
  }

  // ---------- чек для клиента картинкой ----------
  async function receiptImage(o) {
    await fontsReady();
    const W = 1080, [t, g] = canvas(W, 4200), X = 90, R = W - 90;
    const items = o.items.slice(0, 14), sub = o.items.reduce((a, i) => a + i.qty * i.price, 0);
    const imgs = await Promise.all(items.map((i) => loadImg(S.pmap.get(i.product_id)?.photo_url)));
    const line = (y) => { g.fillStyle = '#efe6dd'; g.fillRect(X, y, R - X, 2); };
    const row = (l, v, y, bold = false) => {
      g.textAlign = 'left'; g.fillStyle = bold ? '#1f1b17' : '#7b716a'; g.font = `${bold ? 800 : 600} ${bold ? 40 : 32}px ${FONT}`; g.fillText(l, X, y);
      g.textAlign = 'right'; g.fillStyle = '#1f1b17'; g.font = `${bold ? 800 : 700} ${bold ? 40 : 32}px ${FONT}`; g.fillText(v, R, y);
    };
    let y = 300;
    const name = who(o);
    g.textAlign = 'left'; g.fillStyle = '#7b716a'; g.font = `600 28px ${FONT}`; g.fillText('Покупатель', X, y);
    g.fillStyle = '#1f1b17'; g.font = `800 42px ${FONT}`; g.fillText(wrap(g, name, R - X, 1)[0] || '', X, y + 52);
    y += 92; line(y); y += 36;
    items.forEach((i, k) => {
      photo(g, imgs[k], X, y, 112, 112, 22, i.name);
      g.textAlign = 'left'; g.fillStyle = '#1f1b17'; g.font = `700 34px ${FONT}`;
      g.fillText(wrap(g, i.name, 520, 1)[0] || '', X + 140, y + 40);
      g.fillStyle = '#7b716a'; g.font = `600 28px ${FONT}`;
      g.fillText([vlabel(i), `${i.qty} × ${money(i.price)}`].filter(Boolean).join(' · '), X + 140, y + 84);
      g.textAlign = 'right'; g.fillStyle = '#1f1b17'; g.font = `800 34px ${FONT}`; g.fillText(money(i.qty * i.price), R, y + 60);
      y += 140;
    });
    if (o.items.length > items.length) { g.textAlign = 'left'; g.fillStyle = '#7b716a'; g.font = `600 28px ${FONT}`; g.fillText(`и ещё ${o.items.length - items.length} …`, X, y + 10); y += 50; }
    y += 6; line(y); y += 60;
    row('Товары', money(sub), y); y += 54;
    if (o.discount) { row('Скидка', '−' + money(o.discount), y); y += 54; }
    if (o.ship_fee || o.ship) { row(`Доставка${o.ship ? ' · ' + o.ship : ''}`, o.ship_fee ? money(o.ship_fee) : 'бесплатно', y); y += 54; }
    y += 14;
    g.textAlign = 'left'; g.fillStyle = '#1f1b17'; g.font = `800 46px ${FONT}`; g.fillText('Итого', X, y + 16);
    g.textAlign = 'right'; fit(g, money(orderTotal(o)), 600, 64); g.fillStyle = grad(g, R - 500, y - 40, R, y + 20); g.fillText(money(orderTotal(o)), R, y + 20);
    y += 70;
    // оплата
    const paidT = o.paid ? `Оплачено ✓${o.pay ? ' · ' + o.pay : ''}` : `К оплате: ${money(orderTotal(o))}`;
    g.font = `800 32px ${FONT}`; const pw = g.measureText(paidT).width + 56;
    g.fillStyle = o.paid ? '#e2f2e8' : '#fbefd9'; rr(g, X, y, pw, 64, 32); g.fill();
    g.fillStyle = o.paid ? '#2b7a52' : '#a86a12'; g.textAlign = 'left'; g.fillText(paidT, X + 28, y + 43);
    y += 96;
    const pay = !o.paid ? linesOf(S.set.pay_info) : [];
    if (pay.length) {
      g.font = `700 34px ${FONT}`;
      const pl = pay.flatMap((l) => wrap(g, l, R - X - 60, 2));
      g.fillStyle = '#f7f1eb'; rr(g, X, y, R - X, 84 + pl.length * 48, 28); g.fill();
      g.fillStyle = '#7b716a'; g.font = `600 28px ${FONT}`; g.fillText('Куда оплатить', X + 30, y + 50);
      g.fillStyle = '#1f1b17'; g.font = `700 34px ${FONT}`;
      pl.forEach((l, k) => g.fillText(l, X + 30, y + 100 + k * 48));
      y += 84 + pl.length * 48 + 30;
    }
    if (o.track) { g.fillStyle = '#7b716a'; g.font = `600 30px ${FONT}`; g.fillText(`Трек-номер: ${o.track}`, X, y + 30); y += 70; }
    y += 20; line(y); y += 74;
    g.textAlign = 'center'; g.fillStyle = '#1f1b17'; g.font = `800 40px ${FONT}`; g.fillText('Спасибо за покупку! 💕', W / 2, y);
    const wa = waNum(S.set.wa), foot = [wa ? 'WhatsApp ' + phoneRu(wa) : '', S.set.insta ? '@' + S.set.insta : ''].filter(Boolean).join(' · ');
    if (foot) { g.fillStyle = '#7b716a'; fit(g, foot, R - X, 30, 600); g.fillText(foot, W / 2, y + 52); y += 52; }
    const H = Math.min(4200, y + 110);
    // фон, шапка и карточка — на итоговой картинке нужной высоты
    const [c, h] = canvas(W, H);
    h.fillStyle = '#f7f1eb'; h.fillRect(0, 0, W, H);
    h.fillStyle = grad(h, 0, 0, W, 300); h.fillRect(0, 0, W, 300);
    const shop = S.set.name || 'Склад';
    h.textAlign = 'left'; h.fillStyle = '#fff'; fit(h, shop, 560, 50); h.fillText(shop, 70, 104);
    if (S.set.insta) { h.font = `600 30px ${FONT}`; h.fillStyle = 'rgba(255,255,255,.85)'; h.fillText('@' + S.set.insta, 70, 150); }
    h.textAlign = 'right'; h.fillStyle = '#fff'; h.font = `800 44px ${FONT}`; h.fillText(`Заказ №${o.id}`, W - 70, 104);
    h.font = `600 30px ${FONT}`; h.fillStyle = 'rgba(255,255,255,.85)'; h.fillText(dayRu(o.day) + (o.day.slice(0, 4) === today().slice(0, 4) ? ' ' + o.day.slice(0, 4) : ''), W - 70, 150);
    h.save(); h.shadowColor = 'rgba(60,30,40,.18)'; h.shadowBlur = 50; h.shadowOffsetY = 16; h.fillStyle = '#fff'; rr(h, 40, 210, W - 80, H - 250, 44); h.fill(); h.restore();
    h.drawImage(t, 0, 0);
    return toFile(c, `chek-${o.id}.jpg`);
  }

  // ---------- откуда клиенты и окупаемость рекламы ----------
  const AD_RE = /реклам|таргет/i;
  function sourcesCard(d) {
    const rows = d.sources.map((r) => [esc(r.source || 'Не указано'), r.n, num(r.rev), `<span class="${r.profit < 0 ? 'neg' : ''}">${num(r.profit)}</span>`]);
    const spend = d.exp_cats.filter((r) => AD_RE.test(r.category)).reduce((a, r) => a + r.s, 0);
    const ad = d.sources.filter((r) => AD_RE.test(r.source)), adN = ad.reduce((a, r) => a + r.n, 0), adRev = ad.reduce((a, r) => a + r.rev, 0), adP = ad.reduce((a, r) => a + r.profit, 0);
    const none = d.sources.find((r) => !r.source)?.n || 0, all = d.sources.reduce((a, r) => a + r.n, 0);
    const roi = spend || adN ? `<div class="roi ${spend && adP >= spend ? 'ok' : spend ? 'bad' : ''}">${ic(spend && adP >= spend ? 'check' : 'chart')}<span>На рекламу потрачено <b>${money(spend)}</b>. Клиенты с рекламы: ${adN} ${plural(adN, 'заказ', 'заказа', 'заказов')} на ${money(adRev)}, прибыль с товаров ${money(adP)}.
      ${spend ? (adP >= spend ? `<b>Реклама окупилась:</b> каждый 1 ${esc(cur())} рекламы вернул ${num(adP / spend)} ${esc(cur())} прибыли.` : `<b>Пока не окупилась:</b> прибыль меньше затрат на ${money(spend - adP)}.`) : 'Расходы на рекламу не записаны — добавьте их в «Расходы».'}</span></div>` : '';
    return `<section class="card"><h3>Откуда клиенты</h3>${rows.length ? `<div class="tbl-wrap"><table class="rep"><thead><tr><th>Откуда</th><th class="num">Заказов</th><th class="num">Выручка, ${esc(cur())}</th><th class="num">Прибыль</th></tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => `<td${i ? ' class="num"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">Нет данных за период</p>'}
      ${roi}${none && none >= all / 2 ? '<p class="muted small">Отмечайте при продаже, откуда пришёл клиент, — тогда станет видно, что приносит деньги.</p>' : ''}</section>`;
  }

  // ---------- когда покупают: дни недели и часы ----------
  const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], WD_FULL = ['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'];
  function hbars(vals, labels, unit) {
    const max = Math.max(1, ...vals);
    return `<div class="hbars">${vals.map((v, i) => `<div class="hb${v === max && v ? ' top' : ''}" title="${esc(labels[i])}: ${v} ${unit(v)}"><em>${v === max && v ? v : ''}</em><i style="height:${v ? Math.max(6, Math.round((v / max) * 100)) : 2}%"></i><span>${esc(labels[i])}</span></div>`).join('')}</div>`;
  }
  async function bestTimeCard(box) {
    const d = await api('times').catch(() => null);
    if (!d) { box.remove(); return; }
    const list = d.orders.filter((o) => isoDay(new Date(o.created)) === o.day);
    const head = '<h3>Когда покупают</h3>';
    if (list.length < 10) { box.innerHTML = `${head}<p class="muted">Пока мало данных: нужно хотя бы 10 заказов, оформленных в день покупки (сейчас ${list.length}). Потом здесь появятся лучшие дни и часы для постов.</p>`; return; }
    const wd = Array(7).fill(0), hr = Array(8).fill(0);
    for (const o of list) { const t = new Date(o.created); wd[(t.getDay() + 6) % 7]++; hr[Math.floor(t.getHours() / 3)]++; }
    const wmax = Math.max(...wd), hmax = Math.max(...hr), hi = hr.indexOf(hmax);
    const days = wd.map((v, i) => [v, i]).filter(([v]) => v >= wmax * 0.85).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, i]) => WD_FULL[i]);
    const unit = (v) => plural(v, 'заказ', 'заказа', 'заказов');
    box.innerHTML = `${head}<p class="bt-sum">Чаще всего покупают <b>в ${days.join(' и в ')}</b>, <b>с ${hi * 3} до ${hi * 3 + 3} ч</b>. Выкладывайте сторис и Reels за час-два до этого — так их увидят перед покупкой.</p>
      <div class="two-bars"><div><small class="muted">По дням недели</small>${hbars(wd, WD, unit)}</div>
        <div><small class="muted">По времени суток, часы</small>${hbars(hr, hr.map((_, i) => `${i * 3}–${i * 3 + 3}`), unit)}</div></div>
      <p class="muted small">По ${list.length} ${unit(list.length)} за 4 месяца, по времени, когда заказ записан в приложение. Если вы записываете заказы позже, время будет неточным.</p>`;
  }

  // ---------- написать клиенту: строка с готовым сообщением ----------
  const marksGet = () => { try { return JSON.parse(lsGet('sk_reach') || '{}'); } catch { return {}; } };
  const markSet = (k) => { const m = marksGet(); m[k] = Date.now(); lsSet('sk_reach', JSON.stringify(m)); };
  function msgRow(c, msg, sub, key) {
    const wa = waNum(c.phone), nm = c.name || (c.insta ? '@' + c.insta : phoneRu(c.phone)), mk = marksGet()[key];
    return `<div class="wt${mk ? ' done' : ''}" data-mk="${esc(key)}"><a href="#/c/${c.id}" class="av">${initials(nm)}</a>
      <div class="wt-b"><b>${esc(nm)}</b><small>${sub}</small>${mk ? `<small class="ok-t">написали ${dayRu(isoDay(new Date(mk)))}</small>` : ''}</div>
      <div class="wt-a">${wa ? `<a class="icon-btn wa" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" data-sent aria-label="Написать в WhatsApp">${ic('chat')}</a>` : ''}
        ${c.insta ? `<a class="icon-btn" href="https://ig.me/m/${encodeURIComponent(c.insta)}" target="_blank" rel="noopener" data-sent data-copy="${esc(msg)}" aria-label="Написать в Direct">${ic('insta')}</a>` : ''}</div></div>`;
  }
  function wireMsgs(box) {
    box.onclick = (e) => {
      const a = e.target.closest('[data-sent]');
      if (!a) return;
      if (a.dataset.copy) { copy(a.dataset.copy); setTimeout(() => toast('Текст скопирован — вставьте его в Direct'), 50); }
      const row = a.closest('[data-mk]');
      markSet(row.dataset.mk); row.classList.add('done');
    };
  }

  // ---------- вернуть клиентов: давно не покупали и дни рождения ----------
  const MON_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const bdRu = (b) => `${+b.slice(3)} ${MON_G[+b.slice(0, 2) - 1]}`;
  const daysTo = (b, t) => {
    const t0 = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8), 12);
    let d = new Date(t0.getFullYear(), +b.slice(0, 2) - 1, +b.slice(3), 12);
    if (d < t0) d = new Date(t0.getFullYear() + 1, +b.slice(0, 2) - 1, +b.slice(3), 12);
    return Math.round((d - t0) / 864e5);
  };
  const sleepMsg = (c) => `Здравствуйте${c.name ? ', ' + c.name : ''}! Давно вас не видели 💕 У нас много новинок${c.size ? ` — подберём в вашем размере ${c.size}` : ''}. Прислать фото?${S.set.insta ? `\nВсе новинки: instagram.com/${S.set.insta}` : ''}${S.set.name ? '\n— ' + S.set.name : ''}`;
  const bdMsg = (c) => `${c.name || 'Здравствуйте'}, с днём рождения! 🎉 Желаем красоты, радости и любви 💕 В подарок — скидка 10% на любую покупку в течение недели.${S.set.name ? '\n— ' + S.set.name : ''}`;
  async function reachView(view, _, alive) {
    top('Вернуть клиентов');
    const d = await api('reach');
    if (!alive()) return;
    const days = S.f.rd || 60, t = d.today, year = t.slice(0, 4);
    const since = addDays(t, -days), M = marksGet();
    const sleep = d.clients.filter((c) => c.n > 0 && c.last < since && (c.phone || c.insta))
      .sort((a, b) => (!!M['s' + a.id] - !!M['s' + b.id]) || b.spent - a.spent).slice(0, 150);
    const bd = d.clients.filter((c) => c.birthday && (c.phone || c.insta)).map((c) => ({ ...c, in: daysTo(c.birthday, t) })).filter((c) => c.in <= 7).sort((a, b) => a.in - b.in);
    const when = (n) => (n === 0 ? '<span class="ok-t">сегодня 🎂</span>' : n === 1 ? 'завтра' : `через ${n} ${plural(n, 'день', 'дня', 'дней')}`);
    const ago = (day) => { const n = Math.round((new Date(t) - new Date(day)) / 864e5); return `${n} ${plural(n, 'день', 'дня', 'дней')} назад`; };
    view.innerHTML = `<p class="muted small">Напомните о себе тем, кто давно не покупал, и поздравьте с днём рождения — сообщение уже готово. Нажмите WhatsApp или Direct.</p>
      <section class="card"><h3>Дни рождения на неделе</h3><div class="wl" data-l="bd">${bd.length ? bd.map((c) => msgRow(c, bdMsg(c), `${when(c.in)} · ${bdRu(c.birthday)}`, `b${c.id}-${year}`)).join('')
        : '<p class="muted">На этой неделе дней рождения нет. Дату рождения можно вписать в карточке клиента.</p>'}</div></section>
      <section class="card"><div class="card-h"><h3>Давно не покупали</h3></div>
        <div class="chips">${[30, 60, 90, 180].map((n) => `<button class="chip${days === n ? ' on' : ''}" data-rd="${n}">больше ${n} дней</button>`).join('')}</div>
        <div class="wl" data-l="sl">${sleep.length ? sleep.map((c) => msgRow(c, sleepMsg(c), `последний заказ ${ago(c.last)} · ${c.n} ${plural(c.n, 'заказ', 'заказа', 'заказов')} на ${money(c.spent)}${c.size ? ' · размер ' + esc(c.size) : ''}`, 's' + c.id)).join('')
          : `<p class="muted">Таких клиентов нет — все покупали за последние ${days} дней 👍</p>`}</div></section>`;
    for (const b of $$('.wl', view)) wireMsgs(b);
    view.onclick = (e) => { const c = e.target.closest('[data-rd]'); if (c) { S.f.rd = +c.dataset.rd; render(); } };
  }

  // ---------- кому предложить товар ----------
  function offerSheet(p, d) {
    const sizes = (c) => (c.sizes.length ? `, есть ваш размер ${c.sizes.join(', ')}` : '');
    const msg = (c) => `Здравствуйте${c.name ? ', ' + c.name : ''}! У нас новинка 💕 ${p.name} — ${priceTxt(p)}${sizes(c)}. Прислать фото?${S.set.name ? '\n— ' + S.set.name : ''}`;
    const el = sheet('Кому предложить', `<p class="muted small">Клиенты, которые брали ${d.clients.some((c) => c.sizes.length) ? 'такие же размеры' : 'похожие товары'}, но этот товар ещё не покупали. Сначала можно сохранить картинку товара, потом нажать WhatsApp или Direct — текст уже готов.</p>
      <button class="btn wide" data-s="pic">${ic('image')} Картинка товара для отправки</button>
      <div class="wl">${d.clients.map((c) => msgRow(c, msg(c), [c.cat && d.category ? 'покупали: ' + esc(d.category.toLowerCase()) : '', c.sizes.length ? 'размер ' + esc(c.sizes.join(', ')) : '', 'последний заказ ' + dayRu(c.last)].filter(Boolean).join(' · '), `o${p.id}-${c.id}`)).join('')}</div>`, { wide: true });
    wireMsgs($('.wl', el));
    $('[data-s=pic]', el).onclick = (e) => run(e.currentTarget, async () => offerImage(await storyImage(p), 'Картинка товара', IMG_HINT));
  }

  // ---------- калькулятор закупки: юани / доллары + карго → себестоимость в сомах ----------
  function calcBox(root, onApply) {
    const st = { cur: 'cny', markup: '100' };
    try { Object.assign(st, JSON.parse(lsGet('sk_calc') || '{}')); } catch { /* */ }
    delete st.price; delete st.cn_ship; delete st.weight;
    const val = (k) => esc(st[k] ?? '');
    root.innerHTML = `<div class="calc">
      <div class="seg wide" role="group" aria-label="Валюта закупки"><button type="button" data-cur="cny">¥ Юани</button><button type="button" data-cur="usd">$ Доллары</button></div>
      <div class="grid2"><label class="fld"><span>Цена за 1 шт, <i data-cs></i></span><input data-k="price" inputmode="decimal" placeholder="0"></label>
        <label class="fld"><span>Доставка по Китаю за 1 шт, <i data-cs></i></span><input data-k="cn_ship" inputmode="decimal" placeholder="0"></label></div>
      <div class="grid2"><label class="fld" data-only="cny"><span>Курс юаня: сом за 1 ¥</span><input data-k="rate_cny" inputmode="decimal" value="${val('rate_cny')}"></label>
        <label class="fld"><span>Курс доллара: сом за 1 $</span><input data-k="rate_usd" inputmode="decimal" value="${val('rate_usd')}"></label></div>
      <div class="grid2"><label class="fld"><span>Вес 1 шт, кг</span><input data-k="weight" inputmode="decimal" placeholder="например, 0,4"></label>
        <label class="fld"><span>Карго: $ за 1 кг</span><input data-k="cargo" inputmode="decimal" value="${val('cargo')}"></label></div>
      <label class="fld"><span>Наценка, %</span><input data-k="markup" inputmode="decimal" value="${val('markup')}"></label>
      <div class="calc-out"></div>
      ${onApply ? '<button type="button" class="btn primary wide" data-s="apply" disabled>Вставить в товар</button>' : ''}</div>`;
    const n = (k) => parseNum(st[k]) || 0;
    let res = null;
    const draw = () => {
      $$('[data-cur]', root).forEach((b) => b.classList.toggle('on', b.dataset.cur === st.cur));
      $$('[data-cs]', root).forEach((x) => { x.textContent = st.cur === 'usd' ? '$' : '¥'; });
      $$('[data-only]', root).forEach((x) => { x.hidden = x.dataset.only !== st.cur; });
      const rate = st.cur === 'usd' ? n('rate_usd') : n('rate_cny'), buy = (n('price') + n('cn_ship')) * rate, cargo = n('weight') * n('cargo') * n('rate_usd');
      const cost = Math.round(buy + cargo), raw = cost * (1 + n('markup') / 100), price = raw >= 1000 ? Math.ceil(raw / 100) * 100 : Math.ceil(raw / 10) * 10;
      const out = $('.calc-out', root);
      if (!(rate > 0 && n('price') > 0)) { res = null; out.innerHTML = '<p class="muted">Впишите цену и курс — посчитаю себестоимость в сомах.</p>'; }
      else {
        res = { cost, price };
        out.innerHTML = `<div class="sums">
          <div><span>Закупка</span><b>${money(Math.round(buy))}</b></div>
          ${n('weight') && n('cargo') ? `<div><span>Карго (${num(n('weight'))} кг × ${num(n('cargo'))} $)</span><b>${n('rate_usd') ? money(Math.round(cargo)) : '<span class="neg">нужен курс доллара</span>'}</b></div>` : ''}
          <div class="big"><span>Себестоимость 1 шт</span><b>${money(cost)}</b></div>
          <div><span>Цена продажи (наценка ${num(n('markup'))}%)</span><b>${money(price)}</b></div>
          <div><span>Прибыль с 1 шт</span><b class="pos">${money(price - cost)}</b></div></div>`;
      }
      const ap = $('[data-s=apply]', root);
      if (ap) ap.disabled = !res;
      const keep = {};
      for (const k of ['cur', 'rate_cny', 'rate_usd', 'cargo', 'markup']) keep[k] = st[k];
      lsSet('sk_calc', JSON.stringify(keep));
    };
    root.oninput = (e) => { const k = e.target.dataset.k; if (k) { st[k] = e.target.value; draw(); } };
    root.onclick = (e) => {
      const b = e.target.closest('[data-cur]');
      if (b) { st.cur = b.dataset.cur; draw(); return; }
      if (e.target.closest('[data-s=apply]') && res) onApply(res);
    };
    draw();
  }
  function calcView(view) {
    top('Калькулятор закупки');
    view.innerHTML = `<p class="muted small">Для товаров из Китая: цена у поставщика, курс и карго за килограмм → себестоимость 1 штуки в сомах и цена продажи с вашей наценкой. Курсы и карго запоминаются.</p><section class="card"><div id="calc"></div></section>`;
    calcBox($('#calc', view), null);
  }

  // ---------- цифра на значке приложения: заказы, которые ждут отправки ----------
  const BADGE_OK = 'setAppBadge' in navigator;
  let badgeT;
  function scheduleBadge() { if (!BADGE_OK || !lsGet('sk_badge')) return; clearTimeout(badgeT); badgeT = setTimeout(updateBadge, 600); }
  async function updateBadge() {
    if (!BADGE_OK || !lsGet('sk_badge')) return;
    try { const { fresh } = await api('badge'); if (fresh) await navigator.setAppBadge(fresh); else await navigator.clearAppBadge(); } catch { /* нет разрешения */ }
  }
  function badgeCard(box) {
    const on = !!lsGet('sk_badge');
    if (!BADGE_OK) {
      box.innerHTML = `<p class="muted">${IOS && !STANDALONE ? 'Цифра на значке работает, когда Склад установлен на экран «Домой». Откройте его со значка и включите здесь.' : 'Этот телефон не умеет показывать цифру на значке приложения.'}</p>`;
      return;
    }
    box.innerHTML = `<p class="muted">На значке Склада будет цифра — сколько заказов ждут отправки, как непрочитанные в WhatsApp.${IOS ? ' iPhone попросит разрешить уведомления — разрешите, иначе цифра не появится. Сообщений приложение присылать не будет.' : ''}</p>
      <button class="btn ${on ? 'ghost' : 'primary'}" data-s="badge">${on ? 'Выключить цифру' : 'Включить цифру на значке'}</button>`;
    box.onclick = async (e) => {
      if (!e.target.closest('[data-s=badge]')) return;
      if (on) { lsDel('sk_badge'); try { await navigator.clearAppBadge(); } catch { /* */ } toast('Цифра выключена'); badgeCard(box); return; }
      if ('Notification' in window && Notification.permission !== 'granted') {
        let p = 'denied';
        try { p = await Notification.requestPermission(); } catch { /* */ }
        if (p !== 'granted' && IOS) { toast('Без разрешения уведомлений iPhone не покажет цифру', true); return; }
      }
      lsSet('sk_badge', '1'); await updateBadge(); toast('Цифра на значке включена'); badgeCard(box);
    };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateBadge(); });

  // ---------- достижения и салют ----------
  const ACH = [
    ['first', '🛍️', 'Первая продажа', (s) => [s.orders, 1]],
    ['o10', '✨', '10 продаж', (s) => [s.orders, 10]],
    ['o50', '🔥', '50 продаж', (s) => [s.orders, 50]],
    ['o100', '💯', '100 продаж', (s) => [s.orders, 100]],
    ['o500', '🚀', '500 продаж', (s) => [s.orders, 500]],
    ['o1000', '👑', '1000 продаж', (s) => [s.orders, 1000]],
    ['r100k', '💰', 'Выручка 100 000', (s) => [s.revenue, 1e5]],
    ['r1m', '💎', 'Выручка 1 000 000', (s) => [s.revenue, 1e6]],
    ['rep10', '💕', '10 постоянных клиентов', (s) => [s.repeat, 10]],
    ['streak7', '📅', 'Продажи 7 дней подряд', (s) => [s.streak, 7]],
    ['goal', '🎯', 'Цель месяца выполнена', (s) => [s.goals, 1]],
    ['record', '🏆', 'Рекордный день', (s) => [s.records, 1]],
  ];
  const achTitle = (t) => (/^Выручка/.test(t) ? `${t} ${cur()}` : t);
  const evGet = () => { try { return JSON.parse(lsGet('sk_ev') || '{}'); } catch { return {}; } };
  function streakOf(days, t) {
    const set = new Set(days.map((x) => x[0]));
    let d = set.has(t) ? t : addDays(t, -1), n = 0;
    while (set.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }
  const achStats = (st, ev) => ({ orders: st.orders, revenue: st.revenue, repeat: st.repeat, streak: streakOf(st.days, st.today), goals: (ev.goal || []).length, records: (ev.rec || []).length });
  // при первом запуске уже заработанное отмечается молча — салют только за новое
  async function achInit() {
    if (lsGet('sk_ach')) return;
    try {
      const st = await api('stats'), s = achStats(st, evGet()), seen = {};
      for (const [id, , , fn] of ACH) { const [v, n] = fn(s); if (v >= n && st.orders) seen[id] = Date.now(); }
      lsSet('sk_ach', JSON.stringify(seen));
    } catch { /* */ }
  }
  async function celebrate() {
    let st;
    try { st = await api('stats'); } catch { return; }
    const ev = evGet(), t = st.today, m = t.slice(0, 7), msgs = [];
    ev.goal ||= []; ev.rec ||= []; ev.mb ||= [];
    const todayG = st.days.find((x) => x[0] === t)?.[1] || 0, prev = st.days.filter((x) => x[0] !== t);
    const goal = +S.set.goal || 0, monthG = st.days.filter((x) => x[0].startsWith(m)).reduce((a, x) => a + x[1], 0);
    if (goal && monthG >= goal && !ev.goal.includes(m)) { ev.goal.push(m); msgs.push(['🎯', `Цель на ${MONTHS[+m.slice(5) - 1].toLowerCase()} выполнена!`, `${money(monthG)} из ${money(goal)}`]); }
    const best = Math.max(0, ...prev.map((x) => x[1])), mp = prev.filter((x) => x[0].startsWith(m)), mbest = Math.max(0, ...mp.map((x) => x[1]));
    if (prev.length >= 7 && todayG > best && !ev.rec.includes(t)) { ev.rec.push(t); msgs.push(['🏆', 'Рекорд! Лучший день за всё время', `${money(todayG)} за сегодня`]); }
    else if (mp.length >= 3 && todayG > mbest && !ev.mb.includes(t) && !ev.rec.includes(t)) { ev.mb.push(t); msgs.push(['⭐', 'Лучший день месяца!', `${money(todayG)} за сегодня`]); }
    lsSet('sk_ev', JSON.stringify(ev));
    const s = achStats(st, ev), seenRaw = lsGet('sk_ach');
    let seen = {};
    try { seen = JSON.parse(seenRaw || '{}'); } catch { /* */ }
    for (const [id, icon, title, fn] of ACH) {
      const [v, n] = fn(s);
      // за цель и рекорд уже поздравили выше — второй раз то же самое не показываем
      if (v >= n && !seen[id]) { seen[id] = Date.now(); if (!(id === 'goal' && msgs.some((x) => x[0] === '🎯')) && !(id === 'record' && msgs.some((x) => x[0] === '🏆'))) msgs.push([icon, 'Новое достижение!', achTitle(title)]); }
    }
    lsSet('sk_ach', JSON.stringify(seen));
    if (!msgs.length) return;
    confetti();
    const el = sheet('Поздравляем!', `${msgs.map(([i, a, b]) => `<div class="win"><span class="win-i">${i}</span><b>${esc(a)}</b><small>${esc(b)}</small></div>`).join('')}
      <div class="row-btns"><a class="btn ghost" href="#/ach">Все достижения</a><button class="btn primary" data-close>Ура! 🎉</button></div>`);
    void el;
  }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), Wd = innerWidth, Hd = innerHeight;
    c.className = 'confetti'; c.width = Wd * dpr; c.height = Hd * dpr; document.body.append(c);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const C = ['#ec4f86', '#b9378f', '#6b3fd4', '#ffd84d', '#4fd1a5', '#5aa9ff'];
    const P = Array.from({ length: 170 }, () => ({ x: Wd / 2 + (Math.random() - 0.5) * 90, y: Hd * 0.38, vx: (Math.random() - 0.5) * 15, vy: -Math.random() * 15 - 5, s: 6 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: C[Math.floor(Math.random() * C.length)] }));
    const t0 = performance.now();
    const step = (now) => {
      const k = (now - t0) / 1000;
      g.clearRect(0, 0, Wd, Hd);
      g.globalAlpha = Math.max(0, 1 - Math.max(0, k - 1.9) / 0.9);
      for (const p of P) { p.vy += 0.36; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (k < 2.8) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  }
  async function achView(view, _, alive) {
    top('Достижения');
    const st = await api('stats');
    if (!alive()) return;
    const ev = evGet(), s = achStats(st, ev);
    let seen = {};
    try { seen = JSON.parse(lsGet('sk_ach') || '{}'); } catch { /* */ }
    const best = st.days.reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0]);
    view.innerHTML = `<div class="mini">
        <div><span>Всего продаж</span><b>${num(s.orders)}</b></div><div><span>Выручка за всё время</span><b>${money(s.revenue)}</b></div>
        <div><span>Лучший день</span><b>${best[0] ? money(best[1]) : '—'}</b>${best[0] ? `<small class="muted">${dayRu(best[0])}</small>` : ''}</div>
        <div><span>Продажи подряд</span><b>${s.streak} ${plural(s.streak, 'день', 'дня', 'дней')}</b></div></div>
      <div class="ach">${ACH.map(([id, icon, title, fn]) => {
        const [v, n] = fn(s), done = v >= n;
        return `<div class="ach-i${done ? ' on' : ''}"><span class="ach-e">${icon}</span><b>${esc(achTitle(title))}</b>
          <small>${done ? (seen[id] ? 'получено ' + dayRu(isoDay(new Date(seen[id]))) : 'получено') : n === 1 ? 'ещё впереди' : `${num(Math.min(v, n))} из ${num(n)}`}</small>${done ? '' : `<i style="width:${Math.round(Math.min(1, v / n) * 100)}%"></i>`}</div>`;
      }).join('')}</div>
      <p class="muted small">За новые достижения, выполненную цель и рекордный день Склад устроит салют сразу после продажи.</p>`;
  }

  const VIEWS = { reach: reachView, calc: calcView, ach: achView, waits: waitsView, restock: restockView, '': homeView, products: productsView, p: productView, sell: sellView, orders: ordersView, o: orderView, clients: clientsView, c: clientView, report: reportView, expenses: expensesView, settings: settingsView, more: moreView };

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (pinData()) lock();
  render();
  setTimeout(() => { achInit(); updateBadge(); }, 2000);
})();
