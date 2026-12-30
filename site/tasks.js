// Task and points rules shared by server and preview. No I/O.
(function (root) {
  const DAY = 864e5;
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  // A reward can be granted once per period: once a day for daily tasks, once ever otherwise.
  const period = (task, now) => (task.group === 'daily' ? day(now) : 'once');
  const live = (t, now) => t.active && (!t.start || day(now) >= t.start) && (!t.end || day(now) <= t.end);
  const T = (id, group, title, description, points, verify, extra) => ({ id, group, title, description, points, verify, active: true, start: '', end: '', link: '', ...extra });
  // verify: checkin | review (proof checked by an administrator) | auto (claimable once recorded progress reaches the goal)
  const DEFAULTS = [
    T('checkin', 'daily', 'Daily check-in', 'Check in once each day.', 10, 'checkin'),
    T('mission', 'daily', 'Daily mission', 'Complete the mission announced by the team and submit your proof.', 20, 'review'),
    T('engage', 'daily', 'Daily engagement', 'Take part in today’s community discussion and submit your message link.', 15, 'review'),
    T('x', 'social', 'Follow us on X', 'Submit your X username for review.', 30, 'review', { link: 'x' }),
    T('instagram', 'social', 'Follow us on Instagram', 'Submit your Instagram username for review.', 30, 'review', { link: 'instagram' }),
    T('youtube', 'social', 'Subscribe on YouTube', 'Submit your channel name for review.', 30, 'review', { link: 'youtube' }),
    T('video', 'social', 'Watch the featured video', 'Submit the answer shown in the video.', 20, 'review', { link: 'youtube' }),
    T('share', 'social', 'Share an approved post', 'Like, repost or share, then submit the link to your post.', 25, 'review', { link: 'x' }),
    T('m-verify', 'mission', 'Verified human', 'Complete face verification for your account.', 50, 'auto', { metric: 'verified', goal: 1 }),
    T('m-slot', 'mission', 'First seat', 'Hold a confirmed seat in any slot.', 100, 'auto', { metric: 'seats', goal: 1 }),
    T('m-streak', 'mission', 'Seven check-ins', 'Check in on seven different days.', 50, 'auto', { metric: 'checkins', goal: 7 }),
    T('m-invite', 'mission', 'First referral', 'Bring in one member who qualifies.', 50, 'auto', { metric: 'referrals', goal: 1 }),
    T('weekly', 'special', 'Weekly mission', 'Complete this week’s announced mission.', 100, 'review'),
    T('challenge', 'special', 'Community challenge', 'Contribute to the current community challenge.', 150, 'review'),
    T('promo', 'special', 'Limited-time campaign', 'Scheduled by the team when a campaign opens.', 200, 'review', { active: false }),
  ];
  const total = (ledger) => ledger.reduce((a, l) => a + l.points, 0);
  function status(task, completions, now) {
    const c = completions.filter((x) => x.task === task.id && x.period === period(task, now)).pop();
    return c ? c.status : 'available'; // pending | done | rejected | available
  }
  const E = { day, period, live, status, total, DEFAULTS, DAY };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.AirdropTasks = E;
})(typeof window !== 'undefined' ? window : globalThis);
