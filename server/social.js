// Profiles, follows, posts, videos, comments, likes, reports and notifications.
const { fail } = require('./db');
const { notify } = require('./notify');
const NAME = "COALESCE(NULLIF(u.username,''),u.uid) AS name, u.uid AS uid, u.avatar AS avatar";
const PAGE = 10;
const clean = (s, max, what) => {
  const v = String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim();
  if (!v) fail('EMPTY', `Write ${what} first.`, 400);
  if (v.length > max) fail('TOO_LONG', `Keep it under ${max} characters.`, 400);
  return v;
};
function create({ db, files }) {
  async function throttle(table, userId, perHour, column = 'createdAt') {
    if ((await db.one(`SELECT COUNT(*) AS n FROM ${table} WHERE userId=? AND ${column}>?`, userId, Date.now() - 3600000)).n >= perHour) fail('SLOW_DOWN', 'You are doing that too often. Try again later.', 429);
  }
  const KIND = { post: 'posts', video: 'videos', comment: 'comments' };
  // Live content only, unless it is the viewer's own.
  const target = async (kind, id, viewer) => {
    if (!KIND[kind]) fail('BAD_TARGET', 'Unknown item.', 400);
    const r = await db.one(`SELECT * FROM ${KIND[kind]} WHERE id=?`, Number(id) || 0);
    if (!r || (r.status !== 'live' && r.userId !== viewer)) fail('GONE', 'That item is no longer available.', 404);
    return r;
  };
  const counts = (kind) => `(SELECT COUNT(*) FROM likes l WHERE l.kind='${kind}' AND l.target=x.id) AS likes,
    (SELECT COUNT(*) FROM comments c WHERE c.kind='${kind}' AND c.target=x.id AND c.status='live') AS comments,
    EXISTS(SELECT 1 FROM likes l WHERE l.kind='${kind}' AND l.target=x.id AND l.userId=?) AS liked,
    EXISTS(SELECT 1 FROM follows f WHERE f.follower=? AND f.followee=x.userId) AS following`;
  const shape = (viewer) => (r) => ({ ...r, userId: undefined, file: r.file ? '/media/' + r.file : null, mine: r.userId === viewer });
  async function feed(kind, viewer, { before, filter, uid } = {}) {
    const where = [], args = [viewer || '', viewer || ''];
    if (filter === 'mine') { where.push('x.userId=?'); args.push(viewer || ''); } else where.push("x.status='live'", "u.status='active'");
    if (filter === 'following') { where.push('x.userId IN (SELECT followee FROM follows WHERE follower=?)'); args.push(viewer || ''); }
    if (uid) { where.push('u.uid=?'); args.push(uid); }
    if (before) { where.push('x.id<?'); args.push(Number(before) || 0); }
    const rows = await db.all(`SELECT x.*, ${NAME}, ${counts(kind)} FROM ${KIND[kind]} x JOIN users u ON u.id=x.userId WHERE ${where.join(' AND ')} ORDER BY x.id DESC LIMIT ${PAGE}`, ...args);
    return { items: rows.map(shape(viewer)), next: rows.length === PAGE ? rows[rows.length - 1].id : null };
  }
  async function post(user, { body, file }) {
    await throttle('posts', user.id, 20);
    const text = clean(body, 1000, 'something');
    if (file) {
      const f = await files.get(file);
      if (!f || f.userId !== user.id || !f.mime.startsWith('image/')) fail('BAD_FILE', 'That picture cannot be attached.', 400);
      await files.publish(f.id);
    }
    return db.one('INSERT INTO posts(userId,body,file,createdAt) VALUES(?,?,?,?) RETURNING id', user.id, text, file || null, Date.now());
  }
  async function upload(user, data, caption, review) {
    await throttle('videos', user.id, 10);
    const text = clean(caption, 300, 'a caption');
    const f = await files.save(user.id, data, 'video', { isPublic: !review });
    const status = review ? 'pending' : 'live';
    const { id } = await db.one('INSERT INTO videos(userId,file,caption,status,createdAt) VALUES(?,?,?,?,?) RETURNING id', user.id, f.id, text, status, Date.now());
    return { id, status };
  }
  async function removeItem(user, kind, id) {
    if (!KIND[kind]) fail('BAD_TARGET', 'Unknown item.', 400);
    const r = await db.one(`SELECT * FROM ${KIND[kind]} WHERE id=?`, Number(id) || 0);
    if (!r || (r.userId !== user.id && user.role !== 'admin')) fail('NOT_YOURS', 'You cannot remove that.', 403);
    await db.run(`UPDATE ${KIND[kind]} SET status='removed' WHERE id=?`, r.id);
    // A picture can also back an NFT, so only video files are deleted outright.
    if (kind === 'video') await files.remove(r.file);
  }
  async function like(user, { kind, target: id, on }) {
    const item = await target(kind, id, user.id);
    if (on) {
      if (await db.run('INSERT INTO likes(kind,target,userId,at) VALUES(?,?,?,?) ON CONFLICT DO NOTHING', kind, item.id, user.id, Date.now())) {
        // One notification per person per item, however often the like is toggled.
        const ref = `${kind}:${item.id}`;
        if (!(await db.one("SELECT 1 FROM notifications WHERE userId=? AND actor=? AND type='like' AND ref=?", item.userId, user.id, ref))) await notify(db, item.userId, 'like', `liked your ${kind}.`, { actor: user.id, ref });
      }
    } else await db.run('DELETE FROM likes WHERE kind=? AND target=? AND userId=?', kind, item.id, user.id);
    return { likes: (await db.one('SELECT COUNT(*) AS n FROM likes WHERE kind=? AND target=?', kind, item.id)).n, liked: !!on };
  }
  async function comment(user, { kind, target: id, body }) {
    if (!['post', 'video'].includes(kind)) fail('BAD_TARGET', 'Unknown item.', 400);
    await throttle('comments', user.id, 60);
    const item = await target(kind, id, user.id), text = clean(body, 500, 'a comment');
    if (await db.one('SELECT 1 FROM comments WHERE userId=? AND kind=? AND target=? AND body=? AND createdAt>?', user.id, kind, item.id, text, Date.now() - 600000)) fail('DUPLICATE', 'You have just posted that comment.');
    const r = await db.one('INSERT INTO comments(kind,target,userId,body,createdAt) VALUES(?,?,?,?,?) RETURNING id', kind, item.id, user.id, text, Date.now());
    await notify(db, item.userId, 'comment', `commented on your ${kind}: ${text.slice(0, 80)}`, { actor: user.id, ref: `${kind}:${item.id}` });
    return r;
  }
  async function comments(kind, id, viewer) {
    if (!['post', 'video'].includes(kind)) fail('BAD_TARGET', 'Unknown item.', 400);
    const item = await target(kind, id, viewer);
    return (await db.all(`SELECT c.id,c.body,c.createdAt,c.userId,${NAME} FROM comments c JOIN users u ON u.id=c.userId WHERE c.kind=? AND c.target=? AND c.status='live' ORDER BY c.id DESC LIMIT 100`, kind, item.id)).map(shape(viewer));
  }
  async function share(id) { await db.run("UPDATE videos SET shares=shares+1 WHERE id=? AND status='live'", Number(id) || 0); }
  const person = async (uid) => (await db.one("SELECT id FROM users WHERE uid=? AND status='active'", String(uid || ''))) || fail('NO_USER', 'That member was not found.', 404);
  async function follow(user, { uid, on }) {
    const p = await person(uid);
    if (p.id === user.id) fail('SELF', 'You cannot follow yourself.');
    if (on) {
      await throttle('notifications', p.id, 500, 'at');
      if (await db.run('INSERT INTO follows(follower,followee,at) VALUES(?,?,?) ON CONFLICT DO NOTHING', user.id, p.id, Date.now())) {
        if (!(await db.one("SELECT 1 FROM notifications WHERE userId=? AND actor=? AND type='follow'", p.id, user.id))) await notify(db, p.id, 'follow', 'started following you.', { actor: user.id });
      }
    } else await db.run('DELETE FROM follows WHERE follower=? AND followee=?', user.id, p.id);
    return { following: !!on };
  }
  async function profile(uid, viewer) {
    const p = await person(uid);
    const n = async (sql) => (await db.one(sql, p.id)).n;
    const u = await db.one(`SELECT ${NAME}, u.fullName, u.bio, u.createdAt FROM users u WHERE u.id=?`, p.id);
    return { ...u, mine: p.id === viewer, followers: await n('SELECT COUNT(*) AS n FROM follows WHERE followee=?'), followingCount: await n('SELECT COUNT(*) AS n FROM follows WHERE follower=?'),
      posts: await n("SELECT COUNT(*) AS n FROM posts WHERE userId=? AND status='live'"), videos: await n("SELECT COUNT(*) AS n FROM videos WHERE userId=? AND status='live'"),
      following: !!(await db.one('SELECT 1 FROM follows WHERE follower=? AND followee=?', viewer || '', p.id)) };
  }
  async function people(viewer, q) {
    const like = '%' + String(q || '').replace(/[%_\\]/g, '').slice(0, 30).toLowerCase() + '%';
    return db.all(`SELECT ${NAME}, (SELECT COUNT(*) FROM follows f WHERE f.followee=u.id) AS followers, EXISTS(SELECT 1 FROM follows f WHERE f.follower=? AND f.followee=u.id) AS following
      FROM users u WHERE u.status='active' AND u.id<>? AND (u.emailVerifiedAt IS NOT NULL) AND (lower(COALESCE(u.username,'')) LIKE ? OR lower(u.uid) LIKE ?) ORDER BY followers DESC, u.createdAt DESC LIMIT 20`, viewer || '', viewer || '', like, like);
  }
  async function report(user, { kind, target: id, reason }) {
    const item = await target(kind, id, user.id);
    await throttle('reports', user.id, 20, 'at');
    await db.run('INSERT INTO reports(kind,target,userId,reason,at) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING', kind, item.id, user.id, clean(reason, 200, 'a reason'), Date.now());
  }
  const notifications = async (userId) => ({
    unread: (await db.one('SELECT COUNT(*) AS n FROM notifications WHERE userId=? AND readAt IS NULL', userId)).n,
    items: await db.all(`SELECT n.id,n.type,n.ref,n.text,n.at,n.readAt,u.uid AS uid,COALESCE(NULLIF(u.username,''),u.uid) AS name,u.avatar AS avatar FROM notifications n LEFT JOIN users u ON u.id=n.actor WHERE n.userId=? ORDER BY n.id DESC LIMIT 50`, userId),
  });
  const read = (userId) => db.run('UPDATE notifications SET readAt=? WHERE userId=? AND readAt IS NULL', Date.now(), userId);
  return { feed, post, upload, removeItem, like, comment, comments, share, follow, profile, people, report, notifications, read };
}
module.exports = { create };
