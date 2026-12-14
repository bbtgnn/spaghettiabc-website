# 2026-12-14 — Env e schedule

Miglioramenti ambiente emersi dalla scan CoS datata **2026-12-14** (goal `tour-media-pt`).

## Miglioramenti ambiente (scan 2026-12-14)

| Priorità | Voce | Nota |
|----------|------|------|
| Alta | **Fixture seed** | Almeno un tour (es. Polignano) con ≥2 immagini in `gallery` e ≥1 immagine inline PT in EN e IT, per prove manuali e regressioni visive. |
| Alta | **Ubicazione wiki** | Confermata `docs/wiki/tour-media-pt/` su branch `feat/tour-media-pt`. |
| Media | **Igiene rebase frameless** | Prima di mergiare chrome sovrapposto, allineare/rebasare con `feat/frameless-images` (stessi file hero + editorial + seed). Vedi [Wiki — frameless images](../frameless-images/index.md) (cartella presente solo sul branch gemello fino al merge). |
| Media | **Seam documentato** | Hook in `docs/site-structure.md` + skill `building-emdash-site` per il modulo condiviso immagini PT (pianificato; non ancora in codice @ `670a488`). |
| Bassa | **Test superficie** | Rendere più scopribili i test (o smoke) per Scheda / editorial media nel repo. |

## Calendario ricorrente (CoS)

| Momento | Azione |
|---------|--------|
| Apertura sessione | Leggere `index.md` e l’ultima pagina datata; annotare commit di riferimento per i puntatori codice. |
| Prima di uno slice | Aggiornare decisioni se il grill cambia scope; verificare overlap con branch gemelli. |
| Dopo uno slice | Nuova pagina datata o sezione «Follow-up» con commit; aggiornare puntatori se i file mossi. |
| Pre-PR | Lint wiki (link relativi, voci «Rifiutato», niente affermazioni sul codice senza data/commit); ok Chiara su commit/merge. |
| Settimanale | Passata sulle pagine wiki: date coerenti, link rotti, allineamento glossario/ADR pianificati. |

## Processo (richiamo)

Niente commit né merge senza ok esplicito di Chiara (allineato a [decisioni grill](./2026-12-14-decisioni-grill.md)).