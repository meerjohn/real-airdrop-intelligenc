// PostgreSQL access (Supabase, Neon, Render or any Postgres). Queries use ? placeholders.
const { Pool, types } = require('pg');
types.setTypeParser(20, Number); // bigint: timestamps and counts fit safely in a number
types.setTypeParser(1700, Number);
// Column names are camelCase; Postgres folds unquoted names to lower case, so quote them here.
function prepare(sql) {
  let n = 0;
  return sql.split(/('(?:[^']|'')*')/).map((part, i) => (i % 2 ? part : part.replace(/(?<!")\b[a-z]+[A-Z]\w*\b(?!")/g, '"$&"').replace(/\?/g, () => '$' + ++n))).join('');
}
const api = (client) => {
  const run = async (sql, ...p) => client.query(prepare(sql), p);
  return {
    all: async (sql, ...p) => (await run(sql, ...p)).rows,
    one: async (sql, ...p) => (await run(sql, ...p)).rows[0],
    run: async (sql, ...p) => (await run(sql, ...p)).rowCount,
  };
};
function open(url, { schema, ssl } = {}) {
  if (!url) throw new Error('DATABASE_URL is required. Create a PostgreSQL database and set its connection string.');
  const local = /localhost|127\.0\.0\.1|host=%2F|@\/|host=\//.test(url);
  const pool = new Pool({ connectionString: url, max: 10, ssl: ssl ?? (local ? false : { rejectUnauthorized: false }), options: schema ? `-c search_path=${schema}` : undefined });
  return {
    ...api(pool),
    // Serialises writers that share a lock name, inside one transaction.
    async tx(fn, lock) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        if (lock) await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [lock]);
        const r = await fn(api(c));
        await c.query('COMMIT');
        return r;
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    exec: (sql) => pool.query(prepare(sql)),
    close: () => pool.end(),
  };
}
const fail = (code, message, status = 409) => { throw Object.assign(new Error(message), { code, status, public: true }); };
module.exports = { open, fail, prepare };
