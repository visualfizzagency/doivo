# Doivo — The free AI agent

**Say it. It does it. We provide the free APIs. No key needed.**

FreeAI-style agent site (own brand/copy) + Doivo Desktop feature (Skydive-style
Windows voice control, download/install/pair, coming soon, free).
LLMPool is a **separate project** — linked, not merged.

- 🌐 Live: https://visualfizzagency.github.io/doivo/
- 💬 Chat works today with **no user key**: browser → no-key providers
  (Kilo Gateway streaming → Pollinations → AI Horde), automatic fallback,
  free/$0 note per reply (no model name in chat; models listed on the Models page). Optional BYOK under "Advanced".
- 🗂 Registry: [`providers.json`](providers.json) — 38 verified usable free
  providers (20 Dec 2026): **3 live-no-key, 30 live-with-our-key,
  5 catalog-only**. Dead free tiers (Mistral, GitHub Models, Together,
  DeepSeek, Moonshot, xAI Grok…) listed under `excludedNotFree`, never
  claimed free. OpenRouter: 15 free models incl. `openrouter/free` router.
- 🔀 Gateway: [`gateway/`](gateway/) — OpenAI-compatible Cloudflare Worker,
  pools all keyed providers server-side behind an access-token gate (public
  traffic = no-key lanes only, so owner quota can't be burned). Deploy
  blocked 20 Dec: stored Cloudflare token can list Workers but upload = 403
  (no Workers edit scope). See gateway/README.md.
- 🧩 Skills: core bundle (research, coding, writing, data-math, document
  + core prompt system) **built in, auto-on for every user**, no setup;
  13 optional packs toggled in Settings, saved per account. Quality bar:
  18–19/20 vs Claude/ChatGPT Pro target, 15–16 not acceptable — scored
  per answer in the gateway with escalation, measured by the benchmark
  in [`eval/`](eval/) (not yet scored; see
  [`PRO-LEVEL-LAYER.md`](PRO-LEVEL-LAYER.md)).
- 📣 Ads: one dismissible **Sponsored** slot above the composer, never in
  replies, **served first-party** (inline house fallback + same-origin
  `ads.json`, same-origin creative only, neutral beacon path; no
  third-party ad network/scripts for blockers to strip, no anti-adblock
  wall); campaigns/packages owner-editable in [`ads.json`](ads.json).
  Advertiser portal + results dashboard (impressions/clicks/CTR/spend/daily
  chart, DEMO sample labelled until real events flow):
  https://visualfizzagency.github.io/doivo/advertise.html
- 🎙️ Doivo Desktop: Bangla/Banglish/English voice control for Windows,
  skill packs, privacy blackout (in development, free).
- 💚 Support: https://www.supportkori.com/hellomdayub

Honest note: free tiers have provider limits and some may train on prompts;
never paste secrets. No fake "unlimited" — fair-use queue when busy.
For critical work paid models can be better.

MIT © VisualFizz / Md Ayub Mondol

- 👤 Accounts: register/login/logout UI with email verification (gateway
  Worker, PBKDF2 + JWT, Resend when owner adds key — pending setup until
  then, never faked). Chat gates behind login once gateway is configured;
  open preview until then.
- 💳 Advertiser credit: prepaid USD wallet, $1 = $1 credit, click = CPC
  deduction, $0 = ads auto-pause, ledger + low-balance warning in dashboard.
  Top-up by manual invoice or crypto (USDT TRC20/BEP20, BTC, ETH — owner
  wallet addresses in ads.json, tx-hash verification by admin). Card
  checkout placeholder: payment setup pending.
