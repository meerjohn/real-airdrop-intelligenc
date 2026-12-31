// Administration. Every change is written to the audit log with the name of whoever made it.
const T = require('./treasury'), P = require('./points'), Ref = require('./referrals'), Settings = require('./settings');
const { notify, audit } = require('./notify');
const { fail } = require('./db');
// What each staff role may open. "admin" may do everything; only admins assign roles.
const ROLES = { admin: ['*'], verifier: ['campaigns', 'participants', 'campaignSave', 'campaignState', 'campaignAI', 'participation', 'alerts'], moderator: ['videos', 'content', 'nfts'], support: ['tickets'] };
function create({ db, files, pay, nft, campaigns, support }) {
  const need = (changed) => changed || fail('NOT_FOUND', 'Nothing to change.', 404);
  const who = "COALESCE(NULLIF(u.username,''),u.uid) AS name, u.email";
  const GET = {
    campaigns: () => campaigns.all(),
    participants: (q) => campaigns.participants(q),
    tickets: () => support.queue(),
    // Signals for a person to look at. None of them is proof of abuse on its own.
    alerts: async () => ({
      sharedNetwork: await db.all("SELECT COUNT(*) AS accounts, string_agg(uid, ', ' ORDER BY createdAt) AS members FROM users WHERE signupIp IS NOT NULL GROUP BY signupIp HAVING COUNT(*) >= 3 ORDER BY 1 DESC LIMIT 50"),
      sameProof: await db.all("SELECT c.name, p.proof, COUNT(*) AS accounts, string_agg(u.uid, ', ') AS members FROM participations p JOIN users u ON u.id=p.userId JOIN campaigns c ON c.id=p.campaign WHERE p.proof <> '' GROUP BY c.name, p.campaign, p.proof HAVING COUNT(*) > 1 LIMIT 50"),
      referrals: await db.all('SELECT a.uid AS referrer, COUNT(*) AS accounts, string_agg(b.uid, \', \') AS members FROM referrals r JOIN users a ON a.id=r.referrer JOIN users b ON b.id=r.referee WHERE a.signupIp = b.signupIp GROUP BY a.uid ORDER BY 2 DESC LIMIT 50'),
      lockouts: await db.all('SELECT uid, failedLogins, lockedUntil FROM users WHERE failedLogins >= 5 ORDER BY lockedUntil DESC LIMIT 50'),
      highRisk: (await db.all("SELECT id,name,state,risks FROM campaigns WHERE state NOT IN ('rejected','completed')")).filter((c) => c.risks.includes('"high"')).map((c) => ({ id: c.id, name: c.name, state: c.state })),
    }),
    stats: async () => {
      const out = {};
      for (const [k, sql] of Object.entries({ users: 'SELECT COUNT(*) AS n FROM users', confirmed: 'SELECT COUNT(*) AS n FROM users WHERE emailVerifiedAt IS NOT NULL', wallets: 'SELECT COUNT(*) AS n FROM users WHERE wallet IS NOT NULL',
        pendingReviews: "SELECT COUNT(*) AS n FROM completions WHERE status='pending'", pendingVideos: "SELECT COUNT(*) AS n FROM videos WHERE status='pending'", openReports: 'SELECT COUNT(*) AS n FROM reports WHERE resolvedBy IS NULL',
        points: 'SELECT COALESCE(SUM(points),0) AS n FROM ledger', referrals: 'SELECT COUNT(*) AS n FROM referrals', nfts: "SELECT COUNT(*) AS n FROM nfts WHERE status<>'pending'", games: 'SELECT (SELECT COUNT(*) FROM game_runs) + (SELECT COUNT(*) FROM challenges WHERE finishedAt IS NOT NULL) AS n' })) out[k] = Number((await db.one(sql)).n);
      return out;
    },
    users: (q) => db.all(`SELECT u.id,u.uid,u.email,u.username,u.role,u.status,u.wallet,u.createdAt,u.seenAt,u.emailVerifiedAt,u.verifiedAt,u.signupIp,
      (SELECT COALESCE(SUM(points),0) FROM ledger l WHERE l.userId=u.id) AS points, (SELECT COALESCE(SUM(points),0) FROM game_points g WHERE g.userId=u.id) AS gamePoints
      FROM users u WHERE ? = '' OR lower(COALESCE(u.email,'')) LIKE ? OR lower(COALESCE(u.username,'')) LIKE ? OR lower(u.uid) LIKE ? ORDER BY u.seenAt DESC LIMIT 200`, q, ...Array(3).fill('%' + q + '%')),
    tasks: () => P.tasks(db),
    reviews: () => db.all(`SELECT c.*, ${who} FROM completions c JOIN users u ON u.id=c.userId WHERE c.status='pending' ORDER BY c.id LIMIT 200`),
    points: () => db.all(`SELECT l.*, ${who} FROM ledger l JOIN users u ON u.id=l.userId ORDER BY l.id DESC LIMIT 300`),
    games: async () => ({ arcade: await db.all(`SELECT g.game,g.mode,g.key,g.score,g.won,g.at, ${who} FROM game_runs g JOIN users u ON u.id=g.userId ORDER BY g.id DESC LIMIT 100`), challenges: await db.all(`SELECT c.game,c.difficulty,c.score,c.won,c.points,c.finishedAt - c.startedAt AS ms,c.startedAt AS at, ${who} FROM challenges c JOIN users u ON u.id=c.userId WHERE c.finishedAt IS NOT NULL ORDER BY c.startedAt DESC LIMIT 100`) }),
    referrals: async () => ({ config: await Ref.config(db), links: await db.all('SELECT a.uid AS referrer, b.uid AS referee, r.at, r.qualifiedAt, a.signupIp = b.signupIp AS sameNetwork FROM referrals r JOIN users a ON a.id=r.referrer JOIN users b ON b.id=r.referee ORDER BY r.at DESC LIMIT 300'), commissions: await db.all('SELECT * FROM commissions ORDER BY id DESC LIMIT 300') }),
    videos: async () => (await db.all(`SELECT v.*, ${who} FROM videos v JOIN users u ON u.id=v.userId WHERE v.status<>'removed' ORDER BY (v.status='pending') DESC, v.id DESC LIMIT 100`)).map((v) => ({ ...v, url: '/media/' + v.file })),
    content: async () => ({ reports: await db.all(`SELECT r.*, ${who} FROM reports r JOIN users u ON u.id=r.userId WHERE r.resolvedBy IS NULL ORDER BY r.id LIMIT 100`), posts: await db.all(`SELECT p.*, ${who} FROM posts p JOIN users u ON u.id=p.userId ORDER BY p.id DESC LIMIT 100`), comments: await db.all(`SELECT c.*, ${who} FROM comments c JOIN users u ON u.id=c.userId ORDER BY c.id DESC LIMIT 100`) }),
    nfts: async () => (await db.all(`SELECT n.*, ${who} FROM nfts n JOIN users u ON u.id=n.userId ORDER BY n.id DESC LIMIT 200`)).map((n) => ({ ...n, image: '/media/' + n.file })),
    settings: () => Settings.all(db),
    refunds: () => pay.refunds(),
    treasury: () => T.balances(db),
    audit: () => db.all('SELECT * FROM audit ORDER BY id DESC LIMIT 200'),
  };
  const logged = (name, fn) => async (actor, b) => { const r = await fn(actor, b); await audit(db, actor, name, b); return r; };
  const POST = {
    tasks: logged('task', (a, b) => P.saveTask(db, b)),
    reviews: (a, b) => P.review(db, a, b.id, b.approve === true),
    points: (a, b) => P.adjust(db, a, b.userId, b.points, b.reason),
    users: logged('user', async (a, b) => {
      if (b.action === 'ban' || b.action === 'unban') {
        need(await db.run("UPDATE users SET status=? WHERE id=? AND role<>'admin' AND status<>'deleted'", b.action === 'ban' ? 'banned' : 'active', b.id));
        if (b.action === 'ban') await db.run('DELETE FROM sessions WHERE userId=?', b.id);
      } else if (b.action === 'verify' || b.action === 'unverify') { need(await db.run("UPDATE users SET verifiedAt=? WHERE id=? AND status<>'deleted'", b.action === 'verify' ? Date.now() : null, b.id)); if (b.action === 'verify') await notify(db, b.id, 'account', 'Your identity verification is complete.'); }
      else if (b.action === 'role') {
        if (!['user', ...Object.keys(ROLES)].includes(b.role)) fail('BAD_ROLE', 'Unknown role.', 400);
        need(await db.run("UPDATE users SET role=? WHERE id=? AND status='active' AND emailVerifiedAt IS NOT NULL", b.role, b.id));
        await db.run('DELETE FROM sessions WHERE userId=?', b.id);
      } else fail('BAD_ACTION', 'Unknown action.', 400);
    }),
    campaignSave: logged('campaign', (a, b) => campaigns.save(a, b)),
    campaignState: logged('campaign-state', (a, b) => campaigns.move(a, b)),
    campaignAI: logged('campaign-ai', (a, b) => campaigns.aiReview(a, b)),
    participation: logged('participation', (a, b) => campaigns.decide(a, b)),
    tickets: logged('ticket', (a, b) => support.answer(a, b)),
    videos: logged('video', async (a, b) => {
      const v = (await db.one('SELECT * FROM videos WHERE id=?', b.id)) || fail('NOT_FOUND', 'No such video.', 404);
      if (b.action === 'approve') { need(await db.run("UPDATE videos SET status='live' WHERE id=? AND status='pending'", v.id)); await files.publish(v.file); await notify(db, v.userId, 'video', 'Your video was approved and is now live.', { ref: 'video:' + v.id }); }
      else if (b.action === 'remove') { await db.run("UPDATE videos SET status='removed' WHERE id=?", v.id); await files.remove(v.file); await notify(db, v.userId, 'video', 'Your video was removed by a moderator.'); }
      else fail('BAD_ACTION', 'Unknown action.', 400);
    }),
    content: logged('content', async (a, b) => {
      const table = { post: 'posts', comment: 'comments', video: 'videos' }[b.kind] || fail('BAD_TARGET', 'Unknown item.', 400);
      if (b.action === 'remove') await db.run(`UPDATE ${table} SET status='removed' WHERE id=?`, b.id);
      await db.run('UPDATE reports SET resolvedBy=? WHERE kind=? AND target=?', a, b.kind, b.id);
    }),
    nfts: logged('nft', async (a, b) => {
      // Hiding removes it from this site only. Nothing on the blockchain changes.
      const n = (await db.one('SELECT * FROM nfts WHERE id=?', b.id)) || fail('NOT_FOUND', 'No such NFT.', 404);
      await db.run('UPDATE nfts SET status=? WHERE id=?', b.action === 'hide' ? 'hidden' : 'owned', n.id);
      await files.publish(n.file, b.action !== 'hide');
      if (b.action !== 'hide') await nft.sync(n.id);
    }),
    settings: logged('settings', (a, b) => Settings.set(db, b.key, b.value)),
    referrals: logged('referral-rule', (a, b) => Ref.setConfig(db, b)),
    commissions: logged('commission', (a, b) => Ref.review(db, a, b.id, b.approve === true)),
    purchases: (a, b) => T.recordPurchase(db, a, b),
    allocations: async (a, b) => ({ id: await T.allocate(db, a, b) }),
    approve: (a, b) => T.approve(db, a, b.id),
    distributions: (a, b) => T.recordDistribution(db, a, b),
  };
  return { GET, POST };
}
module.exports = { create, ROLES };
