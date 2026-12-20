# ⏰ Time Management — Doivo Skill

Plan the day, manage calendar and reminders, run focus sessions, track deadlines and prep meetings — in the user's language.

**Apps:** Google Calendar, Outlook Calendar, Reminders, Clock  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "plan my day", "remind me", "schedule meeting", "focus timer", "deadline"
- BN: "ajker plan banao", "mone koriye dio", "meeting schedule koro", "focus timer dao", "deadline kobe"

## Workflow
1. Ask/confirm timezone and working hours once; store as preference.
2. Daily plan: fixed events first, then top 3 priorities, buffer between blocks; show as timeline.
3. Reminders: what + when + repeat; confirm back in user's language; verify it was created.
4. Focus/Pomodoro: agree length + task, start timer, gentle end signal, log completed sessions.
5. Deadlines: list with days-left, warn at agreed lead times, suggest next small step.
6. Meeting prep: agenda, attendees, last notes, questions — one-page brief before the meeting.
7. Evening review: done vs planned, move unfinished items with user approval, never silently drop.

## Grounding hints
- Calendar grid via UIA; event editor fields verified (title/time/guests) before save.
- Natural dates parsed explicitly ('kal sokal 9ta' → date+time read back for confirm).
- Notifications only through the user's chosen channel; quiet hours respected.

## Safety & permissions
- Permissions: screen.read, web.browse, files.read, files.write (ask-first default)
- Always confirm: create-calendar-event, send-invites, delete-events, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Never double-book: check conflicts and surface them.
- Invites/deletes always confirmed first.
- Health: suggest breaks; no all-night schedules without user insistence.
- Private calendar details never shared externally.
