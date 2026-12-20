# 🎙️ Meeting Notes — Doivo Skill

Turn recordings/transcripts into decisions, action items and follow-ups.

**Apps:** Zoom, Google Meet, Teams, Recorder  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "meeting notes", "action items", "summarise call"
- BN: "meeting er note banao", "ke ki korbe list koro"

## Workflow
1. Transcribe in the spoken language; keep names as heard, flag uncertain ones.
2. Structure: decisions, action items (owner + deadline), open questions.
3. Quotes only where wording matters; otherwise paraphrase.
4. Draft follow-up message; send only on confirmation.

## Grounding hints
- Transcript timestamps kept for every decision/action.
- Speaker labels verified against attendee list when available.

## Safety & permissions
- Permissions: files.read, files.write (ask-first default)
- Always confirm: send-to-attendees, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Recording consent is the user's responsibility — remind once.
- Sensitive HR/legal content stays local/private mode.
- No invented deadlines.
