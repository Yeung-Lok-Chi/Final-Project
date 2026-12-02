#!/usr/bin/env python3
"""Collect and sample the 2026 Play It Again title index.

The source exposes 20 catalogue records per paginated page. This script keeps
only short title pairs, records the complete valid candidate count, and uses a
fixed seed to draw the project sample without manual selection.
"""

from __future__ import annotations

import json
import random
import re
import time
import urllib.request
from urllib.error import HTTPError
from datetime import date
from pathlib import Path
from urllib.parse import urljoin

from lxml import html


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "films.json"
MANIFEST = ROOT / "data" / "sampling-manifest.json"

BASE = "https://playitagain.info"
YEAR = "2026"
SEED = 20261203
SAMPLE_SIZE = 500
USER_AGENT = (
    "Mozilla/5.0 (compatible; TranslationCorpusCoursework/1.0; "
    "research sampling; +https://github.com/Yeung-Lok-Chi/Final-Project)"
)


def fetch(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read().decode("utf-8")


def clean_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def strip_variant(value: str) -> tuple[str, str]:
    """Separate a trailing release/platform note from the analysable title."""
    core = clean_text(value)
    notes: list[str] = []
    while match := re.match(r"^(.*\S)\s+([\(（][^()（）]+[\)）])$", core):
        core = clean_text(match.group(1))
        notes.insert(0, clean_text(match.group(2)))
    return core, " ".join(notes)


def catalogue_records() -> tuple[list[dict], int]:
    records: list[dict] = []
    page = 1
    pages_fetched = 0
    while True:
        suffix = "" if page == 1 else f"page/{page}/"
        url = f"{BASE}/site/movies/{YEAR}/{suffix}"
        try:
            document = html.fromstring(fetch(url))
        except HTTPError as error:
            if error.code == 404:
                break
            raise
        links = document.xpath('//*[@id="category-list"]//a[@href]')
        if not links:
            break
        pages_fetched += 1
        for link in links:
            spans = [
                clean_text(x.text_content())
                for x in link.xpath('.//*[contains(concat(" ", normalize-space(@class), " "), " entry-list ")]//span')
            ]
            if len(spans) < 2:
                continue
            original, translated = spans[0], spans[1]
            core_target, variant = strip_variant(translated)
            records.append(
                {
                    "source_text": original,
                    "target_text": translated,
                    "source": (
                        f"{urljoin(BASE, link.get('href'))} "
                        f"(Play It Again 2026 catalogue index; retrieved {date.today().isoformat()})"
                    ),
                    "source_url": urljoin(BASE, link.get("href")),
                    "index_url": url,
                    "year": YEAR,
                    "core_target": core_target,
                    "variant_label": variant,
                    "unit": "film title",
                }
            )
        page += 1
        time.sleep(0.25)
    return records, pages_fetched


def valid_record(record: dict) -> bool:
    source = record["source_text"]
    target = record["target_text"]
    is_placeholder = "沒有中文譯名" in target
    return bool(
        source
        and target
        and source.casefold() != target.casefold()
        and not is_placeholder
    )


def main() -> None:
    retrieved = date.today().isoformat()
    records, pages_fetched = catalogue_records()

    unique: list[dict] = []
    seen: set[tuple[str, str, str]] = set()
    duplicate_count = 0
    invalid_count = 0
    for record in records:
        if not valid_record(record):
            invalid_count += 1
            continue
        key = (
            record["source_text"].casefold(),
            record["target_text"].casefold(),
            record["source_url"],
        )
        if key in seen:
            duplicate_count += 1
            continue
        seen.add(key)
        unique.append(record)

    if len(unique) < SAMPLE_SIZE:
        raise RuntimeError(f"Only {len(unique)} valid records; need {SAMPLE_SIZE}")

    rng = random.Random(SEED)
    sampled = rng.sample(unique, SAMPLE_SIZE)
    sampled.sort(key=lambda item: (item["source_text"].casefold(), item["source_url"]))

    for number, record in enumerate(sampled, 1):
        record["id"] = f"pia26-{number:03d}"
        first_variant = record["target_text"].split(" / ", 1)[0]
        record["analysis_target"] = strip_variant(first_variant)[0]
        record["category"] = ""
        record["human_checked"] = False
        record["notes"] = ""

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(sampled, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    manifest = {
        "source": "Play It Again 香港外語電影資料庫",
        "sample_population": f"Play It Again Hong Kong release-year category {YEAR}",
        "population_url": f"{BASE}/site/movies/{YEAR}/",
        "retrieved": retrieved,
        "pages_fetched": pages_fetched,
        "catalogue_rows_read": len(records),
        "invalid_rows_removed": invalid_count,
        "duplicate_rows_removed": duplicate_count,
        "valid_candidates": len(unique),
        "sampling_method": "simple random sample without replacement",
        "random_seed": SEED,
        "requested_sample_size": SAMPLE_SIZE,
        "sample_size": len(sampled),
        "not_selected": len(unique) - len(sampled),
        "sort_after_sampling": "English source title, then source URL",
        "filters": [
            "English source title is non-empty",
            "Hong Kong Chinese title is non-empty",
            "English and Chinese titles are not identical",
            "entries explicitly marked [沒有中文譯名] are excluded",
            "duplicate source-title, target-title, URL triples removed",
        ],
        "collection_note": (
            "Only short title pairs and source links are retained. No poster "
            "images or long prose from the source catalogue are copied."
        ),
    }
    MANIFEST.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
