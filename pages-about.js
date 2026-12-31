// About: seven chapters, each with its own editorial layout.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, act, coins } = X;
  const Q = window.Illus, E = window.AirdropEngine;
  const CHAPTERS = ['About Us', 'Vision', 'Mission', 'Portfolio', 'Technology and AI', 'Blockchain', 'NFT Pass'];
  const kicker = (t) => `<span class="eb">${t}</span>`;
  const logos = () => window.ICONS.industry.map(([n, s]) => `<span role="img" aria-label="${n}">${s}</span>`).join('');
  const go = (href, label, cls = '') => `<a class="btn ${cls}" href="#${href}">${label}</a>`;

  // ---------- 1 · About Us: a magazine feature ----------
  const story = () => `
    <article class="ed-feature">
      <header>${kicker('OUR STORY')}<h2 class="ed-title">Participation you can <em>check</em>, not just believe.</h2></header>
      <figure class="ed-art">${Q.network('Members connected to one platform')}</figure>
      <p class="ed-lead">REAL AIRDROP INTELLIGENCE is an independent Web3 platform that brings airdrop campaigns, wallet verification, games, missions and digital collectibles into one place.</p>
      <p>Airdrops are easy to announce and hard to run fairly. Automated sign-ups crowd out real people, rules change without notice and members are left guessing where they stand. We are building the opposite: a published fee, a numbered seat, a written rule for every outcome and a record you can return to.</p>
    </article>
    <div class="ed-figures rv">${[[E.VISIBLE, 'campaign slots open at any time'], [E.CAPACITY.toLocaleString('en-GB'), 'places in every slot'], ['5', 'GRAM fixed joining fee per seat'], ['5', 'original games to play']].map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    <blockquote class="ed-quote rv">“A wallet signature proves ownership. It never hands over control.”<cite>How we treat every member’s wallet</cite></blockquote>
    <ol class="ed-pillars">${[['Verify', 'Connect Tonkeeper and sign a free message. No coins move, and no secret is ever requested.'], ['Take part', 'Claim a numbered seat in a weekly slot, then earn points through tasks, missions and games.'], ['Follow the record', 'Tickets, entry numbers and reward status stay in your profile.']].map(([h, p], i) => `<li class="rv"><b>0${i + 1}</b><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
    <section class="ed-band rv">${kicker('THE INDUSTRY AROUND US')}<h3>Across the Crypto Industry</h3><div class="logos">${logos()}</div></section>`;

  // ---------- 2 · Vision: a horizon ----------
  const vision = () => `
    <section class="vs-hero">${Q.horizon('A sunrise over a digital horizon')}${kicker('OUR VISION')}<h2 class="ed-title">A Web3 where <em>showing up</em> counts.</h2><p>We picture a worldwide community in which access is fair, rules are readable and genuine contribution is recognised — whether a member arrived today or has been here from the start.</p></section>
    <div class="vs-path">${[['Open to the world', 'One experience in any modern browser, on phone or desktop, with nothing to buy just to look around.'], ['Fair by design', 'One seat per wallet in each slot, and checks that put real people ahead of automated accounts.'], ['Transparent by habit', 'Campaign rules published before joining, and on-chain references for completed transfers.'], ['Rewarding loyalty', 'Badges, missions and a planned member pass that remember consistent participation.']].map(([h, p], i) => `<div class="vs-node rv ${i % 2 ? 'r' : ''}"><i></i><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
    <p class="ed-note">This is the direction we are working towards. Items described as planned are not yet available.</p>`;

  // ---------- 3 · Mission: a charter ----------
  const mission = () => `
    <section class="ch-head">${Q.compass('A compass')}<div>${kicker('OUR MISSION')}<h2 class="ed-title">Make taking part <em>simple</em>, safe and understandable.</h2></div></section>
    <section class="charter rv"><span class="seal">CHARTER</span>
      ${[['I', 'Clarity before commitment', 'The fee, the capacity and the rules are shown before anyone is asked to join.'], ['II', 'Your keys stay yours', 'We never ask for a seed phrase, private key, wallet password or one-time code.'], ['III', 'People over bots', 'Verification exists to protect fair access, not to collect more than is needed.'], ['IV', 'Records, not promises', 'Entries, points and reward status are written down where each member can see them.'], ['V', 'Growth with care', 'New features are introduced after review, and legal checks come before public reward campaigns.']].map(([n, h, p]) => `<div class="art-row"><b>${n}</b><div><h3>${h}</h3><p>${p}</p></div></div>`).join('')}
    </section>
    <section class="nots rv"><h3>What we will not do</h3><ul>${['Promise profit or a market price', 'Present test activity as real', 'Move funds without your approval', 'Ask you to share wallet secrets'].map((t) => `<li>${t}</li>`).join('')}</ul></section>`;

  // ---------- 4 · Portfolio: an exhibition ----------
  const WORKS = [
    ['airdrops', 'Weekly Airdrops', 'Numbered seats in open slots, with tickets and a published rule set for GRAM, NOT and DOGS campaigns.', 'drop', '#38e1ff', 'Preview', 'Explore campaigns'],
    ['games', 'The Arcade', 'Five original games with levels, achievements and verified, capped points.', 'arcade', '#ff7ac8', 'Playable now', 'Play the games'],
    ['studio', 'NFT Studio', 'A workspace for preparing artwork and submitting it for review. AI generation is planned.', 'studio', '#8b6cff', 'In development', 'Visit the studio'],
    ['market', 'Marketplace', 'A gallery for sample collections and your saved creations. Trading is not yet active.', 'gallery', '#ffc857', 'Preview', 'Walk the gallery'],
    ['nftpass', 'Access Passes', 'A planned collectible pass recognising early and consistent members.', 'pass', '#43f5a8', 'Concept', 'See the concept'],
  ];
  const portfolio = () => `
    <header class="pf-head">${kicker('OUR PORTFOLIO')}<h2 class="ed-title">Five rooms, <em>one</em> platform.</h2><p>Walk through what we are building. Each exhibit says plainly how far along it is.</p></header>
    ${WORKS.map(([href, name, text, art, c, state, cta], i) => `<article class="exhibit rv ${i % 2 ? 'flip' : ''}" style="--c:${c}"><div class="ex-art">${art === 'arcade' ? '<div class="ex-coins">' + coins + '<span class="ex-pad"></span></div>' : Q[art]()}</div><div class="ex-copy"><span class="ex-no">${String(i + 1).padStart(2, '0')}</span><span class="pill">${state}</span><h3>${name}</h3><p>${text}</p><a class="more" href="#${href}">${cta} →</a></div></article>`).join('')}
    <section class="next-up rv">${kicker('WHAT COMES NEXT')}<h3>Our Future Projects</h3><div class="nu-line">${[['Member passes', 'Recognition for active members'], ['Digital collectibles', 'Artwork you can keep and show'], ['Community challenges', 'Shared goals with published rules']].map(([h, p]) => `<div><i></i><b>${h}</b><span>${p}</span></div>`).join('')}</div></section>`;

  // ---------- 5 · Technology and AI: a blueprint ----------
  const tech = () => `
    <section class="bp">${kicker('TECHNOLOGY')}<h2 class="ed-title">Built in <em>layers</em>, checked at every step.</h2>${Q.stack('Three technology layers')}
      <div class="layers">${[['Experience', 'An installable web app', 'One responsive application for phone and desktop, with offline-friendly loading and touch controls.'], ['Application', 'Server-side verification', 'The full version checks wallet proofs, task reviews and game results on the server rather than trusting the browser.'], ['Network', 'The Open Network', 'Wallet connection uses TON Connect. Payments stay switched off until they are tested on testnet and approved.']].map(([k, h, p], i) => `<details class="layer" ${i ? '' : 'open'}><summary><code>L${i + 1}</code><span><small>${k}</small>${h}</span></summary><p>${p}</p></details>`).join('')}</div></section>
    <section class="ai rv">${kicker('AI INTELLIGENCE')}<h3>From a sentence to an original artwork</h3><p>Intelligence is at the centre of our identity. The first planned AI feature lives in the NFT Studio.</p>
      <div class="pipe">${[['Your words', '“A luminous guardian above a floating city”'], ['The model', 'Turns the description into image options'], ['Your studio', 'You refine, save and submit for review']].map(([h, p], i) => `<div><b>${i + 1}</b><h4>${h}</h4><span>${p}</span></div>`).join('')}</div>
      <p class="ed-note">AI image generation is not connected yet.</p>${go('studio', 'Open NFT Studio', 'pri')}</section>`;

  // ---------- 6 · Blockchain: the ledger ----------
  const chain = () => `
    <section class="bc-hero">${kicker('BLOCKCHAIN AND DECENTRALISATION')}<h2 class="ed-title">A ledger that <em>anyone</em> can read.</h2>${Q.chain('Linked blocks')}<p>A blockchain is a shared record kept by many independent computers. On The Open Network, a transfer can be looked up by anyone, so it does not depend on our word alone. Campaigns are still administered by our team under published rules.</p></section>
    <h3 class="ed-sub">How a seat is designed to be confirmed</h3>
    <div class="blocks">${[['SIGN', 'Prove the wallet is yours with a free message.'], ['APPROVE', 'Review the fee inside your own wallet and decide.'], ['CONFIRM', 'The server looks for the matching transfer on chain.'], ['SEAT', 'Your entry number and ticket are issued.']].map(([h, p], i) => `<div class="blk rv"><code>BLOCK ${i + 1}</code><b>${h}</b><span>${p}</span></div>`).join('')}</div>
    <p class="ed-note">Real payments are switched off. The preview simulates this flow and labels it as a test.</p>
    <h3 class="ed-sub">Ecosystem and Coin Information</h3>
    <div class="dossiers">${[['gram', 'GRAM', 'The native coin of The Open Network, formerly known as Toncoin.', '#38e1ff'], ['not', 'NOT', 'The token of Notcoin, a community project on TON.', '#e8ecff'], ['dogs', 'DOGS', 'A community token on The Open Network.', '#ffc857']].map(([k, n, p, c]) => `<div class="dossier rv" style="--c:${c}"><img src="img/${k}.png" alt="${n}"><div><h4>${n}</h4><p>${p}</p></div></div>`).join('')}</div>
    <p class="ed-note">Digital-asset values can rise or fall sharply.</p>
    <section class="vault rv">${Q.shield('A shield protecting a lock')}<div><h3>Security and Verification</h3><p>Every campaign applies layered checks before a place is confirmed.</p><p class="gold"><b>We never ask for your seed phrase, private key, wallet password or one-time code.</b></p></div></section>`;

  // ---------- 7 · NFT Pass: the collectible ----------
  const pass = () => `
    <section class="holo-stage">${kicker('NFT PASS CONCEPT')}<h2 class="ed-title">A pass that <em>remembers</em> you.</h2>
      <div class="holo" data-tilt><div class="holo-in"><span class="holo-brand">REAL AIRDROP <i>INTELLIGENCE</i></span><img src="img/emblem.png" alt=""><b>MEMBER PASS</b><small>CONCEPT · NOT ISSUED</small></div></div>
      <p>A planned limited-edition collectible that recognises early and consistently active members. No pass has been issued, sold or reserved.</p></section>
    <div class="stubs">${[['Early access', 'A first look at new campaigns.'], ['Community invitations', 'Invitations to VIP events and community giveaways.'], ['More of the platform', 'Additional features for pass holders.']].map(([h, p], i) => `<div class="stub rv"><span>BENEFIT ${String.fromCharCode(65 + i)}</span><div><h4>${h}</h4><p>${p}</p></div></div>`).join('')}</div>
    <ol class="pass-line rv">${[['Concept', 'Where we are now', 1], ['Rules and legal review', 'Terms, supply and eligibility', 0], ['Testnet trial', 'Minting tested without real value', 0], ['Release decision', 'Only with approval', 0]].map(([h, p, on]) => `<li class="${on ? 'on' : ''}"><b>${h}</b><span>${p}</span></li>`).join('')}</ol>`;

  const PAGES = [story, vision, mission, portfolio, tech, chain, pass];
  VIEWS.about = () => {
    const i = X.tab.about || 0, next = (i + 1) % PAGES.length;
    return `<div class="about a${i}"><div class="head"><h1>About</h1><span class="small mut">Chapter ${i + 1} of ${PAGES.length}</span></div>
      <nav class="chapters" aria-label="About chapters">${CHAPTERS.map((n, k) => act('tab', 'about:' + k, `<small>0${k + 1}</small>${n}`, k === i ? 'on' : '')).join('')}</nav>
      ${PAGES[i]()}
      <button type="button" class="next-ch" data-act="chapter" data-arg="${next}"><small>NEXT CHAPTER</small><b>${CHAPTERS[next]}</b><i>→</i></button></div>`;
  };
  VIEWS.nftpass = () => { X.tab.about = 6; return VIEWS.about(); };
  A.chapter = (i) => { X.tab.about = +i; window.scrollTo(0, 0); };
});
// The member pass leans towards the pointer or finger.
document.addEventListener('pointermove', (e) => {
  const c = e.target.closest?.('[data-tilt]'); if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 24 + 'deg');
  c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 18 + 'deg');
});
