# Doivo promotional email: Listmonk + Postal (separate system)

## Separation rule (strict)
- Transactional mail (verification code/link, welcome): Resend, from
  `noreply@doivoai.com`, gateway only. Never promotion.
- Promotional mail: Listmonk (campaigns, lists, unsubscribe) + Postal
  (SMTP sending, DKIM, bounce/complaint webhooks), from
  `hello@news.doivoai.com` on its own subdomain and server.
- Different subdomain, different DKIM keys, different IP reputation.
  A promo spam complaint must never hurt verification mail delivery.

## Server needed (owner decision, morning)
- Small VPS, 2 vCPU / 4 GB RAM / 40 GB disk is enough to start
  (Hetzner CX22 class, about EUR 5/month). Ubuntu 24.04.
- Provider must allow outbound port 25. Hetzner: request unblock after
  first invoice paid. Avoid providers that permanently block 25.
- Reverse DNS (PTR) for the server IP must be set to the mail hostname,
  e.g. `postal.news.doivoai.com`, in the VPS panel.
- Clean IP: check against major blocklists before first send; ask provider
  for a different IP if listed.

## DNS records (promo subdomain only)
Replace SERVER_IP and keys with real values during setup.
- A: `postal.news.doivoai.com` -> SERVER_IP
- MX: `news.doivoai.com` -> `postal.news.doivoai.com` (priority 10)
- SPF TXT on `news.doivoai.com`: `v=spf1 mx a:postal.news.doivoai.com ~all`
- DKIM: Postal generates the key; publish its TXT record exactly as shown.
- DMARC TXT on `_dmarc.news.doivoai.com`:
  `v=DMARC1; p=none; rua=mailto:dmarc@doivoai.com; adkim=s; aspf=s`
  Move to p=quarantine, then p=reject, after 2-4 clean weeks.
- Return-path / bounce domain: Postal `rp.news.doivoai.com` CNAME as shown
  in Postal setup, so bounces align with the subdomain.

## Install outline (morning, with owner watching)
1. VPS + DNS above, PTR set, port 25 confirmed open (`nc -vz gmail-smtp-in.l.google.com 25`).
2. Postal: official docker install, create organisation + mail server
   `news.doivoai.com`, add DKIM record, create SMTP credential for Listmonk.
3. Listmonk: `docker compose up -d` from this folder, set admin password,
   SMTP settings point to Postal (host, port 25/587, credential from step 2).
4. Import ONLY opt-in export CSV from Doivo Admin > Users > Export opt-in CSV.
   Current opt-in count is 0, so first campaign waits for real opt-ins.
5. Test: send to own Gmail + Outlook + Yahoo, check spam folder, headers
   (SPF/DKIM/DMARC pass), mail-tester.com score target 9+/10.
6. Warm-up: 50, 100, 200, 500 per day to most engaged opt-ins first.
   Watch bounce under 2%, complaints under 0.1% in Postal + Listmonk.

## Compliance
- Explicit opt-in only, consent timestamp stored in Doivo.
- Listmonk double opt-in for any list signup form; one-click unsubscribe in
  every campaign; suppression list never mailed again.
- Footer: Doivo identity, website, contact. Honest subject lines.
- Disposable/unverified addresses never imported.

## Files here
- `docker-compose.yml`: Listmonk + Postgres.
- `.env.example`: copy to `.env`, fill secrets on the server only.
- Postal uses its own official installer; do not hand-roll its compose.

## Morning test checklist for owner
1. Admin > Email: paste Resend key, from stays noreply@doivoai.com, save,
   send test to own Gmail, register a test account, code + link arrive.
2. Decide VPS provider/budget for Listmonk + Postal.
3. After VPS: DNS + PTR, then install steps above together.
