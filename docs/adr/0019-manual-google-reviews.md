# Recensioni Google are entered by hand

Syncing reviews ([ADR-0008](0008-google-reviews-plugin.md)) needed Google's approval for the Business Profile API plus an OAuth refresh token, which proved too hard to obtain and maintain for a handful of quotes. The API policy also allows storing reviews for 30 days at most, and unmodified.

**Decision:** Recensioni Google are entries in the `reviews` collection. Flavia copies them from Google, each with a link to the original. Publishing an entry puts it in the rail of Sezione Tour; unpublishing removes it. No reviewer photos.

Punteggio Google (average and number of reviews) is computed from the published entries, never typed. Its link to the profile is `reviews_profile_url` on Impostazioni sito; while that is empty the score shows without a link. It matches Google only while every review on the profile is entered and published, low ratings included: leaving one out makes the score misleading.

The reviews that existed at the switch are in `seed/content/entries/reviews.json`, copied once from the public profile. `content:push` publishes them top to bottom, so the file runs oldest to newest and the rail shows the newest first.

**Rejected:**

- Places API: five reviews at most, and Google does not allow storing them.
- Importing a Google Takeout export: more to build than the number of quotes justifies.
- Scraping Google Maps: against Google's terms, and it breaks without warning.
- Third-party review services: another processor and a subscription for the same few quotes.

**Status:** accepted. Supersedes [ADR-0008](0008-google-reviews-plugin.md).
