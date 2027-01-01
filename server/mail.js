// Transactional email through Brevo (free plan, one verified sender) or Resend (needs a domain).
// https://developers.brevo.com/reference/sendtransacemail · https://resend.com/docs/api-reference/emails/send-email
function create(env, fetcher = fetch) {
  const brevo = !!env.BREVO_API_KEY;
  const ready = !!((brevo || env.RESEND_API_KEY) && env.MAIL_FROM && env.APP_URL);
  return {
    ready,
    async send(to, subject, text) {
      const r = await (brevo
        ? fetcher('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ sender: { email: env.MAIL_FROM, name: 'Real Airdrop Intelligence' }, to: [{ email: to }], subject, textContent: text }) })
        : fetcher('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }) }));
      if (!r.ok) { console.error('mail failed', r.status, await r.text().catch(() => '')); throw Object.assign(new Error('The email could not be sent. Try again shortly.'), { code: 'MAIL_FAILED', status: 502, public: true }); }
    },
  };
}
module.exports = { create };
