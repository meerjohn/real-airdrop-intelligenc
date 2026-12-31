// AI image studio on the OpenAI Images API. The key stays on the server, the provider's default
// content filtering is left on, and every member has a daily limit.
const Settings = require('./settings');
const P = require('./points');
const { fail } = require('./db');
function create({ db, env, files, fetcher = fetch }) {
  const key = env.OPENAI_API_KEY, model = env.AI_IMAGE_MODEL || 'gpt-image-2.6-flare', size = env.AI_IMAGE_SIZE || '1024x1024';
  const ready = !!key && files.ready;
  const used = async (userId) => (await db.one("SELECT COUNT(*) AS n FROM ai_jobs WHERE userId=? AND at>=? AND status<>'failed'", userId, P.dayStart(Date.now()))).n;
  async function state(userId) {
    const limit = await Settings.get(db, 'aiDailyLimit');
    const jobs = userId ? (await db.all("SELECT id,prompt,result,at FROM ai_jobs WHERE userId=? AND status='done' AND result IS NOT NULL ORDER BY id DESC LIMIT 30", userId)).map((j) => ({ ...j, result: '/media/' + j.result, file: j.result })) : [];
    return { ready, limit, left: userId ? Math.max(0, limit - (await used(userId))) : 0, jobs };
  }
  async function generate(user, { prompt, source }) {
    if (!ready) fail('AI_OFF', 'The AI studio opens when the AI service and file storage are configured.', 503);
    const text = String(prompt || '').trim();
    if (text.length < 3 || text.length > 1000) fail('BAD_PROMPT', 'Describe the picture in 3 to 1,000 characters.', 400);
    let photo = null;
    if (source) {
      photo = await files.get(source);
      if (!photo || photo.userId !== user.id || !photo.mime.startsWith('image/')) fail('BAD_FILE', 'Upload the photo again.', 400);
    }
    const limit = await Settings.get(db, 'aiDailyLimit');
    // Reserve the allowance before calling the provider, so parallel requests cannot exceed it.
    const job = await db.tx(async (t) => {
      if ((await t.one("SELECT COUNT(*) AS n FROM ai_jobs WHERE userId=? AND at>=? AND status<>'failed'", user.id, P.dayStart(Date.now()))).n >= limit) fail('AI_LIMIT', 'You have used today’s image allowance. It resets at 00:00 UTC.', 429);
      return t.one("INSERT INTO ai_jobs(userId,prompt,source,status,at) VALUES(?,?,?,'running',?) RETURNING id", user.id, text, source || null, Date.now());
    }, 'ai:' + user.id);
    try {
      const headers = { authorization: 'Bearer ' + key };
      let url = 'https://api.openai.com/v1/images/generations', body;
      if (photo) {
        url = 'https://api.openai.com/v1/images/edits';
        body = new FormData();
        body.append('model', model); body.append('prompt', text); body.append('size', size);
        body.append('image[]', new Blob([await files.read(photo)], { type: photo.mime }), 'photo.' + photo.mime.split('/')[1]);
      } else { headers['content-type'] = 'application/json'; body = JSON.stringify({ model, prompt: text, size, n: 1 }); }
      const r = await fetcher(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(180000) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.data?.[0]?.b64_json) {
        console.error('ai', r.status, out.error?.code, out.error?.message);
        const refused = /moderation|safety|content_policy/i.test(`${out.error?.code} ${out.error?.message}`);
        fail(refused ? 'AI_REFUSED' : 'AI_FAILED', refused ? 'The AI service declined that request. Try a different description.' : 'The image could not be created. Your allowance was not used.', 502);
      }
      const f = await files.save(user.id, Buffer.from(out.data[0].b64_json, 'base64'), 'image');
      await db.run("UPDATE ai_jobs SET status='done', result=? WHERE id=?", f.id, job.id);
      return { id: job.id, file: f.id, result: f.url };
    } catch (e) {
      await db.run("UPDATE ai_jobs SET status='failed', error=? WHERE id=?", String(e.code || e.message).slice(0, 200), job.id);
      if (e.public) throw e;
      console.error(e);
      fail('AI_FAILED', 'The image could not be created. Your allowance was not used.', 502);
    }
  }
  return { ready, model, state, generate };
}
module.exports = { create };
