#!/usr/bin/env python3
"""Validate corpus shape, counts, provenance fields, and review status."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
VALID_CATEGORIES = {"literal", "formula", "intertextual", "wordplay"}


def read(name: str) -> dict:
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def main() -> None:
    films = read("films.json")
    manifest = read("sampling-manifest.json")
    audit = read("category-audit.json")
    checklist = read("manual-check-sample.json")
    verification = read("source-verification.json")

    assert len(films) == 500, len(films)
    assert len({record["id"] for record in films}) == 500
    assert len({record["source_url"] for record in films}) == 500
    required = {
        "id",
        "source_text",
        "target_text",
        "source",
        "source_url",
        "year",
        "unit",
        "category",
        "human_checked",
        "category_reason",
        "subcategory",
        "coding_confidence",
    }
    for record in films:
        assert required <= record.keys(), record["id"]
        assert record["category"] in VALID_CATEGORIES, record["id"]
        assert record["source_url"].startswith("https://playitagain.info/site/")
        assert "retrieved 2026-12-03" in record["source"]
        assert record["source_text"] and record["target_text"]

    counts = Counter(record["category"] for record in films)
    checked_count = sum(record["human_checked"] is True for record in films)
    assert sum(counts.values()) == 500
    for category, value in counts.items():
        assert value == audit["counts"][category]["count"]
    assert manifest["catalogue_rows_read"] == 739
    assert manifest["invalid_rows_removed"] == 11
    assert manifest["valid_candidates"] == 728
    assert manifest["sample_size"] == 500
    assert manifest["random_seed"] == 20261203

    assert checklist["sample_size"] == 50
    assert len(checklist["entries"]) == 50
    assert len({entry["id"] for entry in checklist["entries"]}) == 50
    assert verification["exact_matches"] == 50
    assert verification["mismatches"] == []
    assert verification["page_errors"] == []
    assert verification["human_checked"] is False
    assert checked_count == 50

    print(
        json.dumps(
            {
                "status": "valid",
                "records": len(films),
                "category_counts": counts,
                "source_transcription_checks": f"{verification['exact_matches']}/50",
                "human_checked": checked_count,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
