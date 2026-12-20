# 📄 PDF & Docs — Doivo Skill

Read, summarise, convert, merge, split and fill PDFs and documents.

**Apps:** Adobe Acrobat, Word, Google Docs  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "summarise pdf", "merge pdf", "fill this form", "convert to word"
- BN: "pdf summary dao", "pdf merge koro", "form fill koro"

## Workflow
1. Identify document type, pages, language; extract text with page refs.
2. Summary: key points, dates, amounts, obligations — flagged separately.
3. Edits on a copy; form fields filled from user-provided data only.
4. Verify output opens, page count and layout intact.

## Grounding hints
- Text layer first, OCR only when scanned; bookmarks/outline for navigation.
- Form fields enumerated before filling; show filled values for review.

## Safety & permissions
- Permissions: files.read, files.write (ask-first default)
- Always confirm: sign-documents, overwrite-original, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Legal/financial docs: summary is not advice — say so.
- Signatures only by the user personally.
- Passwords/IDs never stored.
