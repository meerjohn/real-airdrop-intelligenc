// AI Creator Studio and the TON NFT marketplace (testnet). Server mode only.
(window.EXT = window.EXT || []).push((X) => {
  const { VIEWS, A, card, head, kv, act, esc, num, tabs, gram } = X;
  const server = () => X.store.mode === 'server';
  const $ = (s) => document.querySelector(s);
  const run = async (fn) => { try { await fn(); } catch (e) { X.toast(e.message); } };
  const cfg = () => X.store.config || {};
  const testnet = () => (cfg().network !== 'mainnet' ? '<span class="pill wait">TON TESTNET · test coins only</span>' : '<span class="pill ok">TON MAINNET</span>');
  let photo = null, chosen = null, prompt_ = '';

  // ---------- AI studio ----------
  const sketch = VIEWS.studio;
  VIEWS.studio = () => {
    if (!server()) return card('<h2>AI Creator Studio</h2><p class="mut">Photo upload and AI image generation run on the live server with an AI service key. The editor below works on this device with sample artwork only.</p>') + sketch();
    if (!X.S.account) return X.signInFirst('AI Creator Studio', 'Sign in to upload photos and create artwork.');
    queueMicrotask(() => run(async () => {
      const s = await X.store.call('/api/studio'), box = $('#gallery'); if (!box) return;
      $('#left').textContent = !s.ready ? 'The AI service is not connected yet.' : `${s.left} of ${s.limit} images left today.`;
      $('#gen').disabled = !s.ready || !s.left;
      box.innerHTML = s.jobs.length ? s.jobs.map((j) => `<figure class="art-card"><img src="${esc(j.result)}" alt="${esc(j.prompt)}" loading="lazy" decoding="async"><figcaption>${esc(j.prompt.slice(0, 90))}</figcaption><div class="row">${act('toNft', j.file, 'Mint as NFT', 'sm')}${act('toPost', j.file, 'Post', 'sm')}<a class="btn sm" href="${esc(j.result)}" download="artwork.png">Save</a></div></figure>`).join('') : '<p class="mut">Your creations will appear here.</p>';
    }));
    return head('AI Creator Studio') + `<div class="stack">${card(`<label for="ai-prompt">Describe the picture you want</label><textarea id="ai-prompt" rows="3" maxlength="1000" placeholder="A luminous guardian above a floating city, digital painting">${esc(prompt_)}</textarea>
      <div class="row"><label class="btn">＋ Add your photo (optional)<input type="file" id="ai-photo" accept="image/*" hidden></label><span id="photo-name" class="small mut">${photo ? 'Photo attached: it will be transformed' : ''}</span>${photo ? act('dropPhoto', '', 'Remove photo', 'sm') : ''}</div>
      <div class="row"><button type="button" class="btn pri cta" id="gen" data-act="generate" data-arg="">Create with AI</button><span id="left" class="small gold"></span></div>
      <p class="small mut">Your description, and your photo if you add one, are sent to the AI provider to make the picture. Only upload photos you have the right to use.</p>`)}
      <div id="gallery" class="art-grid"><p class="mut">Loading…</p></div></div>`;
  };
  A.dropPhoto = () => { photo = null; prompt_ = $('#ai-prompt').value; };
  A.generate = async () => {
    const b = $('#gen'); prompt_ = $('#ai-prompt').value; b.disabled = true; b.textContent = 'Creating… this can take a minute';
    try { await X.store.call('/api/studio/generate', { prompt: prompt_, source: photo || undefined }); X.toast('Your picture is ready.'); } catch (e) { X.toast(e.message); b.disabled = false; b.textContent = 'Create with AI'; return 'keep'; }
  };
  A.toNft = (file) => { chosen = file; X.tab.market = 2; location.hash = 'market'; return 'keep'; };
  A.toPost = (file) => { X.pending = file; X.tab.community = 0; location.hash = 'community'; return 'keep'; };
  document.addEventListener('change', (e) => {
    if (!['ai-photo', 'nft-photo'].includes(e.target.id) || !e.target.files[0]) return;
    const id = e.target.id, file = e.target.files[0];
    run(async () => {
      prompt_ = $('#ai-prompt')?.value ?? prompt_;
      const f = await X.uploadImage(file);
      if (id === 'ai-photo') { photo = f.id; $('#photo-name').textContent = 'Photo attached: it will be transformed'; }
      else { chosen = f.id; $('#nft-preview').innerHTML = `<img src="${esc(f.url)}" alt="Chosen picture">`; }
    });
  });

  // ---------- Marketplace ----------
  const tile = (n) => `<figure class="art-card"><img src="${esc(n.image)}" alt="${esc(n.title)}" loading="lazy" decoding="async"><figcaption><b>${esc(n.title)}</b><span class="small mut">by <a href="#member?uid=${esc(n.uid)}">${esc(n.name)}</a></span>
    ${n.status === 'listed' ? `<span class="gold">${gram(n.priceNano)}</span>` : `<span class="pill ${n.status === 'owned' ? 'ok' : 'wait'}">${n.status === 'owned' ? 'In your wallet' : 'Waiting for the blockchain'}</span>`}</figcaption>
    <div class="row">${n.status === 'listed' ? (n.mine ? act('nftCancel', n.id, 'Cancel listing', 'sm') : act('nftBuy', n.id, 'Buy', 'pri sm')) : n.status === 'owned' && n.mine ? `<input id="price-${n.id}" inputmode="decimal" placeholder="Price" aria-label="Price in GRAM">${act('nftList', n.id, 'List for sale', 'sm')}` : act('nftCheck', n.id, 'Check status', 'sm')}
    <a class="btn sm" target="_blank" rel="noopener" href="https://${cfg().network === 'mainnet' ? '' : 'testnet.'}tonviewer.com/${esc(n.address)}">Explorer ↗</a></div></figure>`;
  const samples = VIEWS.market;
  VIEWS.market = () => {
    if (!server()) {
      const drafts = X.drafts();
      return head('NFT Marketplace') + card('<h2>Trading opens on the live server</h2><p class="mut">Minting, listing, buying and selling use TON testnet through your own wallet. This preview lists nothing and sells nothing.</p><a class="btn" href="#studio">Open the studio</a>')
        + (drafts.length ? card(`<h2>Your drafts on this device</h2>${drafts.map((d, i) => `<div class="kv"><span>${esc(d.title)}</span><span>${act('remove', i, 'Remove', 'sm')}</span></div>`).join('')}`) : '');
    }
    const t = X.tab.market || 0;
    queueMicrotask(() => run(async () => {
      const box = $('#nfts'); if (!box || t === 2) return;
      const m = await X.store.call('/api/nfts'), list = t === 0 ? m.listed : m.mine;
      box.innerHTML = !m.ready ? '<p class="mut">The NFT service is not configured yet.</p>' : list.length ? list.map(tile).join('') : `<p class="mut">${t === 0 ? 'Nothing is listed for sale yet.' : 'You have no NFTs in this wallet yet.'}</p>`;
    }));
    const create = !X.S.account ? '<p class="mut">Sign in to create NFTs.</p><a class="btn pri" href="#account">Sign in</a>' : !X.S.user.wallet ? '<p class="mut">Connect your wallet first. The NFT is minted straight to it.</p><a class="btn pri" href="#wallet">Open wallet</a>'
      : `<div id="nft-preview" class="nft-preview">${chosen ? `<img src="/media/${esc(chosen)}" alt="Chosen picture">` : ''}</div><label class="btn">Choose a picture<input type="file" id="nft-photo" accept="image/*" hidden></label><label for="nft-title">Title</label><input id="nft-title" maxlength="60"><label for="nft-desc">Description (optional)</label><textarea id="nft-desc" rows="2" maxlength="500"></textarea>
        <div class="row">${act('nftMint', '', 'Mint in my wallet', 'pri cta')}</div><p class="small mut">Your wallet shows the transaction for your approval. Network gas of about 0.15 to 0.2 GRAM applies; unused gas is returned. The picture becomes public.</p>`;
    return head('NFT Marketplace', testnet()) + tabs('market', ['For sale', 'My NFTs', 'Create']) + (t === 2 ? card(create) : '<div id="nfts" class="art-grid"><p class="mut">Loading…</p></div>');
  };
  async function settle(id, done) {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const r = await X.store.call('/api/nfts/sync', { id }).catch(() => null);
      if (r && done(r)) return true;
    }
    return false;
  }
  async function transact(id, path, body, note, done, success) {
    const r = await X.store.call(path, body);
    const total = r.request.messages.reduce((a, m) => a + BigInt(m.amount), 0n);
    if (!confirm(`${note}\n\nYour wallet will ask you to approve ${gram(total)} on ${cfg().network === 'mainnet' ? 'MAINNET' : 'testnet'} (includes network gas; unused gas is returned).`)) return;
    await X.store.send(r.request);
    X.toast('Sent. Waiting for the blockchain…');
    X.toast((await settle(id ?? r.id, done)) ? success : 'Not confirmed yet. Use “Check status” in a minute.');
    if (location.hash.startsWith('#market')) { $('#view').innerHTML = VIEWS.market(); }
  }
  A.nftMint = async () => {
    if (!chosen) { X.toast('Choose a picture first.'); return 'keep'; }
    await run(() => transact(null, '/api/nfts/mint', { file: chosen, title: $('#nft-title').value, description: $('#nft-desc').value }, 'Mint this NFT?', (r) => r.status === 'owned', 'Minted. It is in your wallet.').then(() => { X.tab.market = 1; $('#view').innerHTML = VIEWS.market(); }));
    return 'keep';
  };
  A.nftList = async (id) => { const price = $('#price-' + id).value.trim(); await run(() => transact(+id, '/api/nfts/list', { id: +id, priceGram: price }, `List for ${price} GRAM? The NFT moves to the sale contract until it sells or you cancel.`, (r) => r.status === 'listed', 'Listed for sale.')); return 'keep'; };
  A.nftBuy = async (id) => { await run(() => transact(+id, '/api/nfts/buy', { id: +id }, 'Buy this NFT?', (r) => r.mine && r.status === 'owned', 'Purchase confirmed. It is in your wallet.')); return 'keep'; };
  A.nftCancel = async (id) => { await run(() => transact(+id, '/api/nfts/cancel', { id: +id }, 'Cancel this listing and return the NFT to your wallet?', (r) => r.status === 'owned', 'Listing cancelled.')); return 'keep'; };
  A.nftCheck = async (id) => { await run(async () => { const r = await X.store.call('/api/nfts/sync', { id: +id }); X.toast('Status: ' + r.status); $('#view').innerHTML = VIEWS.market(); }); return 'keep'; };
});
