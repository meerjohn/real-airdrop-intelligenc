const { DatabaseSync } = require('node:sqlite');
function open(path = ':memory:') {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS slots(number INTEGER PRIMARY KEY, capacity INTEGER NOT NULL, filled INTEGER NOT NULL DEFAULT 0 CHECK(filled<=capacity), status TEXT NOT NULL, campaign TEXT, openedAt INTEGER, closedAt INTEGER);
  CREATE TABLE IF NOT EXISTS entries(code TEXT PRIMARY KEY, wallet TEXT NOT NULL, slot INTEGER NOT NULL REFERENCES slots(number), campaign TEXT NOT NULL, entry TEXT NOT NULL, walletVerified INTEGER NOT NULL, registeredAt INTEGER NOT NULL, UNIQUE(slot,wallet), UNIQUE(slot,entry));
  CREATE TABLE IF NOT EXISTS purchases(id INTEGER PRIMARY KEY, asset TEXT NOT NULL, units TEXT NOT NULL, txHash TEXT NOT NULL UNIQUE, verifiedBy TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS allocations(id INTEGER PRIMARY KEY, slot INTEGER NOT NULL, asset TEXT NOT NULL, perEntry TEXT NOT NULL, total TEXT NOT NULL, status TEXT NOT NULL, approvedBy TEXT, at INTEGER NOT NULL, UNIQUE(slot,asset));
  CREATE TABLE IF NOT EXISTS distributions(id INTEGER PRIMARY KEY, allocation INTEGER NOT NULL REFERENCES allocations(id), code TEXT NOT NULL REFERENCES entries(code), units TEXT NOT NULL, status TEXT NOT NULL, txHash TEXT, error TEXT, at INTEGER NOT NULL);
  CREATE UNIQUE INDEX IF NOT EXISTS one_payment ON distributions(allocation,code) WHERE status='confirmed';
  CREATE UNIQUE INDEX IF NOT EXISTS one_tx ON distributions(txHash,code,allocation) WHERE txHash IS NOT NULL;
  CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL);`);
  return db;
}
const tx = (db, fn) => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
module.exports = { open, tx };
