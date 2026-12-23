# spaghettiabc.com: email for the site, and moving DNS to Cloudflare

How to send Modulo contatti enquiries and EmDash system mail, and how to move the domain's DNS from Register.it. App-side settings are in [`DEPLOY.md`](../../DEPLOY.md#contact-form--emdash-system-email--turnstile-adr-0013); why it is built this way is in [ADR 0013](../adr/0013-contact-form-email.md).

## Where things are (public DNS, 2026-12-23)

- **Registration and DNS:** Register.it (`ns1.register.it`, `ns2.register.it`). DNSSEC is off. Registration expires 2027-03-09.
- **Mail:** new mail goes to Google (`smtp.google.com`), with DKIM published. `flavia@` forwards to Flavia's Gmail account. Register.it still has an old `flavia@` mailbox; Flavia confirmed on 2026-12-23 that nothing in it is needed.
- **Current website:** `185.2.4.38`, hosted at Register.it.
- **New site:** the staging Worker on `workers.dev`.

An enquiry is an email the site sends to an inbox, so two addresses are needed:

- **Inbox:** any address works, including Flavia's `@spaghettiabc.com` one. Set it in Plugins → contact-form → Settings. Replies go to the visitor, whose address is the reply-to.
- **Sender:** must be an address the sending service accepts. `workers.dev` cannot be used.

## Choose how the site sends

| | A. Google over SMTP | B. Cloudflare Email Sending |
|---|---|---|
| Needs a DNS move | No | Yes, the sending domain must use Cloudflare DNS |
| Works on `workers.dev` | Yes | Yes, once a domain is onboarded |
| Credential | Google app password, stored encrypted by EmDash | None |
| Recipients | Anyone, within Google's sending limits | Workers Free: only addresses verified in Cloudflare. Workers Paid: anyone, 3,000 a month included |

A is the quick way to receive real enquiries now. B is the setup the code is built for, and fits once the DNS has moved, which should wait for launch (see the warning in B). Any other domain already on Cloudflare also works as the sender for B, because it does not have to match the site's address.

## A. Send through Google (no DNS change)

1. In the Google account that will send, turn on 2-Step Verification and create an **app password**. The Workspace admin may have to allow it. An app password can also open that mailbox, so prefer a separate account to Flavia's own, and revoke the password when it is no longer used.
2. On the site: **Settings → Email → SMTP**. Host `smtp.gmail.com`, port `465`, user: the full address, password: the app password. This needs `EMDASH_ENCRYPTION_KEY` on the Worker.
3. **Send test email**, then re-run the **Deploy** workflow. Until then, other Worker instances keep the old provider and enquiries can still fail even though the test arrived.
4. Set the inbox in the contact-form plugin settings, run **Settings → Cache → Refresh all pages**, and submit the form once.

SMTP sending gives up after 25 seconds (EmDash 1.8.0), and the visitor then sees a failed send. If the server had already accepted the mail, it can still arrive. The 5-second limit and the "could not confirm" message in [ADR 0013](../adr/0013-contact-form-email.md) apply to route B.

## B. Move the DNS to Cloudflare, then send from there

> **Do not switch nameservers while the current website is still needed.** Register.it says that moving a domain to external DNS [deactivates and deletes](https://www.register.it/assistenza/cambiare-dns/) its services for that domain, including hosting and mailboxes. It does not say how soon. Do this at launch, when the new site replaces the old one, or get written confirmation from Register.it that the hosting stays.
>
> First back up the website (files and database). The old mailbox needs no backup.

Registration stays at Register.it and mail stays on Google. Allow about an hour of work, then usually a few hours of waiting (Cloudflare says up to 24 hours for activation; some resolvers keep the old nameservers longer).

### 1. Copy every record from Register.it

In the control panel, open the domain, then **Dominio & DNS → Configurazione DNS**. Copy both **Modifica zone DNS** and **Gestione avanzata**, which has the TXT records. This list came from guessing common names from outside, so it can be **incomplete**; the panel is the authority.

| Name | Type | Value |
|---|---|---|
| `@` | A | `185.2.4.38` |
| `www` | CNAME | `spaghettiabc.com` |
| `ftp` | CNAME | `spaghettiabc.com` |
| `pop` | CNAME | `mail.register.it` |
| `autoconfig` | CNAME | `tb-it.securemail.pro` |
| `@` | MX | `smtp.google.com`, priority 1 |
| `@` | TXT | `v=spf1 include:spf.webapps.net ~all` |
| `@` | TXT | `google-site-verification=…` |
| `google._domainkey` | TXT | Google DKIM key, long: copy it in full |
| `_dmarc` | TXT | `v=DMARC1; p=none` |

### 2. Add the domain to Cloudflare

Use the **account that runs the Worker**.

1. **Domains → Onboard a domain**, enter `spaghettiabc.com`, choose the automatic record scan and the Free plan.
2. Compare the result with your copy line by line and add what is missing. The scan can miss records.
3. Set the A and CNAME records to **DNS only**.
4. Note the two nameservers Cloudflare assigns.

**Stop here unless the MX and `google._domainkey` records are present and exact:** Flavia's mail depends on them.

### 3. Compare answers before switching

Run each line against a Cloudflare nameserver, then against `ns1.register.it`. The answers must match.

```bash
NS=<cloudflare-nameserver>
dig +short MX spaghettiabc.com @$NS
dig +short TXT spaghettiabc.com @$NS
dig +short TXT google._domainkey.spaghettiabc.com @$NS
dig +short TXT _dmarc.spaghettiabc.com @$NS
dig +short A spaghettiabc.com @$NS
dig +short CNAME www.spaghettiabc.com @$NS
```

### 4. Switch the nameservers

1. Check in Register.it that DNSSEC is still off. Switching with it on can take the domain offline.
2. Replace both Register.it nameservers with Cloudflare's two.
3. Wait for Cloudflare to report the domain as **Active**.

**Keep the registration at Register.it.**

### 5. Check

- The current website opens with and without `www`.
- A mail sent from outside to `flavia@` reaches Flavia's Gmail, and Flavia can reply.
- If Flavia sends as `flavia@`: in Gmail, **Show original** on one of those mails says DKIM: PASS.

If something fails, compare the records with your copy first and fix them in Cloudflare. Putting the Register.it nameservers back is the last resort: it takes as long as the switch, and may not bring back deleted hosting.

### 6. Turn on Cloudflare Email Sending

1. **Compute → Email Service → Email Sending → Onboard Domain**. It adds records under `cf-bounce` and leaves the Google MX and the existing DMARC record alone.
2. **Do not enable Email Routing.** It is a separate feature and conflicts with Google's MX.
3. On Workers Free, verify the enquiry inbox as a destination address. System mail to anyone else needs Workers Paid.
4. Set the GitHub Actions variable `CONTACT_SENDING_IDENTITY` to `noreply@spaghettiabc.com`. No mailbox is needed.
5. Run **Deploy**. If SMTP was in use, select Cloudflare in **Settings → Email** and run **Deploy** again, then revoke the Google app password.
6. **Send test email**, submit the form once, and check spam.

## Afterwards

- **SPF:** Google is missing from the record. Change it to `v=spf1 include:_spf.google.com include:spf.webapps.net ~all`. Keep one SPF record only. This can be done at Register.it today.
- **DNSSEC (optional):** enable it in Cloudflare, then add the DS record at Register.it.
- **Launch is a separate step:** visitors see the new site only once the domain is connected to the Worker. Add the new hostnames to the Turnstile widget first.

## Sources

Cloudflare: [DNS setup](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/), [DNSSEC](https://developers.cloudflare.com/dns/dnssec/), [sending domains](https://developers.cloudflare.com/email-service/configuration/domains/), [limits](https://developers.cloudflare.com/email-service/platform/limits/), [pricing](https://developers.cloudflare.com/email-service/platform/pricing/). EmDash: [email](https://docs.emdashcms.com/guides/email/), [change domain](https://docs.emdashcms.com/guides/change-domain/).
