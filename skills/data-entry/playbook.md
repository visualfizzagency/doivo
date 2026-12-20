# ⌨️ Data Entry — Doivo Skill

Copy data between apps/forms accurately with verification at every step.

**Apps:** Excel, Google Sheets, Web forms, CRM  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "enter this data", "copy to sheet", "fill the form"
- BN: "data entry koro", "sheet e bosao", "form puron koro"

## Workflow
1. Map source fields → target fields; show the mapping before starting.
2. Enter in batches; validate formats (dates, phone, email) as you go.
3. Read back each batch from the target and diff against source.
4. Report entered/skipped/failed with reasons; never guess missing values.

## Grounding hints
- Tab order + field labels via UIA; paste values, avoid retyping long strings.
- Duplicate check before creating records.

## Safety & permissions
- Permissions: screen.read, files.read, files.write, app.control (ask-first default)
- Always confirm: submit-final, delete-records, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Personal data: minimum necessary, never exported elsewhere.
- CAPTCHA/OTP steps are handed to the user.
- Audit log of every record touched.
