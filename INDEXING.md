# Indexing — doivoai.com

Done in repo: canonical URLs, sitemap.xml, robots.txt, llms.txt, JSON-LD
(SoftwareApplication + FAQPage + Organization), OG/Twitter cards,
IndexNow key file `a17f3c94b2e84d6f9c1b5e2073a4d8f6.txt` at site root.

## After doivoai.com serves this repo (owner steps, ~10 min)
1. Google Search Console: add Domain property `doivoai.com`, verify via DNS TXT
   (at HostEver DNS or wherever nameservers point), submit
   `https://doivoai.com/sitemap.xml`.
2. Bing Webmaster Tools: import from Search Console (one click) or verify +
   submit the same sitemap.
3. IndexNow ping (no account needed), once key file is live:
   `https://api.indexnow.org/indexnow?url=https://doivoai.com/&key=a17f3c94b2e84d6f9c1b5e2073a4d8f6`
   Repeat for /advertise.html. (Bing/Yandex/Naver pick this up.)
4. Check canonical host: www → apex redirect, HTTPS forced.
5. Re-check in 3–7 days: Search Console coverage + "site:doivoai.com".
