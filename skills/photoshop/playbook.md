# 🎨 Photoshop Designer — Doivo Skill

Edit photos, remove backgrounds, resize, retouch and export social-media designs in Photoshop.

**Apps:** Adobe Photoshop  
**Languages:** all — understand and reply in the user's language (Bangla/Banglish/English included).  
**Assistant name:** uses the user's custom name/wake phrase.

## Triggers
- EN: "remove background", "resize this photo", "make a poster", "retouch", "change sky", "export as png"
- BN: "background remove koro", "chobi resize koro", "poster banao", "chobi thik koro"

## Workflow
1. Open the file the user named; if several match, show thumbnails and ask.
2. Duplicate the background layer first — never edit the original pixels.
3. Do the requested edit on named layers; keep text editable, never rasterize text unless asked.
4. Check edges at 200% zoom after cutouts; fix halos before export.
5. Export a copy (PNG/JPG/WebP as asked) next to the original with a clear suffix; keep the PSD.

## Grounding hints
- Canvas is vision-only: screenshot ROI + Set-of-Mark for tools; layers panel via UIA where exposed.
- Keyboard first: V move, M marquee, W quick selection, Ctrl+J duplicate, Ctrl+T transform, Ctrl+Alt+Z step back.
- Verify every action by re-screenshotting the canvas region, not the whole screen.

## Safety & permissions
- Permissions: screen.read, files.read, files.write, app.control (ask-first default)
- Always confirm: overwrite-original, export-over-existing, delete, send, pay, password, otp
- Blackout: password managers, banking, private chats are never captured.
- Kill switch: Esc x2 / mouse-move pause / voice stop. Audit log every action.
- Verify after every action; stale element refs fail loudly, never guess-click.

## Pitfalls
- Never flatten or overwrite the original file.
- Skin retouch: keep texture, no plastic look.
- Fonts: if a font is missing, ask before substituting.
