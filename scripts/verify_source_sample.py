#!/usr/bin/env python3
"""Compare the fixed manual-check sample with each individual source page.

This is an automated transcription check. It does not claim to be the
student's required personal verification; human_checked remains false.
"""

from __future__ import annotations

import json
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

from lxml import html


ROOT = Path(__file__).resolve().parents[1]
CHECKLIST = ROOT / "data" / "manual-check-sample.json"
REPORT = ROOT / "data" / "source-verification.json"
USER_AGENT = (
    "Mozilla/5.0 (compatible; TranslationCorpusCoursework/1.0; "
    "source verification; +https://github.com/Yeung-Lok-Chi/Final-Project)"
)


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def fetch_title_pair(url: str) -> tuple[str, str]:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=30) as response:
        document = html.fromstring(response.read().decode("utf-8"))
    labels = document.xpath(
        '//div[contains(concat(" ", normalize-space(@class), " "), " post-meta-title ")]'
    )
    values: dict[str, str] = {}
    for label in labels:
        text = clean(label.text_content())
        if text not in {"Original Title", "香港中文譯名"}:
            continue
        siblings = label.xpath(
            'following-sibling::*[contains(concat(" ", normalize-space(@class), " "), " title ")][1]'
        )
        values[text] = clean(siblings[0].text_content()) if siblings else ""
    if not values:
        raise ValueError("No title fields found")
    return values.get("Original Title", ""), values.get("香港中文譯名", "")


def main() -> None:
    payload = json.loads(CHECKLIST.read_text(encoding="utf-8"))
    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    matches = 0
    mismatches = []
    errors = []
    for index, entry in enumerate(payload["entries"], 1):
        try:
            original, translated = fetch_title_pair(entry["source_url"])
            source_match = (
                original == entry["source_text"]
                and translated == entry["target_text"]
            )
            entry["source_page_original_title"] = original
            entry["source_page_target_title"] = translated
            entry["source_match"] = source_match
            entry["source_page_checked_at"] = checked_at
            if source_match:
                matches += 1
            else:
                mismatches.append(
                    {
                        "id": entry["id"],
                        "expected": [entry["source_text"], entry["target_text"]],
                        "page": [original, translated],
                        "source_url": entry["source_url"],
                    }
                )
        except Exception as error:  # noqa: BLE001 - record every page failure
            entry["source_match"] = False
            entry["source_check_error"] = str(error)
            errors.append(
                {"id": entry["id"], "source_url": entry["source_url"], "error": str(error)}
            )
        print(f"{index:02d}/50 {entry['id']} {'MATCH' if entry.get('source_match') else 'FAIL'}")
        time.sleep(0.25)

    CHECKLIST.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    report = {
        "checked_at": checked_at,
        "check_type": "automated source-page transcription check",
        "sample_seed": payload["random_seed"],
        "sample_size": len(payload["entries"]),
        "exact_matches": matches,
        "mismatches": mismatches,
        "page_errors": errors,
        "human_checked": False,
        "completion_note": (
            "These checks verify transcription only. The course brief requires "
            "the student to personally verify at least 50 entries and then set "
            "human_checked to true."
        ),
    }
    REPORT.write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
