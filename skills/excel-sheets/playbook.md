# 📊 Excel & Sheets — Doivo Skill

Build, clean, formula-fix and summarise spreadsheets in Excel and Google Sheets.

**Apps:** Microsoft Excel, Google Sheets, LibreOffice Calc  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "make a budget sheet", "add formula", "clean this data", "pivot table", "total sales"
- BN: "hisab er sheet banao", "formula bosao", "data sajao", "total ber koro"

## Workflow
1. Read headers + first rows; state what the data is before changing anything.
2. Work on a copy or new sheet tab named with date; original tab untouched.
3. Formulas over hard-coded values; use structured refs / named ranges where possible.
4. Format: header row bold+fill, numbers with thousand separators, dates ISO, freeze panes, filters on.
5. Verify: totals cross-checked with a second method (SUM vs SUBTOTAL / status bar).

## Grounding hints
- Name Box jumps to cells; Ctrl+Arrow finds data edges; formula bar is UIA-readable.
- Sheets: Ctrl+Home, explore button for charts; prefer keyboard over mouse drags.
- Read values back after writing — never trust a blind paste.

## Safety & permissions
- Permissions: screen.read, files.read, files.write, app.control (ask-first default)
- Always confirm: overwrite-original, delete-rows, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Never delete rows without showing them first.
- Money: 2 decimals, currency from context, ask if unclear.
- Large files: filter before editing, warn before volatile formulas.
