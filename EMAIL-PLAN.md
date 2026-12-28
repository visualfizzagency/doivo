# Doivo email plan (29 Dec 2026)

## Current state
- Verification code + link, resend code, welcome mail: implemented in gateway.
- Sending needs Resend: owner creates free Resend account, verifies doivoai.com
  domain (DKIM + SPF records Resend shows), pastes API key + from address in
  Admin > Email. Key stored AES-GCM encrypted in KV, never returned.
- Until then mail is honestly reported as pending setup, never faked.
- Many signups use disposable addresses (maildrop.cc burst). Admin flags them;
  they are excluded from promotion export and should be cleaned periodically.

## Transactional vs promotion (keep separate)
- Transactional: verification, welcome, password/security. Resend, from
  noreply@doivoai.com. No marketing consent needed, still needs DKIM/SPF/DMARC.
- Promotion: only explicit opt-in users (checkbox at signup, consent timestamp
  stored). Unknown consent is NOT permission. Never mail the full user list.

## Sending service choice
- Own SMTP server: not recommended. VPS IP reputation starts at zero, port 25
  often blocked, deliverability to Gmail/Outlook will land in spam, and abuse
  handling, bounce processing and blocklist removal become our job. Cheap in
  cash, expensive in lost reach and domain reputation.
- Resend: simplest. Free tier about 3,000 emails/month, 100/day. Broadcasts
  feature handles audiences, unsubscribe and suppression. Good for verification
  now and small opt-in campaigns later. Paid tiers scale by volume.
- Amazon SES: cheapest at scale (about $0.10 per 1,000 emails), but needs AWS
  account, production access request, and we build/operate bounce, complaint,
  unsubscribe and suppression handling ourselves. Choose SES when opt-in list
  passes roughly 10k-20k or Resend cost matters.
- Owner decision 29 Dec: systems stay separate. Transactional = Resend
  noreply@doivoai.com. Promotion = Listmonk + Postal on own VPS/subdomain
  news.doivoai.com. Setup pack: infra/listmonk-postal/README.md

## DNS setup (owner, one time)
1. Use subdomain for bulk: mail.doivoai.com (protects root domain reputation).
2. DKIM: CNAME/TXT records from Resend/SES, exactly as shown.
3. SPF: include the provider, e.g. v=spf1 include:amazonses.com ~all or the
   Resend equivalent. One SPF record only.
4. DMARC: start p=none with rua reporting, move to quarantine then reject
   after 2-4 clean weeks. _dmarc TXT: v=DMARC1; p=none; rua=mailto:...
5. Custom MAIL FROM / return-path subdomain for bounce alignment.
6. Verify with mail-tester and Google Postmaster Tools before first campaign.

## Compliance rules for every campaign
- Explicit opt-in only, consent timestamp kept per user.
- One-click unsubscribe (List-Unsubscribe header + footer link), honoured
  immediately, suppression list never mailed again.
- Physical identity in footer: Doivo, website, contact email.
- Honest subject, no deceptive headers. Bangladesh + recipient-country rules
  (CAN-SPAM, GDPR where applicable) respected.
- Bounces/complaints auto-suppressed by provider; hard-bounce rate target
  under 2%, complaint rate under 0.1%.

## Warm-up and sending rhythm
- Week 1: transactional only.
- First campaign: most engaged opt-in segment, 200-500 mails, watch bounces,
  complaints, opens. Then double volume every few clean sends.
- Never sudden 4,000 blast. Disposable and unverified addresses never mailed
  for promotion.

## What admin shows
- Email tab: Resend status, opt-in count, unverified count, disposable count,
  promotion-eligible count. Opt-in CSV export in Users.
- No bulk-send button in admin by design; campaigns run in Resend Broadcasts
  (or SES later) with its suppression and unsubscribe handling.
