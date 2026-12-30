# REAL AIRDROP INTELLIGENCE - web app (PWA)

- `site/`   the app (static files). Without a server it runs as an on-device preview.
- `core/`   slot, ticket, task and points rules shared with the server.
- `server/` API, database, wallet sign-in, joining payments, treasury records.
- `npm test` (server rules). `node test/e2e.js` (browser; needs Playwright).

## Two ways to host
**Installable preview (free, static).** Upload the `site/` folder to any HTTPS static host. It installs on a phone
as an app and runs on on-device test data: no real wallet, payments or shared records.

**Full application (no rebuild).** Host the Docker image with HTTPS and a persistent /data volume, set the variables
in `.env.example` (APP_DOMAIN is the web address), and the same screens use the server.
Joining payments stay off until PAYMENTS_ENABLED=true and TREASURY_ADDRESS are set. Try TON_NETWORK=testnet first.
Run `cp core/*.js site/` after changing anything in core/.

Native Android and iOS apps can use the same server API later.

## Hosting settings included
- `netlify.toml` (Netlify; for Cloudflare Pages set the output directory to `site`, with no build command)
- Public preview: GitHub Pages, served from the `gh-pages` branch (a copy of `site/` without the admin files).
- `render.yaml` (full server with a persistent disk, on a paid plan)

Admin dashboard: `https://YOUR-SERVER/admin.html`, signed in with ADMIN_TOKEN. It does not work on static hosting.
Check it with `node test/admin.js`.

## Not done
- TON Connect, the payment approval and the on-chain lookups are written but not tested against a real wallet or chain.
  Server tests use simulated chain data.
- No refund sending: a payment that arrives after a slot fills is listed for an administrator.
- The admin dashboard covers tasks, reviews, users, points, links and visibility. It does not yet create campaigns, edit slots,
  or record purchases and payouts (those are admin API routes).
- AI image generation, NFT minting, listing fees, game rewards and coin transfers are not built.
- NFT drafts and game history are stored on the device, not on the server.
- No load test or independent security review. SQLite suits one server only.
