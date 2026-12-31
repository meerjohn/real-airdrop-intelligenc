// Transactional email through Resend (https://resend.com/docs/api-reference/emails/send-email).
function create(env, fetcher = fetch) {
  const ready = !!(env.RESEND_API_KEY && env.MAIL_FROM && env.APP_URL);
  return {
    ready,
    async send(to, subject, text) {
      const r = await fetcher('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }) });
      if (!r.ok) { console.error('mail failed', r.status, await r.text().catch(() => '')); throw Object.assign(new Error('The email could not be sent. Try again shortly.'), { code: 'MAIL_FAILED', status: 502, public: true }); }
    },
  };
}
module.exports = { create };
