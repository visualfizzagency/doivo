# Doivo gateway — deploy (free tier)

OpenAI-compatible `POST /v1/chat/completions`, `GET /v1/models`, `GET /health`.
Tries keyed providers in order (OpenRouter free router first), then no-key
lanes (Kilo, Pollinations). Rate limit 30/min/IP. Keys only in host secrets.

## One step for the owner
Deploy on Cloudflare Workers (free) and paste keys into secrets yourself —
never in chat, never in this repo:

```bash
cd gateway
npx wrangler deploy
npx wrangler secret put OPENROUTER_API_KEY   # paste key when prompted
npx wrangler secret put GEMINI_API_KEY       # optional, add as many as you have
# ...any env var from ../providers.json (GROQ_API_KEY, NVIDIA_API_KEY, ...)
```

Then point the site/editor at `https://doivo-gateway.<subdomain>.workers.dev/v1`.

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
