# ✉️ Email Writer — Doivo Skill

Draft, polish and organise emails in the user's tone and language; sends only on confirmation.

**Apps:** Gmail, Outlook  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "write an email", "reply to this", "make it professional", "follow up"
- BN: "email likho", "reply dao", "professional kore dao"

## Workflow
1. Read the thread fully before drafting; note who owes what.
2. Draft in the user's language and tone: subject, greeting, one clear ask, sign-off.
3. Show the draft; edit until approved. Attachments named explicitly.
4. Send only after explicit 'send' confirmation; then verify in Sent.

## Grounding hints
- Compose window fields via UIA; recipient chips verified before send.
- Never auto-send, never BCC anyone silently.

## Safety & permissions
- Permissions: screen.read, web.browse (ask-first default)
- Always confirm: send, attach-files, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- No invented dates, amounts or promises.
- Sensitive threads: summarise, don't quote externally.
- Check recipient before every send.
