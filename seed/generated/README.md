# Generated seed fragments (issue #16)

## `recipes-from-wxr.json`

Produced by `node scripts/wxr-to-recipes-seed.mjs`.

```json
{
  "taxonomyTerms": [
    { "slug": "pasta", "label": "Pasta" }
  ],
  "entries": [
    {
      "id": "…",
      "slug": "…",
      "status": "published",
      "data": {
        "title": "…",
        "featured_image": { "$media": { "url": "…", "alt": "…", "filename": "…" } },
        "ingredients": "…\n…",
        "method": [/* Portable Text */]
      },
      "taxonomies": { "recipe_category": ["pasta"] }
    }
  ],
  "meta": { "recipeCount": 79, "taxonomyTermCount": 19 }
}
```

### Body split

After HTML→Portable Text, blocks are split heuristically:

- **ingredients** (plain multiline): from the first `Ingredients…` / `Serves …` line through the block before `Let's cook!` (or the next Ingredients section). `Time…` lines stay here.
- **method** (Portable Text): intro blocks before that ingredients run, plus everything from `Let's cook!` onward.
- No Ingredients/Serves marker → entire body → `method`; `ingredients` empty.

### Merge steps (when wiring into `seed/seed.json`)

1. Replace `taxonomies[]` entry `name: "recipe_category"` → `terms` with `taxonomyTerms` (or union by slug).
2. Replace `content.recipes` with `entries` from this file (add `locale: "en"` if missing).
3. Keep collection schema + menu item in `seed.json` as-is. Do not commit `meta` into the seed.
