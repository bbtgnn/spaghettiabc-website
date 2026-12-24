# Move spaghettiabc.com to Cloudflare DNS (one-time)

The site needs this for its own domain and for [Cloudflare Email Sending](email-and-turnstile.md). Until then it runs on `workers.dev` and can [send over SMTP](email-and-turnstile.md#smtp-until-the-domain-is-on-cloudflare).

> **Do this at launch, not before.** Register.it says that moving a domain to external DNS [deactivates and deletes](https://www.register.it/assistenza/cambiare-dns/) its services for that domain, including hosting and mailboxes. The current website is hosted there, and Register.it does not say how soon it goes. To move earlier, first get written confirmation that the hosting stays.

Registration stays at Register.it and mail stays on Google. Allow about an hour of work, then usually a few hours of waiting (Cloudflare says up to 24 hours; some resolvers keep the old nameservers longer).

## Before you start

- The new site is ready in [production](new-environment.md), with its content.
- The current website is backed up: files and database. The old Register.it mailbox needs no backup (Flavia, 2026-12-23).

## 1. Copy every record from Register.it

In the control panel, open the domain, then **Dominio & DNS → Configurazione DNS**. Copy both **Modifica zone DNS** and **Gestione avanzata**, which has the TXT records.

This list was made on 2026-12-23 by guessing common names from outside, so it can be **incomplete**; the panel is the authority.

| Name | Type | Value |
|---|---|---|
| `@` | A | `185.2.4.38` (current website) |
| `www` | CNAME | `spaghettiabc.com` |
| `ftp` | CNAME | `spaghettiabc.com` |
| `pop` | CNAME | `mail.register.it` |
| `autoconfig` | CNAME | `tb-it.securemail.pro` |
| `@` | MX | `smtp.google.com`, priority 1 |
| `@` | TXT | `v=spf1 include:spf.webapps.net ~all` |
| `@` | TXT | `google-site-verification=…` |
| `google._domainkey` | TXT | Google DKIM key, long: copy it in full |
| `_dmarc` | TXT | `v=DMARC1; p=none` |

## 2. Add the domain to Cloudflare

Use the spaghettiabc account, the one in [`cloudflare.config.ts`](../../cloudflare.config.ts): a domain in another account cannot be connected to the Workers.

1. **Domains → Onboard a domain**, enter `spaghettiabc.com`, choose the automatic record scan and the Free plan.
2. Compare the result with your copy line by line and add what is missing. The scan can miss records.
3. Set the A and CNAME records to **DNS only**.
4. Note the two nameservers Cloudflare assigns.

**Stop here unless the MX and `google._domainkey` records are present and exact:** Flavia's mail depends on them.

## 3. Compare answers before switching

Run this against a Cloudflare nameserver, then against `ns1.register.it`. The answers must match.

```bash
NS=<cloudflare-nameserver>
dig +short MX spaghettiabc.com @$NS
dig +short TXT spaghettiabc.com @$NS
dig +short TXT google._domainkey.spaghettiabc.com @$NS
dig +short TXT _dmarc.spaghettiabc.com @$NS
dig +short A spaghettiabc.com @$NS
dig +short CNAME www.spaghettiabc.com @$NS
```

## 4. Switch the nameservers

1. Check in Register.it that DNSSEC is off, as it was on 2026-12-23. Switching with it on can take the domain offline.
2. Replace both Register.it nameservers with Cloudflare's two. **Keep the registration there.**
3. Wait for Cloudflare to report the domain as **Active**.

## 5. Check the mail

- A mail sent from outside to `flavia@spaghettiabc.com` arrives, and Flavia can reply.
- If Flavia sends from that address: in Gmail, **Show original** on one of those mails says DKIM: PASS.

If something fails, compare the records with your copy and fix them in Cloudflare. Putting the Register.it nameservers back is the last resort: it takes as long as the switch, and may not bring back deleted hosting.

## 6. Finish

1. Connect the domain to the production Worker right away: the old website can disappear at any time. Add the new hostnames to the Turnstile widget first.
2. Turn on [Cloudflare Email Sending](email-and-turnstile.md#once-for-the-account).
3. Add Google to the SPF record, where it is missing: `v=spf1 include:_spf.google.com include:spf.webapps.net ~all`. Keep one SPF record only.
4. Optional: enable DNSSEC in Cloudflare, then add the DS record at Register.it.

Cloudflare's own guides: [DNS setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/), [DNSSEC](https://developers.cloudflare.com/dns/dnssec/).
