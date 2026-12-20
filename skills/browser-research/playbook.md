# 🔎 Browser Research — Doivo Skill

Search the web, compare options, verify facts and summarise with sources.

**Apps:** Chrome, Edge, Firefox  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "research this", "compare prices", "find best", "is this true"
- BN: "research koro", "dam compare koro", "sotti kina dekho", "best ta khujo"

## Workflow
1. Restate the question and what a good answer needs (price/date/spec).
2. Search 3+ independent sources; prefer primary/official pages.
3. Open pages, extract facts with dates; note disagreements explicitly.
4. Answer in the user's language: conclusion first, table for comparisons, source links.
5. Say what could not be verified instead of guessing.

## Grounding hints
- Address bar + find-in-page; read DOM text before screenshots.
- Never log in, submit, or buy during research unless the user separately confirms.

## Safety & permissions
- Permissions: screen.read, web.browse (ask-first default)
- Always confirm: submit-forms, purchase, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Sponsored results are labelled as such.
- Prices need currency + date checked.
- No copying long copyrighted text — summarise.
