# 📬 DMARC Reporting Setup (10 min)

You already have DMARC set up (`v=DMARC1; p=none`). What's missing is the
`rua=` tag — without it you get zero visibility into who's spoofing your domain.

---

## What DMARC does

DMARC tells receiving mail servers what to do with email that claims to be from
`laviestellaire.com` but doesn't pass SPF/DKIM:
- `p=none` — report only (your current setting — safe start)
- `p=quarantine` — send to spam
- `p=reject` — block entirely

You should eventually move to `p=reject` once you've confirmed your Resend
emails are passing (they should be if Resend guided you through DNS setup).

---

## Step 1 — Check your current DNS record

Go to your DNS provider (Cloudflare, Namecheap, etc.) and find the TXT record:
```
_dmarc.laviestellaire.com
```

It should currently look like:
```
v=DMARC1; p=none;
```

---

## Step 2 — Add a reporting email

Update the record to:
```
v=DMARC1; p=none; rua=mailto:dmarc@laviestellaire.com;
```

**What `rua=` does:** Receiving mail servers send you aggregate reports (XML
files) showing: how many emails claimed to be from your domain, which ones
passed SPF/DKIM, and which ones failed (potential spoofing).

You'll get a weekly digest from big ISPs (Gmail, Yahoo, Outlook) showing if
anyone is spoofing your domain.

---

## Step 3 — Create the dmarc@ mailbox OR use a free parser

You don't need to actually read the raw XML. Use a free parser:

**Option A: Postmark's free DMARC tool**
1. Go to [dmarc.postmarkapp.com](https://dmarc.postmarkapp.com)
2. Enter your email to get a monitoring address
3. Use their address in `rua=` instead of your own inbox

**Option B: Google Postmaster Tools** (if you use Gmail)
- Free, shows your domain's reputation with Gmail

---

## Step 4 — (Future) Tighten to p=reject

Once you've received 2-3 weeks of reports and confirmed Resend's emails pass:

```
v=DMARC1; p=reject; rua=mailto:dmarc@laviestellaire.com;
```

`p=reject` means spoofed emails from your domain get dropped entirely —
protecting your users from phishing.

---

## Step 5 — Verify SPF and DKIM for Resend

Check that Resend's DNS records are in place:
```bash
dig TXT laviestellaire.com | grep spf
dig TXT resend._domainkey.laviestellaire.com
```

Both should return records. If not, go to Resend dashboard → Domains →
laviestellaire.com and follow the setup wizard.

