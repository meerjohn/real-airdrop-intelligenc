// A member's own data: download it, or delete the account.
const { fail } = require('./db');
function create({ db, files, checkPassword }) {
  async function exportData(user) {
    const q = (sql) => db.all(sql, user.id);
    return {
      account: { email: user.email, memberId: user.uid, username: user.username, fullName: user.fullName, bio: user.bio, wallet: user.wallet, createdAt: user.createdAt, verifiedAt: user.verifiedAt },
      points: await q('SELECT points,reason,at FROM ledger WHERE userId=?'), tasks: await q('SELECT task,period,status,proof,points,at FROM completions WHERE userId=?'),
      slotEntries: await q('SELECT code,slot,campaign,entry,wallet,registeredAt FROM entries WHERE userId=?'),
      campaigns: await q('SELECT campaign,wallet,proof,eligibility,verification,reward,amount,distribution,txHash,joinedAt FROM participations WHERE userId=?'),
      posts: await q('SELECT body,status,createdAt FROM posts WHERE userId=?'), videos: await q('SELECT caption,status,createdAt FROM videos WHERE userId=?'),
      comments: await q('SELECT body,status,createdAt FROM comments WHERE userId=?'), aiPrompts: await q('SELECT prompt,status,at FROM ai_jobs WHERE userId=?'),
      support: await q('SELECT t.subject,m.author,m.body,m.at FROM tickets t JOIN ticket_messages m ON m.ticket=t.id WHERE t.userId=?'),
      signIns: await q('SELECT createdAt,expiresAt,agent FROM sessions WHERE userId=?'),
    };
  }
  // Personal details are erased. Seat, payment, point and reward records stay under an anonymous ID.
  async function remove(user, password) {
    if (!(await checkPassword(String(password || '').slice(0, 200), user.passHash))) fail('BAD_LOGIN', 'The password is incorrect.', 401);
    if (user.role === 'admin') fail('ADMIN', 'Remove the administrator role before deleting this account.');
    const uploads = [...await db.all('SELECT file FROM videos WHERE userId=?', user.id), ...await db.all('SELECT file FROM posts WHERE userId=? AND file IS NOT NULL', user.id), ...await db.all('SELECT source AS file FROM ai_jobs WHERE userId=? AND source IS NOT NULL', user.id)];
    await db.tx(async (t) => {
      for (const sql of ['DELETE FROM sessions WHERE userId=?', 'DELETE FROM email_tokens WHERE userId=?', 'DELETE FROM notifications WHERE userId=?', 'DELETE FROM follows WHERE follower=?', 'DELETE FROM follows WHERE followee=?', 'DELETE FROM likes WHERE userId=?', 'DELETE FROM ai_jobs WHERE userId=?',
        "UPDATE posts SET body='', file=NULL, status='removed' WHERE userId=?", "UPDATE videos SET caption='', status='removed' WHERE userId=?", "UPDATE comments SET body='', status='removed' WHERE userId=?",
        'DELETE FROM ticket_messages WHERE ticket IN (SELECT id FROM tickets WHERE userId=?)', 'DELETE FROM tickets WHERE userId=?', "UPDATE participations SET proof='' WHERE userId=?", "UPDATE completions SET proof='' WHERE userId=?",
        "UPDATE users SET email=NULL, passHash=NULL, emailVerifiedAt=NULL, verifiedAt=NULL, wallet=NULL, username='', fullName='', bio='', avatar=NULL, signupIp=NULL, status='deleted' WHERE id=?"]) await t.run(sql, user.id);
    });
    for (const u of uploads) await files.remove(u.file).catch((e) => console.error(e));
  }
  return { exportData, remove };
}
module.exports = { create };
