# Doivo Browser extension

Lets the Doivo web chat work in **your own browser** — no server browser, no VPS.
Commands travel chat tab -> extension -> your other tabs, on your device only.

## Safety model
- Pairing code: chat shows a code, you type it into the extension popup.
- Per-site permission: first time Doivo touches a site, the extension badge
  shows "?" — open the popup and Allow once / Always this site / Deny.
- Per-action permission in chat before open/read/click/type/screenshot.
- Stop button in popup and chat; unpair wipes pairing + allowed sites.
- Never passwords: password/OTP/card fields are refused for typing and are
  cleared before page text is read. Log in yourself; Doivo works after.

## Install (until store listings are live)
Chrome/Edge: download this folder (or the zip from doivoai.com/download),
open chrome://extensions (Edge: edge://extensions), enable Developer mode,
"Load unpacked", select the folder.
Firefox: about:debugging -> This Firefox -> Load Temporary Add-on ->
select manifest.firefox.json (temporary until signed via addons.mozilla.org).

## Store publishing (owner accounts needed)
Chrome Web Store: one-time $5 developer fee. Edge Add-ons: free.
Firefox AMO: free, needs signing. Until then, load-unpacked is the route.
