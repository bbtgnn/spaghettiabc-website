# Compliance

Privacy, cookie and consumer-law work for launch. **Not legal advice.**

| File | What it is for |
|---|---|
| [`go-live-checklist.md`](go-live-checklist.md) | The status of every launch item, by owner. Update it in the change that ships the item |
| [`flavia-checklist.md`](flavia-checklist.md) | Questions, answers and account checks for Flavia, in Italian |
| [`website-backlog.md`](website-backlog.md) | Engineering detail behind the checklist |
| [`drafts/`](drafts/) | Provisional texts for the legal pages, and [short texts](drafts/site-copy.md) for the site and Calendly |

Sources and legal reasoning: [`../research/gdpr-privacy-cookie-compliance.md`](../research/gdpr-privacy-cookie-compliance.md).

**Not in this repo, which is public:** the questions for the lawyer, more checks to finish before launch, and the internal privacy documents. They live in the shared drive.

## Drafts

Written for [#82](https://github.com/spaghettiabc/website/issues/82) from Flavia's answers, the live staging content and the code. **No lawyer has reviewed them.** They bind Flavia as soon as they are published, so the pages carry a date and no "draft" label.

- **They describe the site as it should be at launch.** If a "before launch" item in the checklist is not done, change the text.
- **They are the source until publication.** After that the `pages` entries in the admin are ([ADR 0012](../adr/0012-legal-pages.md)): delete the three page drafts then, so they cannot drift.
- **English and Italian share one page** while the site is English-only ([ADR 0016](../adr/0016-temporary-en-only-site.md)): Italian law wants consumer information available at least in Italian (Codice del consumo, art. 9).
- **Headings, paragraphs, lists, bold and links only:** the texts have to fit an `editorial_prose` block, which has no tables.
- **Unknown facts** are marked `[TO CONFIRM: …]` / `[DA CONFERMARE: …]`. None may remain at publication: `grep -rnE "TO CONFIRM:|DA CONFERMARE:" docs/compliance/drafts`.
