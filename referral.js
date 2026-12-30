// Referral levels and missions rules shared by server and preview. No I/O.
(function (root) {
  const LEVELS = [['bronze', 'Bronze', 1], ['silver', 'Silver', 10], ['gold', 'Gold', 25], ['platinum', 'Platinum', 50], ['diamond', 'Diamond', 100], ['master', 'Master', 500], ['conqueror', 'Conqueror', 1000]]
    .map(([id, name, need]) => ({ id, name, need }));
  const level = (n) => LEVELS.filter((l) => n >= l.need).pop() || null;
  const next = (n) => LEVELS.find((l) => n < l.need) || null;
  const CODE = /^R-[A-Z0-9]{8}$/;
  const USERNAME = /^[A-Za-z0-9_]{3,20}$/;
  const AVATAR = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,16000}$/;
  function cleanProfile(p) {
    const out = { username: String(p.username || '').trim(), fullName: String(p.fullName || '').trim().slice(0, 60), avatar: String(p.avatar || '') };
    if (out.username && !USERNAME.test(out.username)) throw Object.assign(new Error('Usernames use 3 to 20 letters, numbers or underscores.'), { code: 'BAD_PROFILE' });
    if (out.avatar && !AVATAR.test(out.avatar)) throw Object.assign(new Error('That picture could not be used.'), { code: 'BAD_PROFILE' });
    return out;
  }
  // Exact share of a confirmed fee, in nano units. No rate is set until an administrator sets one.
  const commission = (baseNano, percent) => (percent > 0 && percent <= 100 ? String((BigInt(baseNano) * BigInt(Math.round(percent * 100))) / 10000n) : '0');
  const X = { LEVELS, level, next, CODE, cleanProfile, commission };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else root.AirdropReferral = X;
})(typeof window !== 'undefined' ? window : globalThis);
