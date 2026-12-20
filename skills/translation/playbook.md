# 🌐 Translation — All Languages — Doivo Skill

Translate text, documents and speech between any languages, preserving tone and format.

**Apps:** Any app  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "translate this", "in English", "what does this mean"
- BN: "translate koro", "english e bolo", "mane ki"

## Workflow
1. Detect source language; confirm target if ambiguous.
2. Translate meaning + tone, not word-by-word; keep names, numbers, formatting.
3. Idioms get natural equivalents; note untranslatable terms briefly.
4. Documents: layout preserved, translated copy saved separately.
5. Reply in the user's language; offer pronunciation for spoken phrases.

## Grounding hints
- Selected text first; OCR for images; subtitle timing preserved for SRT/VTT.
- Glossary per user (brand names, preferred terms) reused consistently.

## Safety & permissions
- Permissions: screen.read, files.read, files.write (ask-first default)
- Always confirm: overwrite-original, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Legal/medical: flag that certified translation may be required.
- Never translate passwords/OTP content aloud.
- Dialect/register matched to audience.
