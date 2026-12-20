# Doivo Pro-Level Layer — honest architecture

Goal (owner direction, 20 Dec 2026): free/third-party APIs alone will not
match Claude Pro / ChatGPT Pro raw model power. Compensate with routing,
skills, tools, planning and verification so the *service* feels close
(19/20) for everyday work. Never claim we are those models, never show a
model name in chat, never fake a capability that is not wired.

## Quality bar (owner, 20 Dec 21:23 — hard target, measured not promised)
- Target: **18–19/20** against Claude Pro / ChatGPT Pro quality on the
  same everyday tasks. **15–16/20 is NOT acceptable** — an answer scoring
  in that band must be escalated (stronger lane, critic revise, or retry
  with the skill prompt) whenever the call budget allows, not shipped
  as-is.
- Honest limit: this is a target we *measure* with the benchmark in
  `eval/` (blind scoring, same prompts), never a guarantee and never a
  marketing claim of equality. If the benchmark median is below 18, the
  fix is better routing/skills/critic — not softer scoring.

### Scoring rubric (20 points, used by gateway gate + eval)
| Dimension | Points | What earns them |
|---|---|---|
| Correctness | 6 | Facts/numbers/code right; no invented sources, dates or APIs; uncertainty admitted |
| Completeness | 5 | Every part of the ask answered; edge cases / next step where relevant |
| Reasoning | 4 | Sound steps, no contradictions, working shown for math/debug |
| Format | 3 | Readable structure, runnable code fences, right length for the ask |
| Language | 2 | Replies in the user's language/script (incl. Bangla/Banglish), natural tone |
- Gateway gate computes a deterministic proxy score per answer (defect
  checks + completeness/format/language signals). It cannot verify truth
  by itself — the critic pass and the human-scored benchmark do that.
- Thresholds: complexity 1 (fast chat) ≥17, complexity 2 ≥18,
  complexity 3 ≥18 with critic. Below threshold + budget left =
  escalate; below threshold + budget spent = ship best attempt and log
  the miss for tuning (never loop, never burn quota silently).
- Score logging: aggregate only (date, task, score band, escalations,
  provider lane) — **no prompt or answer text stored**. Console log now;
  KV aggregate (`QUALITY_KV`, else `AUTH_KV`) when bound. Review weekly:
  tasks with frequent <18 get stronger default lane / better skill block.

## Principle: spend compute only where it buys quality
- Fast chat / simple Q: 1 call, cheapest fast lane. No ensemble.
- Medium task (writing, code snippet, explanation): 1 call, best-fit lane
  + skill prompt + self-check instructions inside the same call.
- Hard / high-stakes task (long code, research, math proof, business doc,
  user asks "best/pro/careful"): plan → draft → critic → revise.
  Max 3 model calls, only when complexity score or explicit flag says so.
- Every extra call must be justified by the classifier, not by default.
  This protects free quota and latency.

## 1. Task classifier (gateway, zero model calls)
Keyword/regex + length heuristics on the last user message (EN + Bangla +
Banglish triggers). Output: `{task, complexity 1-3, skills[], lane}`.
Tasks: `coding | reasoning | writing | research | math | vision |
long-doc | translation | fast-chat`.
Complexity rises with: length, multi-part asks, code blocks, "step by
step / compare / plan / debug / proof", attached long text.
Classifier is deterministic and free — no LLM call burned on routing.

## 2. Model-lane routing table
Lanes are ordered provider preferences per task, intersected with what is
actually configured (keys present) or no-key lanes for public traffic.
- coding: groq/nvidia/z-ai/openrouter-free → kilo
- reasoning/math: openrouter-free/groq/nvidia → kilo
- writing/translation: gemini/cohere/z-ai → kilo/pollinations
- research: gemini/openrouter (long context) → kilo (+ web tool when wired)
- long-doc: gemini/dashscope-qwen (long context) → kilo
- vision: gemini/qwen-vl lanes only when image input exists; otherwise
  say honestly that image reading needs that lane/key.
- fast-chat: kilo/pollinations first (no-key, fast), keyed lanes saved.
Fallback always walks the full pool; a lane is a preference, not a wall.
Per-key round-robin + 10-min cooldown on 429/402/403 already in gateway.

## 3. Skill-pack injection — built-in for EVERY user, extras optional
Owner rule (20 Dec 21:23): like the skill/prompt setup we use in Claude
for good output, the core system is **built in and auto-on for every
user — zero setup**. Extra skills exist for users who want them later.
- **Core bundle (auto-on, cannot be turned off):** the core prompt
  system (identity + language rule + honesty + quality checklist) on
  every request, plus 5 core chat skills — research, coding, writing,
  data-math, document — auto-selected by task. Each core skill block
  carries instructions, a mini example, a pre-answer checklist and an
  output format (Claude-skill style, compact for token cost).
- **Optional skill store (off by default, user toggles):** the 13
  desktop/productivity packs (Photoshop, Excel & Sheets, File Organiser,
  Browser Research, Email Writer, Social Post, Code Helper,
  Presentation, PDF & Docs, Meeting Notes, Translation, Data Entry,
  Time Management) listed in Settings with on/off toggles. Enabled
  skills are saved per account (`settings.enabledSkills`, local +
  gateway `/me/data` sync) and injected only when enabled *and*
  relevant — or when the user explicitly asks for that skill.
- Router picks 1-2 skills by trigger match; only their compact block is
  injected (not whole playbooks) to save tokens. Desktop agent loads the
  full pack; web chat loads the compact block. Same skill ids.
- Rules in every block: reply in user's language, ask-first before
  risky actions, confirm delete/send/pay/password/OTP, verify after
  acting, admit uncertainty, cite sources for research, show working
  for math, runnable code + edge cases for coding.
- Catalogue endpoint: gateway `GET /skills` (core + optional, with
  `builtIn` flags) so site/Desktop render the same store.

## 4. Planner loop (complexity 3 only)
1. Plan: model outputs a short internal plan (not shown as fake thinking;
   may show a one-line "working on it" state in UI later).
2. Act: draft answer following the plan + skill block.
3. Verify: critic pass (different lane when possible) checks: answered
   the actual ask? facts/numbers consistent? code runnable? missing
   part? language matches user?
4. Revise: only if critic finds a real defect; one revision max.
Stop conditions: max 3 calls, max ~45s budget, quota guard below.

## 5. Draft + critic ensemble (optional flag)
Request flag `doivo: {critic: true}` or auto when complexity=3 and the
request is authenticated (keyed pool). Public no-key traffic: critic
only if user explicitly asks and rate budget allows — protects the
shared no-key lanes (Pollinations 1/45s/IP etc.).

## 6. Quality gate: score, then escalate inside the budget
Every answer is scored 0–20 (rubric above) with cheap deterministic
signals, zero extra calls: empty/too-short for the ask, bare refusal,
placeholder text, truncated code fence, wrong language script vs user,
missing structure for a multi-part ask, no working shown for math, no
code block for a coding ask. Hard defects (empty/refusal/placeholder/
truncated) cap the score below threshold automatically.
Escalation ladder when score < threshold and call budget remains:
1. **Critic revise** — a reviewer pass scores the draft against the
   rubric and lists concrete defects; one revision fixing them
   (complexity 3 / explicit flag / below-threshold medium tasks).
2. **Stronger-lane retry** — re-ask on the next preferred lane
   (different provider than the weak answer) with the skill prompt
   emphasised and the defect named.
3. Ship the best-scoring attempt; log the score band + escalation count
   (aggregate, no text) for tuning.
Budget (caps, not defaults — a passing answer costs 1 call): fast/
medium ≤2, hard ≤3, explicit critic = 3 (draft+critic+revise).
Critic/retry/repair all draw from the same budget. Public
no-key traffic: escalation only on hard defect or explicit critic flag,
protecting shared no-key lanes.

## 7. Tools (wire in this order, all free/safe first)
1. Calculator/date: deterministic in gateway (no model arithmetic).
   Status: designed; implement as pre-tool when math detected.
2. Web search/fetch: needs a free search API key (owner signup) or
   fetch-only URL reader with SSRF guard (block private IPs, size cap).
   Until wired, research answers must say "no live web access in this
   chat yet" when freshness matters — never invent sources/dates.
3. File/PDF text: client-side text extraction, send text only.
4. Code-run: only in a sandboxed free runner with timeout/no network;
   never run user code on the gateway itself. Until wired, code is
   "reviewed, not executed" — say so when it matters.

## 8. Memory + context compression
Per-account saved data already exists (history/settings/name/language).
Next: rolling summary when history > ~30 messages (summarise old turns
into ≤500 tokens, keep last 10 verbatim), user facts list (name, language,
preferences) editable in Settings, never store passwords/OTP/payment.
Guest: local only, labelled as such.

## 9. Prompt templates
One system assembly: identity (custom assistant name) + language rule +
skill block(s) + task template (coding/research/writing/math/doc) +
honesty rules (no model name in chat, no fake unlimited/live claims,
admit limits) + user memory summary. Templates live in gateway code so
site and API behave the same.

## 10. Caching + rate-limit budgeting
- Cache exact-repeat public Q&A (hash of normalised question) in KV with
  TTL; never cache personal/authenticated answers.
- Budget: fast-chat 1 call; medium 1; hard ≤3. Critic/retry share the
  same budget. Per-IP limits already in gateway (15/min public,
  60/min authed) stay; ensemble counts as its real call count.
- Provider health: cooldown on 429/402/403 (done); add success-rate
  ordering later from logs, not guesses.

## 11. Eval / benchmark (how we know we hit 18–19/20)
`eval/benchmark.json` — fixed prompt set across coding, reasoning,
writing, research, math, document, translation and Bangla/Banglish,
each with must-include checks and known traps. Method (`eval/README.md`):
run the same prompts on Doivo and on Claude Pro / ChatGPT Pro, score
blind with the 20-point rubric, compare medians per category.
Pass bar: overall median ≥18 and no category median below 17; any
category at 15–16 triggers a routing/skill fix before new features.
Re-run after every routing/skill/model change; keep dated results.
Until the first benchmark run is scored, quality is *unmeasured* — say
so, never claim 18/20 as a fact.

## 12. First-party ads (ad-blocker resistant, honestly)
Owner rule: ads must survive ad blockers — achieved by serving them
first-party, not by fighting the user.
- Campaigns live in same-origin `ads.json`; the slot is **inline in the
  page HTML** (house ad server-rendered as fallback) and enhanced from
  the same-origin config — no third-party ad network, script, iframe
  or domain anywhere.
- Creative images, when used, are **same-origin files only** (relative
  paths; external image URLs are rejected by the slot code).
- Neutral, non-blocklist class/id names (`partner-note` etc.) so
  cosmetic filters don't hide a first-party house/sponsor note.
- Beacons go to a neutral first-party path (`/events/note` on the
  gateway origin; same-origin when the gateway is behind doivoai.com),
  aggregate impression/click counts only, no pixels or user tracking.
- Still honest: clearly labelled **Sponsored**, one dismissible slot
  above the composer, **never inside AI replies**, no anti-adblock
  wall, no punishment or degraded service for blocker users. If the
  config fetch fails, the inline house ad simply stays.

## What is implemented now vs pending
Implemented in gateway/site code (this change, not yet tested/pushed/
deployed): classifier, core-bundle auto-on + optional skill toggles
(per-account `enabledSkills`), lane routing, 0–20 quality scoring +
threshold escalation (critic revise / stronger-lane retry) inside the
call budget, aggregate score logging, `GET /skills`, first-party ad
slot (inline fallback, neutral names, same-origin creative, neutral
beacon path), eval benchmark set + rubric.
Pending: owner's go-ahead to test/commit/push, gateway deploy +
provider keys, first scored benchmark run vs Pro, web-search key,
calculator pre-tool, code-run sandbox, KV answer cache, memory summary
job, vision lane verification. Until deploy, live site chat uses the
no-key lanes with the client-side core prompt + skill hints only.

## Honest limits
Routing+skills+critic closes much of the gap on writing, coding help,
explanations, planning and documents. It does not equal a frontier
model on hardest reasoning, very long context, or agentic computer use;
Desktop agent + tools narrow that further. Marketing copy must say
"Pro-level help, free" style outcomes, never "same as Claude/ChatGPT Pro".
