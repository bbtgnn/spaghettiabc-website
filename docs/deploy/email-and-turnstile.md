# Email and Turnstile

The Worker sends the contact form's enquiries and EmDash's own mail (magic links, invites) through Cloudflare Email Sending. Why: [ADR 0013](../adr/0013-contact-form-email.md). That needs a domain on Cloudflare DNS; until there is one, [use SMTP](#smtp-until-the-domain-is-on-cloudflare).

## Once for the account

1. Onboard the sending domain: **Compute → Email Service → Email Sending → Onboard Domain**. It must already [use Cloudflare DNS](domain-dns.md). **Do not enable Email Routing:** it is a separate feature and conflicts with the domain's Google MX.
2. On Workers Free, also verify the enquiry inbox as a destination address: mail to unverified addresses, such as invites, needs Workers Paid ([limits](https://developers.cloudflare.com/email-service/platform/limits/)).
3. Set an address on that domain, such as `noreply@spaghettiabc.com`, as the `CONTACT_SENDING_IDENTITY` repository variable on GitHub. No mailbox is needed. It is read at **build time**: without it the build leaves out the Cloudflare provider, and every enquiry fails unless SMTP is set up.
4. Create a Turnstile widget (Managed) in the Cloudflare dashboard, listing every hostname the site is served on (submissions from any other are refused).

## On each environment

After the [admin setup](new-environment.md#4-finish-the-emdash-setup-you-first):

1. **Plugins → contact-form → Settings:** enter Flavia’s enquiry inbox, the Turnstile secret key, and the site key. Without the inbox every enquiry fails. The site key switches Turnstile on: until it is set the form works without it, and with it but no secret every submission fails on purpose.
2. **Settings → Cache → Refresh all pages**, now and after every change to these settings: saving plugin settings does not purge cached pages, which stay fresh for 5 minutes and are then served stale while revalidating for up to a day.
3. Check **Impostazioni sito → Email / PEC** (`legal_email`), the public address in the footer.
4. **Settings → Email** should show Cloudflare Email Sending, or your SMTP service; use **Send test email**, then submit the form once.

After choosing another provider in **Settings → Email**, SMTP included, re-run the **Deploy** workflow. EmDash switches only the Worker instance that saved it, so the others keep the old choice (or `no email provider`) until they restart, even when the test email arrives.

## SMTP, until the domain is on Cloudflare

Set it in **Settings → Email → SMTP**, on each environment: it is stored in that site's database, so it does not follow a content copy. Then re-run **Deploy**, as above.

- The sender must be an address the service has verified; `workers.dev` cannot be one. A service's shared test address may deliver only to the account owner, as [Resend's does](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).
- With Google (`smtp.gmail.com`, port 465) the password is an app password, which also opens that mailbox: do not use Flavia's account.
- EmDash gives up after 25 seconds and the visitor sees a failed send, though the mail may still arrive. The 5-second limit and the "unconfirmed" outcome in ADR 0013 are for Cloudflare.

To switch to Cloudflare: do [Once for the account](#once-for-the-account), run **Deploy**, select Cloudflare in **Settings → Email**, run **Deploy** again, send a test, then revoke the SMTP credential.

## Enquiry not delivered?

Past log lines are not kept: open the Worker → **Logs** → **Live**, submit again, and look for `[plugin:contact-form] enquiry not delivered: <cause>`.

| Cause | Meaning |
|-------|---------|
| `inbox missing` | No enquiry inbox in the plugin settings |
| `no email provider` | Built without `CONTACT_SENDING_IDENTITY` and no SMTP set up, or the provider was just changed: re-run Deploy |
| `send failed <code>` | The provider refused it; EmDash's `[email:deliver]` line has the full error |
| `provider timeout, delivery unconfirmed` | The mail may still have arrived |
| `turnstile hostname-mismatch` | Add the hostname to the Turnstile widget |

Rate-limited, invalid, and ordinary refused-token submissions are not logged. Never log enquiry contents: they are personal data.

## Local dev

`npm run dev` prints mail to the console, and stores a test inbox and Cloudflare's always-pass [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/). The keys need `EMDASH_ENCRYPTION_KEY` in `.env` when the database is created: if you add it later, run `npm run dev:seed`. Submitting needs internet access.
