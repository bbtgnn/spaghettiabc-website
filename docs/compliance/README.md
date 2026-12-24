# Compliance

Privacy, cookie and consumer-law work for launch. **Not legal advice.**

[`seed/content/pages/`](../../seed/content/pages/) holds the provisional texts for the legal pages; [`drafts/`](drafts/site-copy.md) has short texts for the site and Calendly. Sources and legal reasoning: [`../research/gdpr-privacy-cookie-compliance.md`](../research/gdpr-privacy-cookie-compliance.md).

**Not in this repo, which is public:** the launch checklist, the questions for the lawyer, and the internal privacy documents. They live in the shared drive; ask Giovanni for access.

## Rules for code

- **Every third-party embed goes behind the Consent Gate** ([ADR 0011](../adr/0011-consent-gate.md)), including any future video, map, iframe or HTML block Flavia can add. A new provider also goes into the privacy and cookie policies.
- **No personal data in Worker logs:** log IDs, never names or emails. Log entries cannot be deleted for one person.
- **Production D1 and R2 need the `eu` jurisdiction.** Cloudflare only lets you set it at creation.

## Drafts

Written for [#82](https://github.com/spaghettiabc/website/issues/82) from Flavia's answers, the live staging content and the code. **No lawyer has reviewed them.** They bind Flavia as soon as they are published, so the pages carry a date and no "draft" label.

- **They describe the site as it should be at launch.** If something they describe is not done by then, change the text.
- **They are the source until they are pushed to staging** ([`content:push`](../deploy/content-and-backups.md#push-content-from-the-repo)). After that the `pages` entries in the staging admin are ([ADR 0012](../adr/0012-legal-pages.md)): edit them there, not here.
- **English and Italian share one page** while the site is English-only ([ADR 0016](../adr/0016-temporary-en-only-site.md)): Italian law wants consumer information available at least in Italian (Codice del consumo, art. 9).
- **Headings, paragraphs, lists, bold and links only:** the texts have to fit an `editorial_prose` block, which has no tables.
- **Unknown facts** are marked `[TO CONFIRM: …]` / `[DA CONFERMARE: …]`. The push publishes them as they are, so fill them in on staging. None may remain when production goes live: check the three pages before exporting staging.
