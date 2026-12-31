// The whole database. Safe to run at every start.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, email TEXT, passHash TEXT, emailVerifiedAt BIGINT, createdAt BIGINT NOT NULL, seenAt BIGINT NOT NULL, verifiedAt BIGINT,
  role TEXT NOT NULL DEFAULT 'user', status TEXT NOT NULL DEFAULT 'active', wallet TEXT UNIQUE, uid TEXT UNIQUE, code TEXT UNIQUE, username TEXT, fullName TEXT, bio TEXT, avatar TEXT,
  failedLogins INTEGER NOT NULL DEFAULT 0, lockedUntil BIGINT NOT NULL DEFAULT 0, signupIp TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS users_email ON users(lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_name ON users(lower(username)) WHERE username <> '';
CREATE TABLE IF NOT EXISTS sessions(tokenHash TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, createdAt BIGINT NOT NULL, expiresAt BIGINT NOT NULL, ip TEXT, agent TEXT);
CREATE TABLE IF NOT EXISTS email_tokens(tokenHash TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, expiresAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS used_nonces(nonce TEXT PRIMARY KEY, expiresAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id BIGSERIAL PRIMARY KEY, at BIGINT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS slots(number INTEGER PRIMARY KEY, capacity INTEGER NOT NULL, filled INTEGER NOT NULL DEFAULT 0 CHECK(filled<=capacity), status TEXT NOT NULL, campaign TEXT, openedAt BIGINT, closedAt BIGINT);
CREATE TABLE IF NOT EXISTS entries(code TEXT PRIMARY KEY, userId TEXT NOT NULL, wallet TEXT NOT NULL, slot INTEGER NOT NULL REFERENCES slots(number), campaign TEXT NOT NULL, entry TEXT NOT NULL, walletVerified INTEGER NOT NULL, registeredAt BIGINT NOT NULL, UNIQUE(slot,wallet), UNIQUE(slot,userId), UNIQUE(slot,entry));
CREATE TABLE IF NOT EXISTS quotes(id TEXT PRIMARY KEY, userId TEXT NOT NULL, wallet TEXT NOT NULL, slot INTEGER NOT NULL, nano TEXT NOT NULL, usd DOUBLE PRECISION NOT NULL, createdAt BIGINT NOT NULL, expiresAt BIGINT NOT NULL, status TEXT NOT NULL, txHash TEXT UNIQUE, code TEXT);
CREATE TABLE IF NOT EXISTS purchases(id BIGSERIAL PRIMARY KEY, asset TEXT NOT NULL, units TEXT NOT NULL, txHash TEXT NOT NULL UNIQUE, verifiedBy TEXT NOT NULL, at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS allocations(id BIGSERIAL PRIMARY KEY, slot INTEGER NOT NULL, asset TEXT NOT NULL, perEntry TEXT NOT NULL, total TEXT NOT NULL, status TEXT NOT NULL, approvedBy TEXT, at BIGINT NOT NULL, UNIQUE(slot,asset));
CREATE TABLE IF NOT EXISTS distributions(id BIGSERIAL PRIMARY KEY, allocation BIGINT NOT NULL REFERENCES allocations(id), code TEXT NOT NULL REFERENCES entries(code), units TEXT NOT NULL, status TEXT NOT NULL, txHash TEXT, error TEXT, at BIGINT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS one_payment ON distributions(allocation,code) WHERE status='confirmed';
CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS completions(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, task TEXT NOT NULL, period TEXT NOT NULL, status TEXT NOT NULL, proof TEXT, points INTEGER NOT NULL, at BIGINT NOT NULL, reviewedBy TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS one_open ON completions(userId,task,period) WHERE status <> 'rejected';
CREATE UNIQUE INDEX IF NOT EXISTS one_proof ON completions(task,period,lower(proof)) WHERE status <> 'rejected' AND proof <> '';
CREATE TABLE IF NOT EXISTS ledger(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, ref TEXT NOT NULL, points INTEGER NOT NULL, reason TEXT NOT NULL, at BIGINT NOT NULL, UNIQUE(userId,ref));
CREATE TABLE IF NOT EXISTS referrals(referee TEXT PRIMARY KEY, referrer TEXT NOT NULL, at BIGINT NOT NULL, qualifiedAt BIGINT);
CREATE TABLE IF NOT EXISTS commissions(id BIGSERIAL PRIMARY KEY, referrer TEXT NOT NULL, referee TEXT NOT NULL, entry TEXT NOT NULL UNIQUE, baseNano TEXT NOT NULL, percent DOUBLE PRECISION NOT NULL, amountNano TEXT NOT NULL, status TEXT NOT NULL, at BIGINT NOT NULL, reviewedBy TEXT);
CREATE TABLE IF NOT EXISTS game_runs(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, game TEXT NOT NULL, mode TEXT NOT NULL, key TEXT NOT NULL, level INTEGER NOT NULL, score INTEGER NOT NULL, stars INTEGER NOT NULL, won INTEGER NOT NULL, hash TEXT NOT NULL, at BIGINT NOT NULL, UNIQUE(userId,hash));
CREATE TABLE IF NOT EXISTS game_points(userId TEXT NOT NULL, game TEXT NOT NULL, key TEXT NOT NULL, points INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY(userId,game,key));
CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY, userId TEXT NOT NULL, game TEXT NOT NULL, difficulty TEXT NOT NULL, seed BIGINT NOT NULL, startedAt BIGINT NOT NULL, finishedAt BIGINT, score INTEGER, won INTEGER, points INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS follows(follower TEXT NOT NULL, followee TEXT NOT NULL, at BIGINT NOT NULL, PRIMARY KEY(follower,followee));
CREATE TABLE IF NOT EXISTS files(id TEXT PRIMARY KEY, userId TEXT NOT NULL, mime TEXT NOT NULL, size BIGINT NOT NULL, createdAt BIGINT NOT NULL, public INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS videos(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, file TEXT NOT NULL, caption TEXT NOT NULL, status TEXT NOT NULL, shares INTEGER NOT NULL DEFAULT 0, createdAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS posts(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, body TEXT NOT NULL, file TEXT, status TEXT NOT NULL DEFAULT 'live', createdAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS comments(id BIGSERIAL PRIMARY KEY, kind TEXT NOT NULL, target BIGINT NOT NULL, userId TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'live', createdAt BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS comments_target ON comments(kind,target);
CREATE TABLE IF NOT EXISTS likes(kind TEXT NOT NULL, target BIGINT NOT NULL, userId TEXT NOT NULL, at BIGINT NOT NULL, PRIMARY KEY(kind,target,userId));
CREATE TABLE IF NOT EXISTS reports(id BIGSERIAL PRIMARY KEY, kind TEXT NOT NULL, target BIGINT NOT NULL, userId TEXT NOT NULL, reason TEXT NOT NULL, at BIGINT NOT NULL, resolvedBy TEXT, UNIQUE(kind,target,userId));
CREATE TABLE IF NOT EXISTS notifications(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, actor TEXT, type TEXT NOT NULL, ref TEXT, text TEXT NOT NULL, at BIGINT NOT NULL, readAt BIGINT);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(userId, id);
CREATE TABLE IF NOT EXISTS ai_jobs(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, prompt TEXT NOT NULL, source TEXT, result TEXT, status TEXT NOT NULL, error TEXT, at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS collections(userId TEXT NOT NULL, wallet TEXT NOT NULL, address TEXT NOT NULL UNIQUE, deployedAt BIGINT, PRIMARY KEY(userId,wallet));
CREATE TABLE IF NOT EXISTS nfts(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, ownerWallet TEXT NOT NULL, collection TEXT NOT NULL, itemIndex INTEGER NOT NULL, address TEXT NOT NULL UNIQUE, file TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL, status TEXT NOT NULL, createdAt BIGINT NOT NULL, mintedAt BIGINT, UNIQUE(collection,itemIndex));
CREATE TABLE IF NOT EXISTS sales(id BIGSERIAL PRIMARY KEY, nft BIGINT NOT NULL REFERENCES nfts(id), sellerWallet TEXT NOT NULL, address TEXT NOT NULL UNIQUE, priceNano TEXT NOT NULL, createdAt BIGINT NOT NULL, status TEXT NOT NULL, buyerWallet TEXT, closedAt BIGINT);
CREATE UNIQUE INDEX IF NOT EXISTS one_live_sale ON sales(nft) WHERE status IN ('pending','listed');
CREATE TABLE IF NOT EXISTS campaigns(id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, project TEXT NOT NULL, ecosystem TEXT NOT NULL, category TEXT NOT NULL, summary TEXT NOT NULL, eligibility TEXT NOT NULL, instructions TEXT NOT NULL,
  reward TEXT NOT NULL, website TEXT NOT NULL, source TEXT NOT NULL, rewardPool TEXT NOT NULL DEFAULT '', startsAt BIGINT, endsAt BIGINT, state TEXT NOT NULL DEFAULT 'pending_review', verifiedAt BIGINT, publicNote TEXT NOT NULL DEFAULT '',
  risks TEXT NOT NULL DEFAULT '[]', aiReview TEXT, demo INTEGER NOT NULL DEFAULT 0, createdBy TEXT NOT NULL, createdAt BIGINT NOT NULL, updatedAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS verifications(id BIGSERIAL PRIMARY KEY, campaign BIGINT NOT NULL REFERENCES campaigns(id), reviewer TEXT NOT NULL, decision TEXT NOT NULL, checks TEXT NOT NULL, note TEXT NOT NULL, at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS participations(id BIGSERIAL PRIMARY KEY, campaign BIGINT NOT NULL REFERENCES campaigns(id), userId TEXT NOT NULL, wallet TEXT, proof TEXT NOT NULL DEFAULT '', eligibility TEXT NOT NULL DEFAULT 'pending', verification TEXT NOT NULL DEFAULT 'not_submitted',
  reward TEXT NOT NULL DEFAULT 'none', amount TEXT NOT NULL DEFAULT '', distribution TEXT NOT NULL DEFAULT 'not_sent', txHash TEXT, note TEXT NOT NULL DEFAULT '', joinedAt BIGINT NOT NULL, updatedAt BIGINT NOT NULL, UNIQUE(campaign,userId), UNIQUE(campaign,wallet));
CREATE TABLE IF NOT EXISTS tickets(id BIGSERIAL PRIMARY KEY, userId TEXT NOT NULL, subject TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', createdAt BIGINT NOT NULL, updatedAt BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS ticket_messages(id BIGSERIAL PRIMARY KEY, ticket BIGINT NOT NULL REFERENCES tickets(id), author TEXT NOT NULL, body TEXT NOT NULL, at BIGINT NOT NULL);
`;
// Hosts such as Supabase expose tables through a public API. Row level security with no policy closes that
// route; the server connects as the table owner and is not affected.
const LOCK = [...SCHEMA.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((m) => `ALTER TABLE ${m[1]} ENABLE ROW LEVEL SECURITY;`).join('\n');
const migrate = async (db) => { await db.exec(SCHEMA + LOCK); };
module.exports = { migrate, SCHEMA };
