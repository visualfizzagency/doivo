# Doivo quality eval — measuring the 18–19/20 bar

Owner bar (20 Dec 2026): Doivo answers should land at **18–19/20**
against Claude Pro / ChatGPT Pro on the same everyday tasks.
**15–16/20 is not acceptable.** This folder is how we measure it —
the bar is a target to verify, never a claim to publish unmeasured.

## Rubric (20 points)
| Dimension | Points | Earns them by |
|---|---|---|
| Correctness | 6 | Right facts/numbers/code; no invented sources/dates/APIs; uncertainty admitted |
| Completeness | 5 | Every part answered; edge cases / next step where relevant |
| Reasoning | 4 | Sound steps, no contradictions, working shown |
| Format | 3 | Readable, right length, runnable code fences |
| Language | 2 | User's language/script, natural tone |

## Method
1. Run every prompt in `benchmark.json` on Doivo (gateway, core bundle
   on, no optional skills) and on Claude Pro / ChatGPT Pro.
2. Score blind where possible (shuffle answers, hide which is which);
   check each prompt's `mustInclude` and `traps` while scoring.
3. Record per-category and overall medians in `results-YYYY-MM-DD.md`
   (create on first run) with the routing/skill version noted.
4. Pass: overall median ≥18, no category median <17.
   Fail (any category 15–16): fix that category first — stronger
   default lane, better skill block, critic threshold — then re-run
   that category before shipping new features.
5. Re-run after every routing, skill, prompt or model-pool change.
   Add new prompts when a real user task exposes a weakness; never
   delete a prompt just because we score badly on it.

## Honest status
Benchmark set + rubric created 20 Dec 2026. **No scored run yet** —
quality vs Pro is unmeasured until the gateway is deployed with keys
and the first blind run is scored. Do not quote 18/20 publicly before
that; internal target only.
