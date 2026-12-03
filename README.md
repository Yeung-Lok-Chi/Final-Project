# The Title Comes First: A Corpus of Hong Kong Foreign Film Title Translation

An interactive, bilingual corpus of 500 Hong Kong Chinese film-title translations
sampled from the Play It Again 2026 release-year catalogue.

Live site: <https://yeung-lok-chi.github.io/Final-Project/>

## Included

- A reproducible sample of 500 title pairs from 728 eligible 2026 catalogue rows
- Four coded strategies with a bilingual codebook, reasons, confidence, and source links
- Search, strategy and human-check filters, URL-shareable view state
- Five linked interaction surfaces: donut chart, treemap, co-occurrence network,
  bilingual KWIC viewer, and sortable/exportable data grid
- A bilingual learning report, AI-use declaration, and 50-title verification worksheet

## Run locally

The explorer loads JSON with `fetch`, so use a local HTTP server rather than opening
`index.html` directly:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Reproduce the corpus

```sh
/Users/royyeung/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/collect_data.py
/Users/royyeung/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/classify_data.py
/Users/royyeung/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/verify_source_sample.py
/Users/royyeung/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/validate_data.py
```

Collection uses retrieval date 2026-12-03 and random seed `20261203`. The site can
change if the source catalogue changes later.

## Submission status

The corpus, site, report, codebook, and AI declaration are prepared. The student
personally verified the fixed 50-title sample with no reported title or category
corrections. The updated `data/films.json` records those 50 entries as human checked.

Before the presentation, review the remaining AI-assisted classifications and inspect
the live GitHub Pages rendering.
