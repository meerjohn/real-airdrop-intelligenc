// NFTs on TON using the standard collection, item and fixed-price sale contracts.
// The server never holds a key: it prepares messages that the member approves in their own wallet,
// then reads the chain to learn what actually happened.
const { Address, beginCell, toNano, storeStateInit } = require('@ton/core');
const { NftCollection } = require('@ton-community/assets-sdk/dist/nft/NftCollection');
const { NftItem } = require('@ton-community/assets-sdk/dist/nft/NftItem');
const { NftSale } = require('@ton-community/assets-sdk/dist/nft/NftSale');
const { storeNftMintMessage } = require('@ton-community/assets-sdk/dist/nft/types/NftMintMessage');
const { storeNftTransferMessage } = require('@ton-community/assets-sdk/dist/nft/types/NftTransferMessage');
const { createNftItemParamsValue } = require('@ton-community/assets-sdk/dist/nft/types/NftItemParams');
const { fail } = require('./db');
const { notify } = require('./notify');

// Gas sent with each step. Unused amounts are returned by the contracts.
const GAS = { deploy: toNano('0.05'), mint: toNano('0.1'), item: toNano('0.05'), sale: toNano('0.05'), transfer: toNano('0.2'), forward: toNano('0.05'), buy: toNano('1'), cancel: toNano('1') };
const boc = (cell) => cell.toBoc().toString('base64');
const stateInit = (init) => boc(beginCell().store(storeStateInit(init)).endCell());
const msg = (address, amount, { body, init, testnet = true } = {}) => ({ address: address.toString({ testOnly: testnet, bounceable: !init }), amount: String(amount), ...(body ? { payload: boc(body) } : {}), ...(init ? { stateInit: stateInit(init) } : {}) });
const collectionFor = (owner, base, key) => NftCollection.createFromConfig({
  admin: owner,
  content: beginCell().storeRef(beginCell().storeUint(1, 8).storeStringTail(`${base}/nft/c/${key}.json`).endCell()).storeRef(beginCell().storeStringTail(`${base}/nft/i/`).endCell()).endCell(),
  royalty: { numerator: 0n, denominator: 100n, recipient: owner },
});
const itemFor = (collection, index) => NftItem.createFromConfig({ collection, index: BigInt(index) });
const build = {
  deploy: (collection) => msg(collection.address, GAS.deploy, { init: collection.init }),
  mint: (collection, owner, index, suffix) => msg(collection.address, GAS.mint, { body: beginCell().store(storeNftMintMessage({ queryId: 0n, itemIndex: BigInt(index), value: GAS.item, itemParams: { owner, individualContent: suffix } }, createNftItemParamsValue().store)).endCell() }),
  sale: (seller, item, priceNano, createdAt) => NftSale.createFromConfig({ createdAt, marketplace: seller, nft: item, fullPrice: priceNano, marketplaceFeeTo: seller, marketplaceFee: 0n, royaltyTo: seller, royalty: 0n, canDeployByExternal: false }),
  deploySale: (sale) => msg(sale.address, GAS.sale, { init: sale.init }),
  toSale: (item, sale, seller) => msg(item, GAS.transfer, { body: beginCell().store(storeNftTransferMessage({ queryId: 0n, newOwner: sale, responseDestination: seller, customPayload: null, forwardAmount: GAS.forward, forwardPayload: null })).endCell() }),
  buy: (sale, price) => msg(sale, price + GAS.buy, { body: beginCell().storeUint(2, 32).storeUint(0, 64).endCell() }),
  cancel: (sale) => msg(sale, GAS.cancel, { body: beginCell().storeUint(3, 32).storeUint(0, 64).endCell() }),
};
// Reads through toncenter. Tests provide the same two functions from a local blockchain.
function toncenterChain(env, network) {
  const { TonClient } = require('@ton/ton');
  const client = new TonClient({ endpoint: (network === 'mainnet' ? 'https://toncenter.com' : 'https://testnet.toncenter.com') + '/api/v2/jsonRPC', apiKey: env.TONCENTER_KEY || undefined });
  return { deployed: (a) => client.isContractDeployed(a), open: (c) => client.open(c) };
}
function create({ db, env, files, chain }) {
  const network = env.TON_NETWORK === 'mainnet' ? 'mainnet' : 'testnet', testnet = network === 'testnet';
  const allowed = testnet || env.NFT_MAINNET_APPROVED === 'true';
  const base = String(env.APP_URL || '').replace(/\/$/, '');
  const net = allowed && base && files.ready ? chain || toncenterChain(env, network) : null;
  const ready = !!net;
  const need = (user) => {
    if (!ready) fail('NFT_OFF', !allowed ? 'Mainnet NFT sales are not approved.' : 'The NFT studio opens when the web address and file storage are configured.', 503);
    if (!user.wallet) fail('NO_WALLET', 'Connect your wallet first.', 401);
    return Address.parse(user.wallet);
  };
  const messages = (list) => ({ network: testnet ? '-3' : '-239', validUntil: Math.floor(Date.now() / 1000) + 600, messages: list });
  const itemData = async (address) => {
    const a = Address.parse(address);
    if (!(await net.deployed(a))) return null;
    return net.open(NftItem.createFromAddress(a)).getData();
  };
  async function mint(user, { file, title, description }) {
    const owner = need(user);
    const name = String(title || '').trim(), about = String(description || '').trim().slice(0, 500);
    if (name.length < 1 || name.length > 60) fail('BAD_NFT', 'Give the NFT a title of up to 60 characters.', 400);
    const f = await files.get(file);
    if (!f || f.userId !== user.id || !f.mime.startsWith('image/')) fail('BAD_FILE', 'Choose one of your own pictures.', 400);
    const u = await db.one('SELECT uid FROM users WHERE id=?', user.id);
    const collection = collectionFor(owner, base, `${u.uid}-${user.wallet.slice(-8)}`);
    const address = collection.address.toRawString();
    return db.tx(async (t) => {
      // One unfinished mint at a time, so item numbers never skip.
      for (const p of await t.all("SELECT id,address FROM nfts WHERE collection=? AND status='pending'", address)) {
        if (await itemData(p.address)) await t.run("UPDATE nfts SET status='owned', mintedAt=? WHERE id=?", Date.now(), p.id);
        else await t.run('DELETE FROM nfts WHERE id=?', p.id);
      }
      const index = (await t.one('SELECT COALESCE(MAX(itemIndex)+1,0) AS n FROM nfts WHERE collection=?', address)).n;
      const item = itemFor(collection.address, index);
      await t.run('INSERT INTO collections(userId,wallet,address) VALUES(?,?,?) ON CONFLICT DO NOTHING', user.id, user.wallet, address);
      const { id } = await t.one("INSERT INTO nfts(userId,ownerWallet,collection,itemIndex,address,file,title,description,status,createdAt) VALUES(?,?,?,?,?,?,?,?,'pending',?) RETURNING id", user.id, user.wallet, address, index, item.address.toRawString(), f.id, name, about, Date.now());
      await files.publish(f.id);
      const deploy = (await net.deployed(collection.address)) ? [] : [build.deploy(collection)];
      // Item metadata is served under the collection's base address plus this suffix.
      return { id: Number(id), request: messages([...deploy, build.mint(collection, owner, index, `${id}.json`)]) };
    }, 'nft:' + address);
  }
  const nftRow = async (id) => (await db.one('SELECT * FROM nfts WHERE id=?', Number(id) || 0)) || fail('NO_NFT', 'That NFT was not found.', 404);
  const liveSale = (id) => db.one("SELECT * FROM sales WHERE nft=? AND status IN ('pending','listed')", id);
  async function list(user, { id, priceGram }) {
    const seller = need(user), n = await nftRow(id);
    await sync(n.id);
    const now = await nftRow(id);
    if (now.ownerWallet !== user.wallet) fail('NOT_OWNER', 'Only the current owner can list this NFT.', 403);
    if (now.status !== 'owned') fail('NOT_READY', now.status === 'listed' ? 'This NFT is already listed.' : 'The mint has not reached the blockchain yet.');
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(String(priceGram)) || Number(priceGram) < 0.1) fail('BAD_PRICE', 'Set a price of at least 0.1.', 400);
    const price = toNano(String(priceGram)), item = Address.parse(n.address), createdAt = Math.floor(Date.now() / 1000);
    const sale = build.sale(seller, item, price, createdAt);
    await db.run("DELETE FROM sales WHERE nft=? AND status='pending'", n.id);
    await db.run("INSERT INTO sales(nft,sellerWallet,address,priceNano,createdAt,status) VALUES(?,?,?,?,?,'pending')", n.id, user.wallet, sale.address.toRawString(), String(price), Date.now());
    return { request: messages([build.deploySale(sale), build.toSale(item, sale.address, seller)]) };
  }
  async function buy(user, { id }) {
    need(user);
    await sync(Number(id));
    const n = await nftRow(id), s = await liveSale(n.id);
    if (!s || s.status !== 'listed' || n.status !== 'listed') fail('NOT_LISTED', 'This NFT is no longer for sale.');
    if (s.sellerWallet === user.wallet) fail('OWN', 'This is your own listing.');
    return { priceNano: s.priceNano, request: messages([build.buy(Address.parse(s.address), BigInt(s.priceNano))]) };
  }
  async function cancel(user, { id }) {
    need(user);
    await sync(Number(id));
    const n = await nftRow(id), s = await liveSale(n.id);
    if (!s || s.status !== 'listed') fail('NOT_LISTED', 'There is no active listing.');
    if (s.sellerWallet !== user.wallet) fail('NOT_OWNER', 'Only the seller can cancel.', 403);
    return { request: messages([build.cancel(Address.parse(s.address))]) };
  }
  // The blockchain is the only source of truth: this copies what it says into the database.
  async function sync(id) {
    const n = await nftRow(id);
    if (!net) return n;
    const data = await itemData(n.address).catch((e) => { console.error('chain', e.message); fail('CHAIN', 'The blockchain service is busy. Try again in a moment.', 502); });
    if (!data?.initialized || !data.owner) return n;
    const holder = data.owner.toRawString(), s = await liveSale(n.id);
    if (s && holder === s.address) {
      const sd = await net.open(NftSale.createFromAddress(Address.parse(s.address))).getData();
      // Listed only if the contract on chain carries exactly the price and seller recorded here.
      if (!sd.isComplete && sd.fullPrice === BigInt(s.priceNano) && sd.nftOwner?.toRawString() === s.sellerWallet) {
        await db.run("UPDATE sales SET status='listed' WHERE id=?", s.id);
        await db.run("UPDATE nfts SET status='listed', ownerWallet=?, mintedAt=COALESCE(mintedAt,?) WHERE id=?", s.sellerWallet, Date.now(), n.id);
      }
      return nftRow(id);
    }
    const account = await db.one('SELECT id FROM users WHERE wallet=?', holder);
    if (s && s.status === 'listed') {
      const sold = holder !== s.sellerWallet;
      if (await db.run("UPDATE sales SET status=?, buyerWallet=?, closedAt=? WHERE id=? AND status='listed'", sold ? 'sold' : 'cancelled', sold ? holder : null, Date.now(), s.id)) {
        if (sold) {
          const seller = await db.one('SELECT id FROM users WHERE wallet=?', s.sellerWallet);
          await notify(db, seller?.id, 'nft', `Your NFT “${n.title}” was sold.`, { ref: 'nft:' + n.id });
          await notify(db, account?.id, 'nft', `You now own “${n.title}”.`, { ref: 'nft:' + n.id });
        }
      }
    }
    await db.run("UPDATE nfts SET status=CASE WHEN status='hidden' THEN status ELSE 'owned' END, ownerWallet=?, userId=?, mintedAt=COALESCE(mintedAt,?) WHERE id=?", holder, account?.id || n.userId, Date.now(), n.id);
    return nftRow(id);
  }
  const SELECT = `SELECT n.id,n.title,n.description,n.status,n.address,n.collection,n.ownerWallet,n.createdAt,n.file,s.priceNano,s.sellerWallet,s.status AS saleStatus,
    COALESCE(NULLIF(u.username,''),u.uid) AS name,u.uid AS uid FROM nfts n JOIN users u ON u.id=n.userId LEFT JOIN sales s ON s.nft=n.id AND s.status IN ('pending','listed')`;
  const shape = (wallet) => (r) => ({ ...r, image: '/media/' + r.file, file: undefined, mine: !!wallet && r.ownerWallet === wallet });
  const market = async (user) => ({
    ready, network,
    listed: (await db.all(`${SELECT} WHERE n.status='listed' AND u.status='active' ORDER BY n.id DESC LIMIT 100`)).map(shape(user?.wallet)),
    mine: user ? (await db.all(`${SELECT} WHERE n.status<>'hidden' AND (n.ownerWallet=? OR (n.userId=? AND n.status='pending')) ORDER BY n.id DESC LIMIT 100`, user.wallet || '', user.id)).map(shape(user.wallet)) : [],
  });
  // Public metadata read by wallets and explorers.
  async function metadata(kind, key) {
    if (kind === 'c') return { name: 'REAL AIRDROP INTELLIGENCE creator collection', description: `Artwork by member ${key.split('-').slice(0, 2).join('-')}.`, image: base + '/img/icon-192.png' };
    const n = await db.one("SELECT * FROM nfts WHERE id=? AND status<>'hidden'", Number(key) || 0);
    return n ? { name: n.title, description: n.description, image: `${base}/media/${n.file}` } : null;
  }
  return { ready, network, mint, list, buy, cancel, sync, market, metadata };
}
module.exports = { create, build, collectionFor, itemFor, GAS };
