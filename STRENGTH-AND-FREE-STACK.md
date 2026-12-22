# Doivo strength + free stack (no VPS) — 22 Dec 2026

Constraint: NO VPS. Everything runs on Cloudflare free, the user's device
(extension / Desktop / browser-local model), MCP tools the user connects,
and free provider APIs.

## Implemented now (free)
1. **User-browser bridge** (`browser-extension/` + `assets/browser-bridge.js`):
   pairing code, per-site approval in extension popup, per-action permission
   in chat, open/read/click/type/scroll/screenshot/list/close tabs, stop
   button both sides, password/OTP/card fields refused. This is the browser
   medium — the user's own logged-in browser, zero server cost, scales with
   users because compute is on their device.
2. **Smarter routing**: per-provider health EWMA (success + latency) adjusts
   lane order inside task preference; hedged second lane after 5s on hard
   tasks; dead lane = 20s timeout + cooldown (existing).
3. **Logged-in users unlock keyed pool** via their Doivo session (30/min
   fair use) — chat hedges kilo (0s) -> gateway keyed pool (1.5s) ->
   pollinations (3s): faster first token + stronger lanes.
4. **Answer cache**: identical single-turn public questions served from KV
   (hash key, 6h TTL, quality-passed only, personal/time-sensitive skipped).
   KV free: 100k reads/day, 1k writes/day — cache writes only on pass.
5. **Verification**: quality score /20 + critic/revise/repair ladder
   (existing), now fed by health routing + cache only stores passed answers.
6. **Skills**: +browser-agent, +seo-marketing, +business optional skills.
7. **Free search lanes**: Exa (free $10/mo, ~2,500 lite searches, no card)
   and Tavily (1,000 credits/mo free) wired into /search ahead of keyless
   Bing/DDG — live the moment owner adds EXA_API_KEY / TAVILY_API_KEY secret.
8. **Browser-local model** (`assets/local-model.js`): Chrome built-in Prompt
   API when present; WebLLM WebGPU small model opt-in download (~350-700MB,
   cached). Simple tasks/offline fallback on user GPU, $0 server cost.
   Honest: small model, not frontier quality; hard tasks use provider pool.

## Free mediums compared (researched Dec 2026)
| Medium | Free limit | Use in Doivo | Limit/honest cost |
|---|---|---|---|
| User extension/Desktop | unlimited (user device) | real browsing, logged-in sites, PC work | user must install; device must be on |
| Cloudflare Workers free | 100k req/day, 10ms CPU | gateway, routing, auth, cache | CPU cap; KV writes 1k/day |
| Cloudflare Browser Rendering free | 10 browser-min/day, 3 concurrent | only JS-heavy page reads, rare | far too small for user browsing — extension is the answer |
| Workers AI free | 10k neurons/day (~300 answers) | extra lane if bound | small; needs binding |
| WebGPU local model | user GPU, model download once | offline/simple, privacy | weak model, download size, device variance |
| Exa / Tavily search | ~2,500 / 1,000 searches/mo | grounded research | monthly cap; key needed (free, no card) |
| MCP user tools | user's own tools | image/video/mail/calendar | user connects + permission per call |
| Free provider pool | per-provider quotas | main intelligence | quotas/cooldowns; routing+cache stretch it |

## Provider registry status (checked 22 Dec 2026)
Live ready (12): gemini, groq, z-ai-glm, cohere, requesty, novita,
siliconflow, vercel-ai-gateway, baseten, arcee, kilo-gateway (no-key),
pollinations (no-key). Aux: voyage-embeddings.
Registered but no key (not live until free key added): openrouter,
nvidia-nim, sambanova, sensenova, gitee-ai, dashscope-qwen, ollama-cloud,
ai21, inference-net, fireworks, cerebras (card), scaleway, longcat, nebius,
hunyuan, byteplus, baidu-qianfan, modelscope, cloudflare-workers-ai
(needs account id + token), exa/tavily search (new).
Excluded on purpose: llm7 (ToS pooling), xai-grok (paid only).
Live test 22 Dec: gateway answered via kilo-gateway; direct kilo OK.

## Ranked next moves (cost)
1. Add EXA_API_KEY + TAVILY_API_KEY free keys — $0, search quality jump.
2. Publish extension: Edge Add-ons $0, Firefox AMO $0, Chrome Web Store $5 once.
3. More free provider keys (openrouter, nvidia-nim, sambanova, ollama-cloud)
   — $0, each adds lane depth. Owner signup, no card ones first.
4. Workers AI binding as extra lane — $0 within 10k neurons/day.
5. Local-model UI toggle in chat (load button + progress) — $0.
6. D1 (5GB free) for usage/analytics instead of KV writes — $0, saves KV quota.
7. Only if revenue arrives: Workers Paid $5/mo (lifts CPU/KV/browser caps).
   Still no VPS needed.
