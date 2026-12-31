// Task and points rules shared by server and preview. No I/O.
(function (root) {
  const DAY = 864e5;
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  // A reward can be granted once per period: once a day for daily tasks, once ever otherwise.
  const period = (task, now) => (task.group === 'daily' ? day(now) : 'once');
  const live = (t, now) => t.active && (!t.start || day(now) >= t.start) && (!t.end || day(now) <= t.end);
  // Every task sits in a difficulty tier and its reward must stay inside that tier's range.
  const TIERS = { small: [2, 5], normal: [5, 10], difficult: [10, 15], special: [15, 25] };
  const T = (id, group, tier, title, description, points, verify, extra) => ({ id, group, tier, title, description, points, verify, active: true, start: '', end: '', link: '', ...extra });
  // verify: checkin | review (proof checked by an administrator) | auto (claimable once recorded progress reaches the goal)
  const DEFAULTS = [
    T('checkin', 'daily', 'small', 'Daily check-in', 'Check in once each day.', 2, 'checkin'),
    T('mission', 'daily', 'normal', 'Daily mission', 'Complete the mission announced by the team and submit your proof.', 8, 'review'),
    T('engage', 'daily', 'normal', 'Daily engagement', 'Take part in today’s community discussion and submit your message link.', 5, 'review'),
    T('x', 'social', 'small', 'Follow us on X', 'Submit your X username for review.', 3, 'review', { link: 'x' }),
    T('instagram', 'social', 'small', 'Follow us on Instagram', 'Submit your Instagram username for review.', 3, 'review', { link: 'instagram' }),
    T('youtube', 'social', 'small', 'Subscribe on YouTube', 'Submit your channel name for review.', 3, 'review', { link: 'youtube' }),
    T('video', 'social', 'small', 'Watch the featured video', 'Submit the answer shown in the video.', 3, 'review', { link: 'youtube' }),
    T('share', 'social', 'normal', 'Share an approved post', 'Like, repost or share, then submit the link to your post.', 5, 'review', { link: 'x' }),
    T('m-verify', 'mission', 'normal', 'Verified human', 'Complete face verification for your account.', 10, 'auto', { metric: 'verified', goal: 1 }),
    T('m-slot', 'mission', 'difficult', 'First seat', 'Hold a confirmed seat in any slot.', 15, 'auto', { metric: 'seats', goal: 1 }),
    T('m-streak', 'mission', 'difficult', 'Seven check-ins', 'Check in on seven different days.', 12, 'auto', { metric: 'checkins', goal: 7 }),
    T('m-invite', 'mission', 'difficult', 'First referral', 'Bring in one member who qualifies.', 12, 'auto', { metric: 'referrals', goal: 1 }),
    T('weekly', 'special', 'special', 'Weekly mission', 'Complete this week’s announced mission.', 20, 'review'),
    T('challenge', 'special', 'special', 'Community challenge', 'Contribute to the current community challenge.', 25, 'review'),
    T('promo', 'special', 'special', 'Limited-time campaign', 'Scheduled by the team when a campaign opens.', 25, 'review', { active: false }),
  ];
  const total = (ledger) => ledger.reduce((a, l) => a + l.points, 0);
  function status(task, completions, now) {
    const c = completions.filter((x) => x.task === task.id && x.period === period(task, now)).pop();
    return c ? c.status : 'available'; // pending | done | rejected | available
  }
  const E = { day, period, live, status, total, DEFAULTS, TIERS, DAY };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.AirdropTasks = E;
})(typeof window !== 'undefined' ? window : globalThis);
