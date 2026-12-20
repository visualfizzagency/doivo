# 🗂️ File Organiser — Doivo Skill

Sort, rename, deduplicate and find files safely across folders and drives.

**Apps:** Windows Explorer, Finder  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "organise downloads", "rename these files", "find duplicates", "sort by date"
- BN: "download folder sajao", "file rename koro", "duplicate file khujo"

## Workflow
1. Scan first, report counts by type/size/age — change nothing yet.
2. Propose the folder scheme (by type/project/date) and show 10 example moves.
3. On approval, move in batches; log every move to a undo file.
4. Duplicates: hash-compare, keep newest/largest, quarantine the rest — never hard-delete.
5. Final report: moved/renamed/quarantined counts + undo path.

## Grounding hints
- Explorer: address bar path entry, details view sorted, search box with kind:/size: filters.
- Prefer filesystem APIs over GUI drags; GUI only to show the user the result.

## Safety & permissions
- Permissions: files.read, files.write, files.move (ask-first default)
- Always confirm: delete, move-outside-user-folders, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- System/Program folders are off-limits.
- Rename keeps extension and original name in the undo log.
- Cloud-synced folders: warn that moves sync everywhere.
