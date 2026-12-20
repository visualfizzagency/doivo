# Doivo gateway — deploy (free tier)

OpenAI-compatible `POST /v1/chat/completions`, `GET /v1/models`, `GET /health`.
Every reply names provider + model + $0.

**Access-token gate (quota protection):** keyed providers are callable ONLY
with a valid token (`Authorization: Bearer <token>` or `X-Doivo-Token`),
checked against secret `DOIVO_ACCESS_TOKENS` (comma-separated). No token /
no tokens configured = public no-key lanes only (Kilo, Pollinations),
15 req/min/IP; token traffic 60/min/IP. CORS allows our site origin.
Deploy WITHOUT provider keys first, set tokens, then add keys.

**Ads stats (first-party):** sponsor campaigns are served same-origin from
the site's `ads.json` + inline house fallback — no third-party ad network,
script or domain, so ad blockers have nothing third-party to strip; the
slot stays labelled Sponsored and dismissible, never inside replies, no
anti-adblock wall. Beacons: `POST /events/note {campaign,type:impression|click}`
(neutral path; `/ads/event` alias kept) aggregate counters only (no user
tracking, no pixels); `GET /ads/stats?campaign=&from=&to=` daily
impressions/clicks/CTR for the advertiser dashboard. Bind KV namespace
`ADS_KV` for persistence (else in-memory, resets); optional secret
`ADS_STATS_TOKEN` to require an advertiser code header for stats.

**Quality bar + skills (see ../PRO-LEVEL-LAYER.md, ../eval/):** every
answer is scored 0–20 (correctness 6, completeness 5, reasoning 4,
format 3, language 2); target 18–19/20 vs Claude/ChatGPT Pro, 15–16 is
not acceptable. Below threshold + budget left (medium ≤2 calls, hard
≤3) escalates: hard-defect repair on a stronger lane, critic
score+revise, or skill-emphasised retry; best attempt ships. Aggregate
score log only (no prompt/answer text): console + KV `QUALITY_KV`
(else `AUTH_KV`) daily per-task counters. Response metadata:
`doivo:{task,complexity,skills,coreSkills,critic,callsUsed,budget,quality{...}}`.
Core skills (research, coding, writing, data-math, document) + core
prompt system are **built in and auto-on for every user**; optional
skills are off by default, toggled in Settings, saved per account
(`settings.enabledSkills` via `/me/data`, also accepted per-request as
`doivo.enabledSkills`). Catalogue: `GET /skills`.

## One step for the owner
Deploy on Cloudflare Workers (free) and paste keys into secrets yourself —
never in chat, never in this repo:

```bash
cd gateway
npx wrangler deploy
npx wrangler secret put DOIVO_ACCESS_TOKENS  # invent a long random token for Doivo Desktop / paired clients
npx wrangler kv namespace create ADS_KV      # then bind as ADS_KV in wrangler.toml / dashboard
npx wrangler secret put OPENROUTER_API_KEY   # paste key when prompted
npx wrangler secret put GEMINI_API_KEY       # optional, add as many as you have
# ...any env var from ../providers.json (GROQ_API_KEY, NVIDIA_API_KEY, ...)
```

Then point the site/editor at `https://doivo-gateway.<subdomain>.workers.dev/v1`
and set `settings.gatewayUrl` in `../ads.json` to the gateway origin so ad
impression/click beacons + advertiser stats go live. Public site chat keeps
using no-key lanes; keyed pool serves token holders (e.g. paired Desktop).

Deploy attempt 20 Dec 2026 via stored Cloudflare token: token active, Workers
list readable, script upload **403 "No access to the specified resource"** —
token lacks Workers Scripts edit scope. Owner: deploy with wrangler (above)
or widen token scope, then redeploy.

## Key pools (multiple accounts)
Each secret may hold **comma-separated multiple keys**:
`key1,key2,key3` → round-robin rotation, per-key 10-minute cooldown on
429/402/403, then next key → next provider. `/health` shows pool sizes
(counts only, never values).

⚠️ Honest warning: pool across **many providers first**. Some providers ban
multi-account quota evasion — only add keys from accounts you legitimately
own and that allow this use. LLM7 ToS bans pooling without approval (leave
unset unless approved). xAI Grok has **no free tier** — its slot is
prepaid-credit only. Cerebras is trial-credit + card.

Verified locally 20 Dec 2026 with zero keys: `/health` OK, chat answered via
Kilo no-key lane. Not yet deployed — needs owner's Cloudflare account + secrets.

## Accounts (register / login / email verification)
`POST /auth/register {name,email,password}` → PBKDF2-hashed password in KV
`AUTH_KV`, verification token (hash stored, 24h expiry), email via Resend
when secrets `RESEND_API_KEY` + `AUTH_FROM_EMAIL` exist — until then register
returns `verificationPendingSetup:true` (honest, no fake email).
Verification mail carries a 6-digit code + link; `POST /auth/verify
{email,code|token}` verifies and sends the account-created welcome mail
(Resend templates in worker.js). `POST /auth/login` (verified only) →
HS256 JWT (secret `AUTH_JWT_SECRET`, 7 days), `GET /auth/me`,
`POST /auth/logout`, `GET /me/export`, `DELETE /me/data`,
`DELETE /me/account`.
OAuth: `GET /auth/google` + `GET /auth/github` (secrets
`GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`; callback
`<gateway>/auth/<provider>/callback`; optional `SITE_URL`). Until secrets
exist they return 503 setup-pending — no fake login. New OAuth users get
the welcome mail. Bind KV namespaces `AUTH_KV` + `ADS_KV` (in-memory
fallback is demo-only and resets). Homepage chat is a labelled demo;
real chat (`chat.html`) requires login. Until `settings.gatewayUrl` in
`../ads.json` points here, login shows honest setup-pending.

## Advertiser prepaid credit wallet (USD)
$1 top-up = $1 credit. `POST /ads/topup-request {advertiser,email,amountUsd,
method,ref}` → pending. Admin (header `X-Admin-Token`, secret `ADMIN_TOKEN`):
`POST /admin/ads/approve-topup {id}` credits balance + ledger entry;
`POST /admin/ads/set-campaign {campaign,advertiser,cpcUsd}`;
`POST /admin/ads/refund {advertiser,amountUsd,note}`.
Click beacons deduct CPC (impressions free); balance $0 auto-pauses
(`GET /ads/active?campaign=`). `GET /ads/wallet?advertiser=` → balance,
low-balance flag, ledger (topups / click deductions / refunds).

**Crypto top-up (manual, no processor account):** advertiser sends USDT
(TRC20/BEP20), BTC or ETH to the owner's wallet addresses published in
`../ads.json` (`payment.crypto` — owner fills his OWN addresses, empty =
not accepting), submits tx hash + amount as a top-up request. Admin verifies
on-chain in a block explorer (amount, destination, confirmations), then
approves — credit = **USD value at confirmation time** (volatility note).
**Auto crypto (NOWPayments IPN, wired):** `POST /ads/topup/invoice
{advertiser,amountUsd}` creates a NOWPayments invoice; IPN webhook
`POST /ads/topup/webhook` verifies HMAC-SHA512 signature (secret
`NOWPAYMENTS_IPN_SECRET`, header `x-nowpayments-sig`, key-sorted JSON),
credits USD balance on `finished/confirmed`, idempotent by `payment_id`,
ledger entry written. Owner step: free NOWPayments account, set payout
wallet address there, put `NOWPAYMENTS_API_KEY` + `NOWPAYMENTS_IPN_SECRET`
into Worker secrets, set `payment.autoCrypto.enabled=true` in `../ads.json`.
Until then invoice endpoint returns 503 and the portal button stays
disabled ("setup pending") — manual crypto remains the fallback.
Card checkout: placeholder only, payment setup pending.

## Unified admin backend + PayStation (one backend)
Admin UI: `doivo-ads-portal/admin/` (users, chat aggregate, advertisers,
campaigns, revenue/balance, payments, settings). Endpoints:
`POST /admin/login` (secret `ADMIN_PASSWORD` -> JWT role:admin),
`GET /admin/overview`, `GET|POST /admin/settings/payments`,
`POST /admin/settings/payments/test`, `GET /payments/status`,
`POST /payments/paystation/checkout`, `GET /payments/paystation/callback`,
`POST /payments/paystation/ipn`.
Owner flow: deploy gateway, set secrets `ADMIN_PASSWORD` +
`SETTINGS_ENCRYPTION_KEY` (base64 32 random bytes), log in to Admin >
Settings, paste PayStation merchant ID/password (+API key if given) —
stored AES-GCM encrypted in KV, masked/write-only, checkout activates
immediately. Alternative: `PAYSTATION_MERCHANT_ID`/`PAYSTATION_PASSWORD`/
`PAYSTATION_API_KEY`/`PAYSTATION_ENV` env secrets (take precedence).
`USD_BDT_RATE` var sets BDT charge per $1 credit (default 120, owner to
confirm). Credit only after server-side `/transaction-status` verify
(callback + unsigned IPN are triggers only), idempotent per invoice,
ledger entry `PayStation <invoice> trx <id>`. Refund: existing
`POST /admin/ads/refund` deducts balance + ledger note; settle money via
PayStation merchant panel. Until credentials exist: checkout 503
setup-pending, ads dummy/off publicly, house ads only. International/
dual-currency cards depend on merchant account approval — confirm with
PayStation. Set IPN URL in merchant panel to
`https://<gateway>/payments/paystation/ipn`.
