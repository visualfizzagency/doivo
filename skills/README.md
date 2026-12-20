# Doivo Skills

**Core bundle — built in, auto-on for every user, zero setup**
(owner rule, 20 Dec 2026): the core prompt system (identity, language
rule, honesty, quality checklist) runs on every request, and 5 core
chat skills auto-select by task. Each carries instructions, a mini
example, a pre-answer checklist and an output format.

| Core skill | For |
|---|---|
| 🔎 Research | facts vs opinion, uncertainty, no invented sources |
| 💻 Coding | runnable code, debugging, edge cases |
| ✍️ Writing | tone-matched writing in the user's language |
| 🧮 Data & Math | step-by-step working, sanity-checked numbers |
| 📄 Document | faithful summaries, exact figures |

**Optional skill store — off by default, user toggles in Settings**
(saved per account as `settings.enabledSkills`, synced via gateway
`/me/data`; injected only when enabled and relevant):

13 packs, each `manifest.json` (triggers EN/BN, permissions, safety),
`playbook.md`, `examples.md`: 🎨 Photoshop Designer · 📊 Excel & Sheets ·
🗂️ File Organiser · 🔎 Browser Research · ✉️ Email Writer ·
📱 Social Post Maker · 💻 Code Helper · 🎞️ Presentation Builder ·
📄 PDF & Docs · 🎙️ Meeting Notes · 🌐 Translation (all languages) ·
⌨️ Data Entry · ⏰ Time Management.

Router: `index.json` — match user intent to triggers, load 1–2 packs,
ask-first permissions, always confirm delete/send/pay/password/OTP,
blackout banking/password-manager/private chats, reply in the user's
language, use the user's custom assistant name. Gateway catalogue:
`GET /skills`.
