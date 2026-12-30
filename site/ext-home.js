// Home page, verification and community.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, kv, act, esc, num, E, I, P } = X;
  const sh = (eyebrow, title, right = '') => `<div class="sh rv"><div><span class="eb">${eyebrow}</span><h2>${title}</h2></div>${right}</div>`;
  const socials = () => `<div class="socials rv">${Object.entries(window.ICONS.social).filter(([k]) => k !== 'telegram' || X.S.links?.[k] || window.LINKS?.[k]).map(([k, [name, bg, svg]]) => {
    const url = X.S.links?.[k] || window.LINKS?.[k], brand = k === 'x' || k === 'tiktok' ? '#4fd8ff' : k === 'instagram' ? '#d6469a' : bg;
    return `<div class="card sc" style="--b:${brand};--i:${k === 'instagram' ? 'linear-gradient(45deg,#f9a03f,#d6249f,#285AEB)' : bg}"><i>${k === 'instagram' ? svg.replace(/#000/g, '#fff') : svg}</i><b>${name}</b>${/^https:\/\//.test(url || '') ? `<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener">${k === 'discord' || k === 'reddit' ? 'Join' : 'Follow'}</a>` : '<button class="btn" disabled>Link coming soon</button>'}</div>`;
  }).join('')}</div>`;
  X.socials = socials;
  const hero = () => `<section class="hero2"><div class="sky"></div><div class="grid3d"></div><div class="beam"></div>
    <div class="htext"><h1><b>REAL AIRDROP</b><i>INTELLIGENCE</i></h1><p class="mut" style="max-width:460px">The international Web3 airdrop ecosystem: verified participants, published rules and rewards you can trace on chain.</p>
      <div class="row" style="margin-top:14px"><a class="btn pri cta" href="#verify" style="min-height:48px;padding:0 26px;letter-spacing:.08em">VERIFY YOURSELF</a></div>
      <div class="week"><span class="live"></span><span>Weekly Airdrop closes in </span><b data-clock>${X.weekLeft()}</b></div></div>
    <div class="botwrap"><div class="bot"><span class="halo"></span><span class="halo h2b"></span><div class="body"><img src="img/robot.webp" alt="Our AI guide with glowing eyes">
      <span class="abs glow" style="left:34.6%;top:23.2%"></span><span class="abs glow" style="left:62.3%;top:23.3%"></span><span class="abs iris" style="left:34.6%;top:23.2%"><i></i></span><span class="abs iris" style="left:62.3%;top:23.3%"><i></i></span><span class="abs scan"></span></div>
      <div class="orbit"><img src="img/gram.png" alt="GRAM" class="c1"><img src="img/not.png" alt="NOT" class="c2"><img src="img/dogs.png" alt="DOGS" class="c3"><img src="img/coin-next.svg" alt="Coming soon" class="c4"></div></div></div></section>`;
  VIEWS.home = () => {
    const S = X.S, open = S.visible.length, joined = S.visible.reduce((a, s) => a + s.filled, 0);
    const logos = window.ICONS.industry.map(([n, s]) => `<span role="img" aria-label="${n}">${s}</span>`).join('');
    return hero()
      + sh('STEP BY STEP', 'Verify Yourself') + `<div class="steps">${[['1', 'Connect Tonkeeper', 'Prove wallet ownership with a free signature.'], ['2', 'Face liveness check', 'With your consent, confirm a real person is present.'], ['3', 'Unlock slots', 'Verified members can take part in Humanity Proof.']].map(([n, t, d]) => `<a class="card step rv" href="#verify" style="color:#fff"><div class="n">${n}</div><h3>${t}</h3><p class="mut small">${d}</p></a>`).join('')}</div>`
      + sh('LIVE CAMPAIGN', 'Weekly Airdrop', `<span class="pill ok"><span class="live"></span>${open} slots open</span>`) + card(`<div class="media"><div><div class="row">${X.coins}<span class="small mut">${X.S.visible[0].campaign}</span></div>${kv([['Places per slot', num(S.visible[0].capacity)], ['Participants in open slots', num(joined)], ['Joining fee', X.feeText()], ['Week closes in', `<span data-clock>${X.weekLeft()}</span>`]])}<div class="row" style="margin-top:12px"><a class="btn pri cta" href="#slots">View / Join Slot</a></div></div><div class="vis" style="background-image:url(img/network.jpg)"></div></div>`, 'rv')
      + sh('WHO WE ARE', 'About Us') + card(`<div class="media"><div class="vis" style="background-image:url(img/about.jpg)"></div><div><p class="mut">REAL AIRDROP INTELLIGENCE brings airdrop campaigns, wallet verification, games, missions and digital collectibles into one independent platform for members around the world.</p><a class="btn" href="#about">Read more</a></div></div>`, 'rv')
      + sh('THE ECOSYSTEM AROUND US', 'Across the Crypto Industry') + card(`<p class="mut small">Digital assets are a global industry of market data services, exchanges and blockchain networks. These are some of the names that shape it.</p><div class="marq"><div>${logos}${logos}</div></div>`, 'rv')
      + sh('COMMUNITY', 'Follow Us') + socials()
      + sh('CREATE', 'NFT Studio') + card(`<div class="media"><div><p class="mut">Turn an idea into digital artwork, refine it and submit it for review.</p><a class="btn" href="#studio">Open NFT Studio</a></div><div class="vis" style="background-image:url(img/ai.jpg)"></div></div>`, 'rv')
      + sh('DISCOVER', 'Marketplace') + card(`<div class="media"><div class="vis" style="background-image:url(img/cubes.jpg)"></div><div><p class="mut">Browse collections and manage your own listings. Trading is not yet active.</p><a class="btn" href="#market">Open Marketplace</a></div></div>`, 'rv')
      + `<div style="margin-top:30px">${card('<h2>Join our community</h2><p class="mut">Verify your wallet, complete your first mission and take your place.</p><a class="btn pri" href="#community">Join the community</a>', 'join rv')}</div>`;
  };
  VIEWS.community = () => head('Community') + socials() + `<div style="margin-top:12px">${card('<img class="pic" src="img/future.jpg" alt=""><h2>Community and Future Development</h2><p class="mut">Follow announcements, ask questions and help shape what comes next. New features are introduced only after review and approval.</p>')}</div>`;
  VIEWS.verify = () => {
    const S = X.S, w = S.user?.wallet, v = S.user?.verified, preview = X.store.mode === 'preview';
    const badge = (ok, t) => `<span class="pill ${ok ? 'ok' : 'wait'}">${t}</span>`;
    return head('Verify Yourself', v ? badge(true, v === 'test' ? 'TEST STATUS' : 'VERIFIED') : badge(false, 'Not verified')) + `<div class="cols" style="margin-top:0"><div class="stack">
      ${card(`<div class="row between"><h2>1 · Connect Tonkeeper</h2>${badge(!!w, w ? 'Connected' : 'Pending')}</div><p class="mut small">A free signed message proves the wallet is yours. Nothing is transferred.</p>${w ? '' : act('connect', '', preview ? 'Connect a test wallet' : 'Connect Tonkeeper', 'pri cta')}`)}
      ${card(`<div class="row between"><h2>2 · Face liveness check</h2>${badge(false, 'Provider not connected')}</div><p class="mut small">A specialist provider will confirm that a live person is in front of the camera, not a photo or a replayed video.</p>
        <h3>Privacy and data processing</h3><ul class="small mut"><li>Your camera is used only after you agree, only for this check</li><li>The provider processes the images; we plan to keep the result and a reference, not your face images</li><li>This is a liveness check, not proof of your legal identity</li><li>You may refuse, but slot participation then stays locked</li></ul>
        <label class="row" style="color:#fff"><input type="checkbox" id="consent" style="width:auto"> I consent to a face liveness check</label>
        <div style="margin-top:10px">${act('liveness', '', 'Start face check', 'pri', !w)}</div><p class="small gold">No face check can run yet. The camera is not opened and nothing is recorded.</p>`)}
      ${card(`<div class="row between"><h2>3 · Slot access</h2>${badge(!!v, v ? 'Unlocked' : 'Locked')}</div><p class="mut small">Verified members can join slots. One seat per wallet in each slot.</p><a class="btn" href="#slots">View slots</a>`)}</div>
      <div class="stack">${card(`<h2>Your status</h2>${kv([['Wallet', w ? 'Connected' : 'Not connected'], ['Liveness', v === 'test' ? 'Not performed (test)' : v ? 'Passed' : 'Not performed'], ['Profile', v === 'test' ? 'Test verification' : v ? 'Verified' : 'Unverified']])}`)}${preview ? card(`<h3 class="gold">Preview test control</h3><p class="small mut">Unlocks test joining so you can try the slot flow. No face is checked and this is not a real verification.</p>${act('testVerify', '', v ? 'Remove test status' : 'Set test status', '', !w)}`) : ''}</div></div>`;
  };
  A.liveness = () => { X.toast(document.querySelector('#consent').checked ? 'No verification provider is connected yet, so no check was run.' : 'Please give your consent first.'); return 'keep'; };
  A.testVerify = () => X.store.testVerify();
});
