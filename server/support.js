// Help desk: members open tickets, the team answers.
const { fail } = require('./db');
const { notify } = require('./notify');
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, max);
function create({ db }) {
  const withMessages = async (tickets) => {
    if (!tickets.length) return [];
    const msgs = await db.all(`SELECT ticket,author,body,at FROM ticket_messages WHERE ticket IN (${tickets.map(() => '?').join(',')}) ORDER BY id`, ...tickets.map((t) => t.id));
    return tickets.map((t) => ({ ...t, userId: undefined, messages: msgs.filter((m) => m.ticket === t.id) }));
  };
  const add = (ticket, author, body) => db.run('INSERT INTO ticket_messages(ticket,author,body,at) VALUES(?,?,?,?)', ticket, author, body, Date.now());
  const mine = async (userId) => withMessages(await db.all('SELECT * FROM tickets WHERE userId=? ORDER BY updatedAt DESC LIMIT 30', userId));
  async function open(user, b) {
    const subject = text(b.subject, 120), body = text(b.body, 2000);
    if (!subject || !body) fail('EMPTY', 'Add a subject and a message.', 400);
    if ((await db.one("SELECT COUNT(*) AS n FROM tickets WHERE userId=? AND status<>'closed'", user.id)).n >= 5) fail('TOO_MANY', 'You already have five open requests.', 429);
    const t = await db.one('INSERT INTO tickets(userId,subject,createdAt,updatedAt) VALUES(?,?,?,?) RETURNING id', user.id, subject, Date.now(), Date.now());
    await add(t.id, 'member', body);
    return { id: t.id };
  }
  async function reply(user, b) {
    const body = text(b.body, 2000);
    const t = await db.one('SELECT * FROM tickets WHERE id=? AND userId=?', Number(b.id) || 0, user.id);
    if (!t || t.status === 'closed') fail('NOT_FOUND', 'That request is closed or does not exist.', 404);
    if (!body) fail('EMPTY', 'Write a message.', 400);
    if ((await db.one('SELECT COUNT(*) AS n FROM ticket_messages WHERE ticket=?', t.id)).n >= 50) fail('TOO_MANY', 'This request is too long. Open a new one.', 429);
    await add(t.id, 'member', body);
    await db.run("UPDATE tickets SET status='open', updatedAt=? WHERE id=?", Date.now(), t.id);
    return {};
  }
  const queue = async () => withMessages(await db.all("SELECT t.*, COALESCE(NULLIF(u.username,''),u.uid) AS name, u.email FROM tickets t JOIN users u ON u.id=t.userId ORDER BY (t.status='open') DESC, t.updatedAt DESC LIMIT 100"));
  async function answer(actor, b) {
    const t = (await db.one('SELECT * FROM tickets WHERE id=?', Number(b.id) || 0)) || fail('NOT_FOUND', 'No such request.', 404);
    const body = text(b.body, 2000);
    if (body) { await add(t.id, 'team', body); await notify(db, t.userId, 'support', 'Support replied: ' + t.subject); }
    else if (!b.close) fail('EMPTY', 'Write a reply.', 400);
    await db.run('UPDATE tickets SET status=?, updatedAt=? WHERE id=?', b.close ? 'closed' : 'answered', Date.now(), t.id);
  }
  return { mine, open, reply, queue, answer };
}
module.exports = { create };
