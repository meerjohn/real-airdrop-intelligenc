# REAL AIRDROP INTELLIGENCE - web app (PWA)

- `site/`   the app. On static hosting it runs as a preview on the visitor's device.
- `core/`   rules shared by the server and the preview (slots, tasks, games). Run `cp core/*.js site/` after editing.
- `server/` API, PostgreSQL schema, accounts, wallet linking, campaigns and reward tracking, support, community, video, AI studio, TON NFTs, admin.
- `scripts/backup.sh` database backup and restore notes.

## Run and test
    npm ci
    DATABASE_URL=postgresql://... npm start
    npm test                # server rules and API (needs PostgreSQL: TEST_DATABASE_URL)
    npm run test:browser    # phone and desktop browsers against the real server (needs Playwright)
    node test/e2e.js && node test/games.js    # static preview

## Deploy
`render.yaml` + `Dockerfile` (Render), Supabase (database and a **private** storage bucket named `media`),
Resend (email, verified domain). Variables: `.env.example`. The database tables are created at start-up.
Admin panel: `/admin.html`, signed in as an ADMIN_EMAILS account or with ADMIN_TOKEN.
Run one server instance: rate limits are held in memory.

Public preview: GitHub Pages from the `gh-pages` branch (a copy of `site/` without the admin files).

## Safety defaults
Testnet only. Payments off until `PAYMENTS_ENABLED=true`; mainnet also needs `MAINNET_APPROVED=true`
(payments) or `NFT_MAINNET_APPROVED=true` (NFTs). The server never holds a wallet key and sends no coins.

## Not tested or not built
- Not yet run against real Supabase, Resend, OpenAI, TON Center or a real wallet. Those calls are tested with
  stand-ins; NFT contracts are tested on a local TON chain (@ton/sandbox).
- Face / identity verification has no provider; an administrator marks members as verified.
- Videos are served as uploaded (no transcoding). No automatic content moderation; videos wait for review.
- No refund sending, no load test, no independent security review or legal review.
