# Doivo gateway — deploy (free tier)

OpenAI-compatible `POST /v1/chat/completions`, `GET /v1/models`, `GET /health`.
Every reply names provider + model + $0.

**Access-token gate (quota protection):** keyed providers are callable ONLY
with a valid token (`Authorization: Bearer <token>` or `X-Doivo-Token`),
checked against secret `DOIVO_ACCESS_TOKENS` (comma-separated). No token /
no tokens configured = public no-key lanes only (Kilo, Pollinations),
15 req/min/IP; token traffic 60/min/IP. CORS allows our site origin.
Deploy WITHOUT provider keys first, set tokens, then add keys.

**Ads stats:** `POST /ads/event {campaign,type:impression|click}` aggregate
counters only (no user tracking, no pixels); `GET /ads/stats?campaign=&from=&to=`
daily impressions/clicks/CTR for the advertiser dashboard. Bind KV namespace
`ADS_KV` for persistence (else in-memory, resets); optional secret
`ADS_STATS_TOKEN` to require an advertiser code header for stats.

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
