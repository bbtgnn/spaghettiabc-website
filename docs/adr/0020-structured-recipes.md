# A Ricetta is structured fields, one dish per entry

The recipes came from WordPress as two blobs: a text with servings, ingredients, tools and times, and a body with the story, a "Let's cook!" line and the steps. Two posts held three recipes each. The site used to parse all this on every page view, so an editor had to know which wording the parser expected, and inline editing could overwrite a value with its label.

**Decision:** each part has its own field, and the page shows what is stored. Ingredients are groups with an optional heading and one item per line. "Let's cook!" belongs to the template. One entry is one dish: the two posts became six Ricette, linked to each other in the text of their Curiosità, and each old URL redirects to the first of its three. The WordPress text was converted once, before any site had it, and the parser is gone.

**Rejected:**

- Keeping the parser and letting filled fields win: two sources for one fact, and new recipes would still need the old wording.
- One repeater row per ingredient, with quantity and unit: more clicks for Flavia, and nothing on the site scales or sums quantities.
- Several recipes on one page: they could not have their own photo, times, categories or place in the catalog.
- A field or taxonomy for a series of recipes: a link in the text does the job for two series.

**Consequences:** ingredients are not in EmDash's search index. It indexes a repeater as raw JSON, where line breaks stick to the next word, so matches would be unreliable.
