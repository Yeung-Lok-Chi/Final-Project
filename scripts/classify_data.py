#!/usr/bin/env python3
"""Apply the project codebook to the fixed sample.

The high-specificity decisions (intertextual references and wordplay) are
listed explicitly. Formula titles use a closed set of productive title
suffixes. Every remaining title receives the broad source-anchored residual
category, with lower confidence flagged in the data for later review.
"""

from __future__ import annotations

import json
import random
import re
from collections import Counter
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
FILMS_PATH = ROOT / "data" / "films.json"
AUDIT_PATH = ROOT / "data" / "category-audit.json"
CHECKLIST_PATH = ROOT / "data" / "manual-check-sample.json"

CATEGORIES = {
    "literal": "Source-anchored translation",
    "formula": "Commercial title formula",
    "intertextual": "Intertextual / prior-title reference",
    "wordplay": "Wordplay / homophony",
}

# These source-title keys have a visible relationship to an earlier film,
# franchise rendering, television title, or well-known intellectual property.
INTERTEXTUAL_SOURCES = {
    "AVATAR: FIRE AND ASH",
    "BEAUTY AND THE BEAT",
    "BLUE FILM",
    "BLUE LOCK (ブルーロック)",
    "CAMP ROCK 2: THE FINAL JAM",
    "CAMP ROCK 3",
    "CARDCAPTOR SAKURA: THE SEALED CARD (劇場版カードキャプターさくら 封印されたカード)",
    "CHIIKAWA THE MOVIE: THE SECRET OF THE MERMAID ISLAND (映画ちいかわ 人魚の島のひみつ)",
    "CHRISTMAS SWITCH, THE",
    "CRUEL INTENTIONS 2",
    "CRUEL INTENTIONS 3",
    "DEATH WHISPERER 3",
    "DESCENDANTS: WICKED WONDERLAND",
    "DETECTIVE CONAN: FALLEN ANGEL OF THE HIGHWAY (劇場版名探偵コナン ハイウェイの堕天使)",
    "DEVIL WEARS PRADA 2, THE",
    "DORAEMON THE MOVIE: NEW NOBITA AND THE CASTLE OF THE UNDERSEA DEVIL (映画ドラえもん 新・のび太の海底鬼岩城)",
    "ENOLA HOLMES 3",
    "EVANGELION: DEATH (TRUE)² AND REBIRTH (新世紀エヴァンゲリオン劇場版：DEATH(TRUE)²)",
    "FREAKY FRIDAY",
    "GIRLS UND PANZER DAS FINALE: PART V (ガールズ＆パンツァー 最終章 第5話)",
    "GIRLS UND PANZER: MOTTO LOVE LOVE SAKUSEN DESU ACT 1 (ガールズ&パンツァー もっとらぶらぶ作戦です 第1幕)",
    "GIRLS UND PANZER: MOTTO LOVE LOVE SAKUSEN DESU ACT 2 (ガールズ&パンツァー もっとらぶらぶ作戦です 第2幕)",
    "GIRLS UND PANZER: MOTTO LOVE LOVE SAKUSEN DESU ACT 3 (ガールズ&パンツァー もっとらぶらぶ作戦です 第3幕)",
    "GIRLS UND PANZER: MOTTO LOVE LOVE SAKUSEN DESU ACT 4 (ガールズ＆パンツァー もっとらぶらぶ作戦です 第4幕)",
    "GINTAMA ON THEATRE 2D KABUKICHO SHITENNOHEN ARC (銀魂オンシアター2D かぶき町四天王篇)",
    "GINTAMA ON THEATRE 2D SHINSEN-GUMI DOUKAN ARC (銀魂オンシアター2D 真選組動乱篇)",
    "GOODBYE LOVE",
    "HAMLET",
    "HEARTSTOPPER FOREVER",
    "FLESH AND FUEL",
    "HUNGER GAMES: SUNRISE ON THE REAPING, THE",
    "KILL BILL: THE WHOLE BLOODY AFFAIR",
    "KYOJO: REQUIEM (教場 REQUIEM)",
    "KYOJO: REUNION (教場 REUNION)",
    "LAMPO THE TRAVELLING DOG 2",
    "LES MISERABLES",
    "MARLEY AND ME: THE PUPPY YEARS",
    "MOANA",
    "MORTAL KOMBAT II",
    "MY BOO 2",
    "NO REST FOR THE WICKED",
    "PHANTOM OF THE OPERA, THE",
    "PINK PANTHER 2, THE",
    "PRACTICAL MAGIC 2",
    "READY OR NOT 2: HERE I COME",
    "RESIDENT EVIL",
    "SAKAMOTO DAYS (サカモトデイズ 実写)",
    "SANDLOT 2",
    "SCREAM 7",
    "SENSE AND SENSIBILITY",
    "SNIPER 2",
    "SPIDER-MAN: BRAND NEW DAY",
    "STREET FIGHTER",
    "SUMIKKOGURASHI: THE CLOUD ADVENTURE THAT FELL FROM THE SKY (映画 すみっコぐらし 空の王国とふたりのコ)",
    "TOY STORY 5",
    "TOP HAT",
    "UNKNOWN, THE (L’INCONNUE)",
    "WUTHERING HEIGHTS",
    "ZOMBIE LAND SAGA: YUMEGINGA PARADISE (ゾンビランドサガ ゆめぎんがパラダイス)",
    "ZOMBIES 4: DAWN OF THE VAMPIRES",
}

# Each entry depends on phonetic or semantic substitution in a familiar
# expression. This is an explicit audit list, not a substring guess.
WORDPLAY_SOURCES = {
    "THE BETTER ME": "分身髮術 substitutes 髮 (hair) in 分身乏術 to create a hair-themed pun.",
    "BIG FAKE, THE": "偽術奇才 substitutes 偽 (fake) for 藝 in 藝術奇才.",
    "BODY BLOW": "爆J型警 plays on the stock phrase 爆肌型警.",
    "BREADWINNER, THE": "家庭主夫 reverses the stock term 家庭主婦 (housewife).",
    "DINNER, THE": "飯氣攻心計 blends 飯氣攻心 with 攻心計.",
    "DOWNTOWN": "莫疫之交 substitutes 疫 (epidemic) for 逆 in 莫逆之交.",
    "EDUCATION OF JANE CUMMING, THE": "亦師亦誘 substitutes 誘 for 友 in 亦師亦友.",
    "GOAT": "GOAT級神射手 uses GOAT's double meaning as animal and acronym for greatest of all time.",
    "GOOD VIBES ONLY": "反斗奇J echoes 反斗奇兵 and substitutes J for 兵.",
    "HEART EYES": "腥心眼 substitutes 腥 (bloody) for the rhythmic base of 心心眼.",
    "HOPPERS": "狸想奇兵 plays on 理想 (ideal) and 狸 (raccoon-like animal).",
    "I SWEAR": "出口成髒 substitutes 髒 (dirty) for 章 in 出口成章.",
    "INHERIT": "蚣心計 substitutes 蚣 in a title built to echo 攻心計.",
    "JIM QUEEN": "肌情告急 substitutes 肌 (muscle) for 激 in 激情告急.",
    "MYSTERIOUS GAZE OF THE FLAMINGO, THE": "妖眩惑眾 substitutes 眩 for 言 in 妖言惑眾.",
    "PASSENGER": "乘嚇 substitutes 嚇 (fright) for 客 in 乘客.",
    "PRIMATE": "猩瘋血雨 substitutes 猩 (ape) for 腥 in 腥風血雨.",
    "PROBLEMISTA": "大麻煩家 extends and reworks 大麻煩 with the agentive 家.",
    "RIP, THE": "全信沒收 plays on 全數沒收 (confiscate everything).",
    "SEND HELP": "腦細天劫 uses Cantonese 腦細 as a pun on 老細 (boss).",
    "SEW TORN": "末路相縫 substitutes 縫 (sew) for 逢 in 末路相逢.",
    "SINGERS, THE": "聲聲相惜 substitutes 聲 for 惺 in 惺惺相惜.",
    "TEST": "肌不可失 substitutes 肌 (muscle) for 機 in 機不可失.",
    "THEY FIGHT": "拳力一戰 substitutes 拳 (fist) for 全 in 全力一戰.",
    "US OUR PETS AND THE WAR": "戰爭與毛情 substitutes 毛 (fur) for 柔 in 戰爭與柔情.",
    "INTERN, THE": "見習冇限耆 plays on the Cantonese expression 見習無限耆.",
}

# Productive Hong Kong marketing patterns named in the project brief.
FORMULA_TERMS = {
    "奇緣",
    "總動員",
    "特攻隊",
    "殺機",
    "正傳",
    "奇兵",
    "殺神",
    "神探",
    "秘史",
    "風暴",
    "大冒險",
    "大作戰",
    "迷蹤",
    "疑案",
    "生死線",
    "大崩壞",
    "大滅絕",
    "智能",
    "末日",
}


def key(value: str) -> str:
    return value.strip()


def classify(record: dict) -> tuple[str, str, str, str, float]:
    source = key(record["source_text"])
    target = record["analysis_target"]

    if source in WORDPLAY_SOURCES and source not in INTERTEXTUAL_SOURCES:
        return "wordplay", WORDPLAY_SOURCES[source], "Phonetic / spelling play", "", 0.88

    if source in INTERTEXTUAL_SOURCES:
        has_series_number = bool(
            re.search(
                r"(?:\b[2-9]\b|\bII\b|\bIII\b|\bIV\b|\bV\b|PART|ACT [1-9]|ACT [IVX]+|前傳)",
                source,
                flags=re.IGNORECASE,
            )
        )
        return (
            "intertextual",
            "The target retains or echoes a prior film, franchise, television title, or established property name.",
            "Sequel / franchise continuity" if has_series_number else "Established title / property",
            "wordplay" if source in WORDPLAY_SOURCES else "",
            0.9,
        )

    matched = sorted(term for term in FORMULA_TERMS if term in target)
    if matched:
        return (
            "formula",
            "The target uses the productive title element " + " / ".join(matched) + ".",
            matched[0],
            "",
            0.82,
        )

    has_latin_or_number = bool(re.search(r"[A-Za-z0-9]", target))
    return (
        "literal",
        "The target is mainly recoverable from the source title's referential meaning or sound; no coded formula, reference, or pun takes precedence.",
        "Bilingual name/number retention" if has_latin_or_number else "Referential semantic transfer",
        "",
        0.66,
    )


def main() -> None:
    records = json.loads(FILMS_PATH.read_text(encoding="utf-8"))
    for record in records:
        category, reason, subcategory, secondary, confidence = classify(record)
        record["category"] = category
        record["category_reason"] = reason
        record["subcategory"] = subcategory
        record["secondary_category"] = secondary
        record["coding_confidence"] = confidence
        record["coding_method"] = "AI-assisted codebook application; awaiting human review"
        record["human_checked"] = False
        record["notes"] = (
            "Source title pair retained as displayed. analysis_target removes a "
            "trailing platform or festival label and uses the first listed variant."
        )

    FILMS_PATH.write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    counts = Counter(record["category"] for record in records)
    audit = {
        "total": len(records),
        "counts": {
            category: {
                "count": counts.get(category, 0),
                "percentage": round(counts.get(category, 0) / len(records) * 100, 1),
                "definition": label,
            }
            for category, label in CATEGORIES.items()
        },
        "priority_order": [
            "Explicit wordplay",
            "Explicit prior-title or franchise reference",
            "Commercial formula marker",
            "Source-anchored residual",
        ],
        "review_status": (
            "All 500 records still require human confirmation. The fixed 50-record "
            "sample in data/manual-check-sample.json is ready for source-by-source review."
        ),
        "known_limitation": (
            "The residual category is intentionally broad because the four required "
            "categories do not exhaust Hong Kong title translation strategies."
        ),
    }
    AUDIT_PATH.write_text(
        json.dumps(audit, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    rng = random.Random(20261204)
    manual = rng.sample(records, 50)
    manual.sort(key=lambda item: item["source_text"].casefold())
    checklist = [
        {
            "id": record["id"],
            "source_text": record["source_text"],
            "target_text": record["target_text"],
            "source_url": record["source_url"],
            "category": record["category"],
            "human_checked": False,
        }
        for record in manual
    ]
    CHECKLIST_PATH.write_text(
        json.dumps(
            {
                "random_seed": 20261204,
                "sample_size": 50,
                "instructions": (
                    "Open each source URL, compare both titles, inspect the assigned "
                    "category, correct any mistakes in films.json, and set human_checked "
                    "to true only after personal verification."
                ),
                "entries": checklist,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(json.dumps(audit, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
