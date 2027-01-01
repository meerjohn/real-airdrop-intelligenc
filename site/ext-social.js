// Discover (vertical video) and Community (posts, members, profiles). Server mode only: the preview says so.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, act, esc, num, tabs, when, P } = X;
  const server = () => X.store.mode === 'server';
  const $ = (s) => document.querySelector(s);
  const api = (path, body) => X.store.call(path, body);
  const run = async (fn) => { try { await fn(); } catch (e) { X.toast(e.message); } };
  const need = () => { if (X.S.account) return true; X.toast('Sign in first.'); location.hash = 'account'; return false; };
  const ava = (p) => `<span class="ava sm">${p.avatar && p.avatar.startsWith('data:image/jpeg;base64,') ? `<img src="${esc(p.avatar)}" alt="" loading="lazy">` : esc((p.name || '?')[0].toUpperCase())}</span>`;
  const who = (p) => `<a class="who-link" href="#member?uid=${esc(p.uid)}">${ava(p)}<b>${esc(p.name)}</b></a>`;
  const followBtn = (p) => (p.mine ? '' : `<button type="button" class="btn sm ${p.following ? 'on' : ''}" data-act="follow" data-arg="${esc(p.uid)}">${p.following ? 'Following' : 'Follow'}</button>`);
  A.follow = async (uid) => {
    if (!need()) return 'keep';
    const buttons = [...document.querySelectorAll(`[data-act="follow"][data-arg="${CSS.escape(uid)}"]`)], on = !buttons[0].classList.contains('on');
    await run(async () => { await api('/api/follows', { uid, on }); buttons.forEach((b) => { b.classList.toggle('on', on); b.textContent = on ? 'Following' : 'Follow'; }); });
    return 'keep';
  };
  async function like(kind, id, button) {
    if (!need()) return;
    const on = !button.classList.contains('on');
    button.classList.toggle('on', on); // shows at once, corrected by the server's answer
    try { const r = await api('/api/likes', { kind, target: id, on }); button.querySelector('b').textContent = num(r.likes); } catch (e) { button.classList.toggle('on', !on); X.toast(e.message); }
  }
  A.like = async (a) => { const [kind, id] = a.split(':'); await like(kind, +id, $(`[data-act="like"][data-arg="${a}"]`)); return 'keep'; };
  A.report = async (a) => {
    if (!need()) return 'keep';
    const [kind, id] = a.split(':'), reason = prompt('Why are you reporting this?');
    if (reason) await run(async () => { await api('/api/reports', { kind, target: +id, reason }); X.toast('Reported. A moderator will look at it.'); });
    return 'keep';
  };
  A.removeItem = async (a) => {
    const [kind, id] = a.split(':');
    if (!confirm('Delete this ' + kind + '? This cannot be undone.')) return 'keep';
    await run(async () => { await api('/api/remove', { kind, id: +id }); $(`[data-item="${a}"]`)?.remove(); });
    return 'keep';
  };

  // ---------- comments sheet ----------
  A.comments = async (a) => {
    const [kind, id] = a.split(':'); closeSheet();
    const sheet = document.createElement('div'); sheet.className = 'sheet'; sheet.id = 'sheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Comments');
    sheet.innerHTML = `<div class="sheet-box"><div class="row between"><h2>Comments</h2><button type="button" class="btn sm" data-close>Close</button></div><div class="sheet-list"><p class="mut">Loading…</p></div>
      ${X.S.account ? '<form class="sheet-form"><input maxlength="500" placeholder="Add a comment" aria-label="Add a comment"><button class="btn pri">Send</button></form>' : '<a class="btn pri" href="#account">Sign in to comment</a>'}</div>`;
    document.body.appendChild(sheet);
    const list = sheet.querySelector('.sheet-list');
    const load = async () => { const rows = await api(`/api/comments?kind=${kind}&id=${id}`); list.innerHTML = rows.length ? rows.map((c) => `<div class="note"><a href="#member?uid=${esc(c.uid)}">${esc(c.name)}</a> <span>${esc(c.body)}</span><small>${when(c.createdAt)}</small></div>`).join('') : '<p class="mut">No comments yet.</p>'; const n = $(`[data-act="comments"][data-arg="${a}"] b`); if (n) n.textContent = num(rows.length); };
    sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]') || e.target.closest('a')) closeSheet(); });
    sheet.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); const input = sheet.querySelector('input'); if (input.value.trim()) run(async () => { await api('/api/comments', { kind, target: +id, body: input.value }); input.value = ''; await load(); }); });
    await run(load);
    return 'keep';
  };
  const closeSheet = () => $('#sheet')?.remove();
  window.addEventListener('hashchange', closeSheet);

  // ---------- Discover ----------
  let sound = false;
  const slide = (v) => `<section class="vid" data-item="video:${v.id}"><video data-src="${esc(v.file)}" loop playsinline muted preload="none"></video>
    <button type="button" class="vid-tap" aria-label="Play or pause"></button>
    <div class="vid-info">${who(v)} ${followBtn(v)}<p>${esc(v.caption)}</p>${v.status !== 'live' ? '<span class="pill wait">Waiting for review</span>' : ''}</div>
    <div class="vid-side"><button type="button" class="${v.liked ? 'on' : ''}" data-act="like" data-arg="video:${v.id}" aria-label="Like"><i>♥</i><b>${num(v.likes)}</b></button>
      <button type="button" data-act="comments" data-arg="video:${v.id}" aria-label="Comments"><i>💬</i><b>${num(v.comments)}</b></button>
      <button type="button" data-act="shareVideo" data-arg="${v.id}" aria-label="Share"><i>↗</i><b>${num(v.shares)}</b></button>
      ${v.mine ? `<button type="button" data-act="removeItem" data-arg="video:${v.id}" aria-label="Delete"><i>🗑</i></button>` : `<button type="button" data-act="report" data-arg="video:${v.id}" aria-label="Report"><i>⚑</i></button>`}</div></section>`;
  // Only the visible video has a source that plays; neighbours preload metadata, the rest are released.
  function player(box, more) {
    let current = null;
    const attach = (v, preload) => { if (!v) return; v.preload = preload; if (!v.getAttribute('src')) v.src = v.dataset.src; };
    const release = (v) => { if (v.getAttribute('src')) { v.pause(); v.removeAttribute('src'); v.load(); } };
    const show = (s) => {
      if (current === s) return; current = s;
      const all = [...box.querySelectorAll('.vid')], i = all.indexOf(s);
      all.forEach((x, k) => { const v = x.querySelector('video'); if (k === i) { attach(v, 'auto'); v.muted = !sound; v.play().catch(() => {}); } else { v.pause(); if (Math.abs(k - i) === 1) attach(v, 'metadata'); else if (Math.abs(k - i) > 2) release(v); } });
      if (i >= all.length - 3) more();
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && e.intersectionRatio >= 0.6) show(e.target); }), { root: box, threshold: 0.6 });
    const onHide = () => { const v = current?.querySelector('video'); if (v) document.hidden ? v.pause() : v.play().catch(() => {}); };
    document.addEventListener('visibilitychange', onHide);
    box.addEventListener('click', (e) => { const tap = e.target.closest('.vid-tap'); if (!tap) return; const v = tap.parentElement.querySelector('video'); if (v.muted) { sound = true; v.muted = false; v.play().catch(() => {}); } else if (v.paused) v.play().catch(() => {}); else v.pause(); });
    window.leaving = () => { io.disconnect(); document.removeEventListener('visibilitychange', onHide); box.querySelectorAll('video').forEach(release); };
    return (node) => io.observe(node);
  }
  VIEWS.discover = () => {
    if (!server()) return X.needsServer('Discover', 'Vertical video, uploads, likes, comments and following need the server and file storage.');
    const filter = ['', 'following', 'mine'][X.tab.discover || 0];
    window.leaving?.();
    queueMicrotask(async () => {
      const box = $('#sreel'); if (!box) return;
      let next = null, loading = false, done = false, watch;
      const load = async () => {
        if (loading || done || !box.isConnected) return; loading = true;
        await run(async () => {
          const r = await api(`/api/videos?filter=${filter}${next ? '&before=' + next : ''}`);
          if (!next) box.innerHTML = r.items.length ? '' : `<div class="sreel-empty"><p>${filter === 'following' ? 'Follow creators to see their videos here.' : filter === 'mine' ? 'You have not uploaded a video yet.' : 'No videos yet. Be the first to upload one.'}</p></div>`;
          const tpl = document.createElement('template'); tpl.innerHTML = r.items.map(slide).join('');
          [...tpl.content.children].forEach((n) => { box.appendChild(n); watch(n); });
          next = r.next; done = !r.next;
        });
        loading = false;
      };
      watch = player(box, load); await load();
    });
    return `<div class="discover"><div class="sreel-top">${tabs('discover', ['For you', 'Following', 'Mine'])}<label class="btn pri sm">＋ Upload<input type="file" id="vfile" accept="video/mp4,video/webm" hidden></label></div>
      <div class="sreel" id="sreel"><div class="sreel-empty"><p>Loading…</p></div></div></div>`;
  };
  A.shareVideo = async (id) => {
    const url = location.origin + location.pathname + '#discover';
    try { if (navigator.share) await navigator.share({ title: 'REAL AIRDROP INTELLIGENCE', url }); else { await navigator.clipboard.writeText(url); X.toast('Link copied.'); } await api('/api/videos/share', { id: +id }); } catch { /* share cancelled */ }
    return 'keep';
  };
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'vfile' || !e.target.files[0]) return;
    const file = e.target.files[0]; e.target.value = '';
    if (!need()) return;
    const caption = prompt('Write a caption for your video (up to 300 characters)');
    if (!caption?.trim()) return;
    X.toast('Uploading… keep this page open.');
    run(async () => { const r = await X.store.upload('/api/videos', file, { 'x-caption': encodeURIComponent(caption.trim()) }); X.toast(r.status === 'pending' ? 'Uploaded. It appears publicly after review.' : 'Uploaded.'); X.tab.discover = 2; if (location.hash === '#discover') { $('#view').innerHTML = VIEWS.discover(); } });
  });

  // ---------- Community ----------
  const post = (p) => `<article class="card post" data-item="post:${p.id}"><div class="row between"><div class="row">${who(p)} ${followBtn(p)}</div><small class="mut">${when(p.createdAt)}</small></div>
    <p class="post-body">${esc(p.body)}</p>${p.file ? `<img class="post-img" src="${esc(p.file)}" alt="Picture attached by ${esc(p.name)}" loading="lazy" decoding="async">` : ''}
    <div class="row post-acts"><button type="button" class="btn sm ${p.liked ? 'on' : ''}" data-act="like" data-arg="post:${p.id}">♥ <b>${num(p.likes)}</b></button><button type="button" class="btn sm" data-act="comments" data-arg="post:${p.id}">💬 <b>${num(p.comments)}</b></button>${p.mine ? act('removeItem', 'post:' + p.id, 'Delete', 'sm') : act('report', 'post:' + p.id, 'Report', 'sm')}</div></article>`;
  async function feed(box, query) {
    const r = await api('/api/posts?' + query); if (!box.isConnected) return;
    box.querySelector('[data-more]')?.remove(); box.querySelector('.loading')?.remove();
    box.insertAdjacentHTML('beforeend', r.items.map(post).join('') || (box.children.length ? '' : '<p class="mut">No posts here yet.</p>'));
    if (r.next) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.dataset.more = '1'; b.textContent = 'Load more'; b.onclick = () => run(() => feed(box, query.replace(/&before=\d+/, '') + '&before=' + r.next)); box.appendChild(b); }
  }
  const houseRules = VIEWS.community;
  VIEWS.community = () => {
    if (!server()) return houseRules() + card('<h2>Posts, followers and notifications</h2><p class="mut">The member feed, profiles and comments run on the live server. This preview has none, so no posts are shown.</p>');
    const t = X.tab.community || 0;
    queueMicrotask(async () => {
      const box = $('#feed'); if (!box) return;
      if (t < 2) await run(() => feed(box, 'filter=' + (t === 1 ? 'following' : '')));
      else await run(async () => { const list = await api('/api/people?q='); box.innerHTML = list.length ? list.map((p) => `<div class="card row between"><div class="row">${who(p)}<small class="mut">${num(p.followers)} followers</small></div>${followBtn(p)}</div>`).join('') : '<p class="mut">No other members yet.</p>'; });
    });
    return `<div class="head"><h1>Community</h1><a class="btn" href="#notifications">Notifications</a></div>` + tabs('community', ['Latest', 'Following', 'Members'])
      + (t === 2 ? '<input id="people-q" placeholder="Search members" aria-label="Search members">' : X.S.account
        ? card(`<label for="post-body">Share something</label><textarea id="post-body" rows="3" maxlength="1000"></textarea><div class="row"><label class="btn sm">＋ Picture<input type="file" id="post-file" accept="image/*" hidden></label><span id="post-name" class="small mut">${X.pending ? 'Picture attached' : ''}</span>${act('publish', '', 'Post', 'pri')}</div>`)
        : card('<p class="mut">Sign in to post, follow and comment.</p><a class="btn pri" href="#account">Sign in</a>'))
      + '<div id="feed" class="stack"><p class="mut loading">Loading…</p></div>' + houseRules().replace(/<header class="mast[\s\S]*?<\/header>/, '');
  };
  // Large photos are scaled down on the device before upload.
  X.shrink = async (file, max = 1600) => {
    const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height));
    if (k === 1 && file.size < 1.5e6 && /jpeg|png|webp/.test(file.type)) return file;
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  };
  X.uploadImage = async (file) => X.store.upload('/api/files', await X.shrink(file));
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'post-file' || !e.target.files[0]) return;
    const file = e.target.files[0]; $('#post-name').textContent = 'Uploading…';
    run(async () => { X.pending = (await X.uploadImage(file)).id; $('#post-name').textContent = 'Picture attached'; }).then(() => { if (!X.pending && $('#post-name')) $('#post-name').textContent = ''; });
  });
  let search;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'people-q') return;
    clearTimeout(search); search = setTimeout(() => run(async () => { const list = await api('/api/people?q=' + encodeURIComponent(e.target.value)); const box = $('#feed'); if (box) box.innerHTML = list.map((p) => `<div class="card row between"><div class="row">${who(p)}<small class="mut">${num(p.followers)} followers</small></div>${followBtn(p)}</div>`).join('') || '<p class="mut">No member matches that.</p>'; }), 300);
  });
  A.publish = async () => {
    await run(async () => { await api('/api/posts', { body: $('#post-body').value, file: X.pending || undefined }); X.pending = null; X.tab.community = 0; X.toast('Posted.'); $('#view').innerHTML = VIEWS.community(); });
    return 'keep';
  };

  VIEWS.member = () => {
    if (!server()) return X.needsServer('Member', 'Member profiles run on the server.');
    const uid = X.query?.uid || X.S.account?.uid || '';
    queueMicrotask(async () => {
      const box = $('#member'); if (!box) return;
      await run(async () => {
        const p = await api('/api/profiles?uid=' + encodeURIComponent(uid));
        box.innerHTML = card(`<div class="row between"><div class="row">${ava(p)}<div><h2>${esc(p.name)}</h2><small class="mut">${esc(p.uid)}</small></div></div>${followBtn(p)}</div>${p.bio ? `<p>${esc(p.bio)}</p>` : ''}
          <div class="row stats">${[['Followers', p.followers], ['Following', p.followingCount], ['Posts', p.posts], ['Videos', p.videos]].map(([k, v]) => `<span><b>${num(v)}</b> ${k}</span>`).join('')}</div>${p.mine ? '<a class="btn" href="#profile">Edit my profile</a>' : ''}`) + '<div id="feed" class="stack"></div>';
        await feed($('#feed'), 'uid=' + encodeURIComponent(uid));
      });
    });
    return head('Member', '<a class="btn" href="#community">← Community</a>') + '<div id="member" class="stack"><p class="mut">Loading…</p></div>';
  };
});
