# Email and Turnstile

The Worker sends the contact form's enquiries and EmDash's own mail (magic links, invites) through Cloudflare Email Sending. Why: [ADR 0013](../adr/0013-contact-form-email.md).

## Once for the account

1. Onboard the sending domain in Cloudflare Email Service (SPF/DKIM).
2. Set the verified sending address as the `CONTACT_SENDING_IDENTITY` repository variable on GitHub. It is read at **build time**: without it the build has no email provider and every enquiry fails.
3. Create a Turnstile widget (Managed) in the Cloudflare dashboard, listing every hostname the site is served on (submissions from any other are refused).

## On each environment

After the [admin setup](new-environment.md#4-finish-the-emdash-setup-you-first):

1. **Plugins → contact-form → Settings:** enter Flavia’s enquiry inbox, the Turnstile secret key, and the site key. Without the inbox every enquiry fails. The site key switches Turnstile on: until it is set the form works without it, and with it but no secret every submission fails on purpose.
2. **Settings → Cache → Refresh all pages**, now and after every change to these settings: saving plugin settings does not purge cached pages, which stay fresh for 5 minutes and are then served stale while revalidating for up to a day.
3. Check **Impostazioni sito → Email / PEC** (`legal_email`), the public address in the footer.
4. **Settings → Email** should show Cloudflare Email Sending; use **Send test email**.

After choosing another provider in **Settings → Email**, SMTP included, re-run the **Deploy** workflow. EmDash switches only the Worker instance that saved it, so the others keep the old choice (or `no email provider`) until they restart, even when the test email arrives.

## Enquiry not delivered?

Past log lines are not kept: open the Worker → **Logs** → **Live**, submit again, and look for `[plugin:contact-form] enquiry not delivered: <cause>`.

| Cause | Meaning |
|-------|---------|
| `inbox missing` | No enquiry inbox in the plugin settings |
| `no email provider` | Built without `CONTACT_SENDING_IDENTITY`, or the provider was just changed: re-run Deploy |
| `send failed <code>` | The provider refused it; EmDash's `[email:deliver]` line has the full error |
| `provider timeout, delivery unconfirmed` | The mail may still have arrived |
| `turnstile hostname-mismatch` | Add the hostname to the Turnstile widget |

Rate-limited, invalid, and ordinary refused-token submissions are not logged. Never log enquiry contents: they are personal data.

## Local dev

`npm run dev` prints mail to the console, and stores a test inbox and Cloudflare's always-pass [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/). The keys need `EMDASH_ENCRYPTION_KEY` in `.env`, and submitting needs internet access.
