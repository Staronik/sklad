// Обёртка над sql.js (SQLite в браузере) с тем же интерфейсом, что у Cloudflare D1:
// DB.prepare(sql).bind(...).all() / .first() / .run(), DB.batch([...]) — одной транзакцией.
// onWrite() вызывается после каждого изменения — по нему база сохраняется в память телефона.

const isWrite = (sql) => !/^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql);
const norm = (v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v instanceof ArrayBuffer ? new Uint8Array(v) : v);

export function d1(db, onWrite = () => {}) {
  const runOne = ({ sql, binds }) => {
    const st = db.prepare(sql);
    const results = [];
    try {
      st.bind(binds.map(norm));
      while (st.step()) results.push(st.getAsObject());
    } finally { st.free(); }
    const w = isWrite(sql);
    const meta = { changes: w ? db.getRowsModified() : 0, last_row_id: w ? db.exec('SELECT last_insert_rowid()')[0].values[0][0] : 0 };
    return { results, meta, success: true };
  };
  class Stmt {
    constructor(sql, binds = []) { this.sql = sql; this.binds = binds; }
    bind(...b) { return new Stmt(this.sql, b); }
    async all() { const r = runOne(this); if (isWrite(this.sql)) onWrite(); return r; }
    async first() { return (await this.all()).results[0] ?? null; }
    async run() { return this.all(); }
  }
  return {
    prepare: (sql) => new Stmt(sql),
    async batch(stmts) {
      db.exec('BEGIN');
      let out;
      try { out = stmts.map(runOne); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
      if (stmts.some((s) => isWrite(s.sql))) onWrite();
      return out;
    },
  };
}

// схема: миграции по порядку, номер последней хранится в PRAGMA user_version
export function migrate(db, migrations) {
  const v = db.exec('PRAGMA user_version')[0].values[0][0];
  for (let i = v; i < migrations.length; i++) {
    db.exec('BEGIN');
    try { db.exec(migrations[i]); db.exec(`PRAGMA user_version = ${i + 1}`); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
  return migrations.length > v;
}
