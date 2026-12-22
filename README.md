# NTHAKA Farmers Market | Pilot v0.1

This is a portable, working pilot interface. It has two modes:

- **Demo:** runs without credentials; the sample eggs opportunities are illustrative and contain no real customer contacts. Changes stay in the current browser. Staff key: `demo`. Do not enter real customer data.
- **Live:** a single private Google Sheet records submissions, approvals and orders for website and WhatsApp. The Apps Script backend is accessed only through server-side Cloudflare Worker API routes.

## 1. Try it locally
Open the separate self-contained `NTHAKA_Farmers_Market_Demo.html` in Chrome or Edge. Alternatively, unpack this source archive, open terminal in the project folder, run `npm run dev` (Node 20+), and open http://localhost:3000. No npm dependencies are required.
Try posting an offer in the public demo. Demo data is stored on your device only; the separate staff portal requires a configured live backend and staff key.

## 2. Host free on Cloudflare Workers
1. Use the `MetaQuad/NTHAKA` repository. It contains only application source, synthetic demonstration data and instructions. Keep real `.env` files, keys and `.openai/` out of GitHub.
2. Open the Cloudflare dashboard, select Workers & Pages → Create application → Import a Git repository / GitHub. Authorize access only to this repository. Select `MetaQuad/NTHAKA` and use the free Workers plan.
3. Choose the project root and name `market` (must match `wrangler.jsonc`). Set the deploy command to `npx wrangler deploy`; leave the build command blank. Cloudflare will use `worker.mjs` and the `public/` static assets.
4. Deploy and open the assigned `workers.dev` address. No purchased domain is required. The interface remains in clearly marked demo mode until the live Sheets variables are configured. Test POST /api/market with `{"action":"config"}`; it should return `mode: demo` until you configure step 3 below.
5. Add the variables and secrets in Cloudflare Workers → your project → Settings → Variables and Secrets. Use Secret for credential values. This project has no actual credentials. Do not enter secrets in the source code.
6. After a verified deployment and live backend setup, link the test URL from the NTHAKA website's Commerce button. The webhook path is `/api/whatsapp`. The Workers free tier has request and CPU limits; confirm real WhatsApp webhook behavior before accepting customer transactions.

For an existing Worker, use Settings → Builds → Connect, choose `MetaQuad/NTHAKA` and `main`, and disable preview builds for this pilot. A new commit on `main` triggers the initial production build. Confirm the deployment and public route before sharing the URL.

Official documentation: https://developers.cloudflare.com/workers/ci-cd/builds/ and https://developers.cloudflare.com/workers/platform/limits/.

## 3. Connect the existing NTHAKA Commerce Google Sheet
Open your private NTHAKA Commerce workbook in Google Sheets. Its URL and credentials are intentionally omitted from the public repository.

1. Open the sheet as an authorized editor/owner. Extensions → Apps Script. Paste the entire contents of `google-apps-script/Code.gs` into Code.gs.
2. In Project Settings → Script Properties, set `MARKET_API_SECRET` to a random secret of at least 32 characters. Keep it private. Run `setupMarketplace` once using the editor and grant the required spreadsheet permission. It creates **Marketplace Listings** and **Marketplace Orders** without altering existing Supply Requests, Purchase Orders, Fulfilment or Old Records tabs. The setup refuses to overwrite a conflicting tab.
3. Deploy → New deployment → Web app. Execute as **Me**, access **Anyone** (if allowed by your Google Workspace policy). This exposes the endpoint, not the spreadsheet. The endpoint refuses requests without the secret. Never publish or share the workbook itself. Copy the /exec URL.
4. In Cloudflare Workers → your project → Settings → Variables and Secrets, add:
   - SHEETS_WEB_APP_URL — the /exec URL
   - SHEETS_API_SECRET — identical to the Apps Script property
   - OPERATIONS_KEY — a distinct random staff key of at least 16 characters
   - NTHAKA_WHATSAPP — official number in international digits, without + (confirm your preferred number)
5. Redeploy. Verify the app explicitly shows **Live pilot** and open the separate staff portal with the configured key. Submit a test listing, check the new row in Marketplace Listings, publish it and verify it appears publicly without names or phone numbers. Create a test match, verify Marketplace Orders and share its private tracking code only with the intended parties. Archive the test listings after testing.
6. Existing Commerce entries are NOT imported or overwritten. Staff can re-confirm the historical leads and submit them to the pilot. This prevents stale or duplicate advertisements.

Generate secrets locally with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Generate each independently. Never write them into client JS or commit them to GitHub.

## 4. WhatsApp
Web interface buttons work as click-to-chat or draft sharing. They do NOT automatically send a message. If NTHAKA_WHATSAPP is missing, WhatsApp opens a share/recipient chooser. 
The included `api/whatsapp.mjs` is an optional official Meta Cloud API webhook. It supports a simple structured conversational intake (commands, not free-form AI) and writes to the same Google Sheets backend. It has signature verification, phone-number ID checking, and deduplicates repeated supply/purchase message IDs. Real Meta integration is untested until you configure your own account:
- Configure WhatsApp Business Platform and the approved phone identity in Meta. Check whether your current number can coexist with your Business app before migration; do not disrupt the existing leasing number.
- Add server environment variables META_VERIFY_TOKEN, META_APP_SECRET, META_WHATSAPP_TOKEN, META_PHONE_NUMBER_ID, META_GRAPH_VERSION (set the supported Graph API version from your Meta dashboard).
- In Meta webhook setup use https://YOUR-TEST-DOMAIN/api/whatsapp and your verify token. Subscribe to messages and test with the approved test number.
- Incoming text MENU displays instructions. MARKET browses reviewed listings. STATUS NF-... shows minimal tracking information using the secret order code.
- Example: SELL | Eggs | 300 | trays | Weekly | Negotiable | Kabete | Demo Supplier | Grade A, collected at farm.
- Example: BUY | Eggs | 70 | trays | Monthly | 415 | Ngong | Test Buyer | Deliver on Tuesday.
- Submitted offers remain Pending until staff publish them. Bot replies only to incoming messages. Automated proactive alerts, templates, human handoff and free-form AI intake are future iterations. No real messages have been sent.

## 5. Pilot operating rules
- Maintain contacts privately. Public listings display product, quantity, location, specification and commercial indication only. Review public text for private information before publication.
- A listing is an offer/request, not a purchase agreement. Staff must confirm availability, buyer acceptance, specifications, price, logistics and payment terms before creating an order.
- A matched order reserves quantities based on all orders in the sheet; each recurring delivery is a separate confirmed order. Post new supply/demand for the next cycle; do not alter old order quantities manually. The script serializes writes with a lock.
- Order stages: Confirmed → Preparing → Dispatched → Delivered → Settled. Only mark Settled when payment has been reconciled. No payments or escrow are handled by the MVP.
- Staff must handle cancellations, returns, rejection and release of reserved quantities manually during the pilot; contact admin for these exceptions. Do not delete historical orders.
- Keep the sheet private and restrict editor access. The pilot uses one shared staff key held in memory, not full user accounts. Before broad public launch implement individual staff authentication, rate limiting/anti-spam, access audit, revised privacy terms, actual Meta outbound message handling, monitoring and backups.
- Google Sheets and Apps Script have quotas and are suitable for a low-volume test, not an indefinitely scalable transactional database. Monitor concurrency and API limits.
- `npm test` runs mock Apps Script lifecycle and webhook tests. It does not connect to real Google or Meta credentials.

## 6. Files
public/index.html, public/app.js — responsive interface and browser demo.
worker.mjs, wrangler.jsonc — Cloudflare deployment entry point and configuration.
api/market.mjs — secured server-side marketplace API.
api/whatsapp.mjs — official WhatsApp webhook adapter.
lib/sheets.mjs — server-side Apps Script connector.
google-apps-script/Code.gs — Google Sheets persistence, moderation, matching and fulfilment.
dev.mjs — local test server.
test.mjs — mocked integration tests.
.env.example — environment variable names, no secrets.

The pilot does not use Supabase.


## Separate staff website

The public marketplace has no staff link, interface, or staff actions in its JavaScript. The public `/api/market` endpoint accepts only config, listing, submission and tracking requests. The standalone staff portal uses `/api/admin`, which accepts staff actions only and validates the existing server-side `OPERATIONS_KEY`. Signing out clears private data from the staff UI.

1. Deploy the existing `market` Worker from main (configuration `wrangler.jsonc`). The standalone `/admin/` URL is an unlinked fallback portal, protected at the API by the staff key.
2. Deploy a second Worker with `npx wrangler deploy --config wrangler.admin.jsonc` (name `market-admin`). Its service binding targets the existing market Worker, so it does not need duplicated Sheets credentials or staff keys. When using Workers Builds, use that same deploy command for the second Worker.
3. Verify the assigned admin URL, sign in with the existing key, and share the URL only with authorised staff. The staff site does not serve customer routes. Both interfaces reuse the existing Sheets backend. For additional access control, configure an identity-based access policy before publicly distributing the admin hostname; the URL itself is not a security control.
