// Values an administrator may change. Every reward goes through these limits.
const { fail } = require('./db');
const DEFAULTS = {
  links: {}, hidden: [],
  referral: { rule: 'joined', percent: 0 },
  rewardTiers: { small: [2, 5], normal: [5, 10], difficult: [10, 15], special: [15, 25] },
  dailyTaskCap: 100,
  arcade: { levels: [2, 2, 3, 3, 4, 4, 5, 5, 8, 8], daily: 5, cap: 25 },
  challenges: { easy: 2, medium: 5, hard: 10, expert: 15, cap: 30 },
  videoReview: true,
  aiDailyLimit: 5,
};
const get = async (db, key) => {
  const r = await db.one('SELECT value FROM settings WHERE key=?', key);
  return r ? JSON.parse(r.value) : structuredClone(DEFAULTS[key]);
};
const all = async (db) => ({ ...structuredClone(DEFAULTS), ...Object.fromEntries((await db.all('SELECT key,value FROM settings')).map((r) => [r.key, JSON.parse(r.value)])) });
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const CHECK = {
  links: (v) => v && typeof v === 'object' && Object.values(v).every((u) => /^https:\/\//.test(u)),
  hidden: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'),
  referral: (v) => ['joined', 'verified'].includes(v?.rule) && v.percent >= 0 && v.percent <= 100,
  rewardTiers: (v) => ['small', 'normal', 'difficult', 'special'].every((k) => Array.isArray(v?.[k]) && int(v[k][0], 0, 100) && int(v[k][1], v[k][0], 100)),
  dailyTaskCap: (v) => int(v, 0, 1000),
  arcade: (v) => Array.isArray(v?.levels) && v.levels.length === 10 && v.levels.every((n) => int(n, 0, 25)) && int(v.daily, 0, 25) && int(v.cap, 0, 200),
  challenges: (v) => ['easy', 'medium', 'hard', 'expert'].every((k) => int(v?.[k], 0, 25)) && int(v.cap, 0, 200),
  videoReview: (v) => typeof v === 'boolean',
  aiDailyLimit: (v) => int(v, 0, 100),
};
async function set(db, key, value) {
  if (!CHECK[key] || !CHECK[key](value)) fail('BAD_SETTING', 'That value is not allowed for ' + key + '.', 400);
  await db.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, JSON.stringify(value));
}
module.exports = { DEFAULTS, get, all, set };
