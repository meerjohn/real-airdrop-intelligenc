// In-app notifications.
const notify = (db, userId, type, text, { actor = null, ref = null } = {}) => (userId && userId !== actor ? db.run('INSERT INTO notifications(userId,actor,type,ref,text,at) VALUES(?,?,?,?,?,?)', userId, actor, type, ref, text, Date.now()) : null);
const audit = (db, actor, action, detail) => db.run('INSERT INTO audit(at,actor,action,detail) VALUES(?,?,?,?)', Date.now(), actor, action, JSON.stringify(detail ?? {}));
module.exports = { notify, audit };
