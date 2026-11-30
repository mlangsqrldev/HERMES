#!/usr/bin/env python3
"""
Convert `hector_japan_minimal.csv` into:
  1. `hector_japan_minimal.ttl`  — Valid SKOS/Turtle ready for HECTOR / Skosmos import
  2. `hector_japan_minimal.json` — Lightweight offline fallback dictionary for HERMES

Zero external dependencies (Python 3 standard library only).

Usage:
    python vocab_templates/japan_minimal/csv_to_skos.py
"""
from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
CSV_PATH = BASE_DIR / "hector_japan_minimal.csv"
TTL_PATH = BASE_DIR / "hector_japan_minimal.ttl"
JSON_PATH = BASE_DIR / "hector_japan_minimal.json"

BASE_NS = "http://vocabs.bcdh.uni-bonn.de/hector_japan/"

CATEGORY_META = {
    "heritageAssetType": {
        "en": "Heritage Asset Types (Japan)",
        "ja": "文化財種別（日本）",
        "de": "Kulturgut-Objektarten (Japan)",
    },
    "materials": {
        "en": "Materials (Japan)",
        "ja": "材質・素材（日本）",
        "de": "Materialien (Japan)",
    },
    "temporal": {
        "en": "Historical Periods (Japan)",
        "ja": "時代区分（日本）",
        "de": "Historische Epochen (Japan)",
    },
    "hector_3d_documentation": {
        "en": "3D Documentation Methods",
        "ja": "3D計測・記録手法",
        "de": "3D-Dokumentationsmethoden",
    },
}


def ttl_escape(text: str) -> str:
    return (
        text.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\r", " ")
        .replace("\n", " ")
        .strip()
    )


def main() -> None:
    if not CSV_PATH.exists():
        raise FileNotFoundError(f"Missing CSV input: {CSV_PATH}")

    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))

    today = date.today().isoformat()
    used_categories: list[str] = []
    for row in rows:
        cat = (row.get("category") or "").strip()
        if cat and cat not in used_categories:
            used_categories.append(cat)

    lines: list[str] = [
        f"@prefix hj: <{BASE_NS}> .",
        "@prefix skos: <http://www.w3.org/2004/02/skos/core#> .",
        "@prefix dct: <http://purl.org/dc/terms/> .",
        "@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .",
        "",
        "hj:scheme a skos:ConceptScheme ;",
        '    dct:title "HECTOR Japan Minimal Vocabulary (HERMES Prototype)"@en,',
        '        "HECTOR 日本語ミニマル語彙（HERMESプロトタイプ）"@ja,',
        '        "HECTOR Japan Minimal-Vokabular (HERMES-Prototyp)"@de ;',
        '    dct:creator "Bonn Center for Digital Humanities (BCDH), University of Bonn"@en ;',
        f'    dct:modified "{today}"^^xsd:date ;',
        "    skos:hasTopConcept "
        + ", ".join(f"hj:cat_{c}" for c in used_categories)
        + " .",
        "",
    ]

    # Top-level category concepts
    for cat in used_categories:
        meta = CATEGORY_META.get(cat, {"en": cat, "ja": cat, "de": cat})
        lines.extend(
            [
                f"hj:cat_{cat} a skos:Concept ;",
                "    skos:inScheme hj:scheme ;",
                "    skos:topConceptOf hj:scheme ;",
                f'    skos:prefLabel "{ttl_escape(meta["en"])}"@en,',
                f'        "{ttl_escape(meta["ja"])}"@ja,',
                f'        "{ttl_escape(meta["de"])}"@de .',
                "",
            ]
        )

    hermes_json: dict[str, list[dict[str, object]]] = {c: [] for c in used_categories}

    for row in rows:
        cid = (row.get("concept_id") or "").strip()
        cat = (row.get("category") or "").strip()
        if not cid or not cat:
            continue

        en = (row.get("prefLabel_en") or "").strip()
        ja = (row.get("prefLabel_ja") or "").strip()
        de = (row.get("prefLabel_de") or "").strip()
        wd = (row.get("wikidata_uri") or "").strip()
        aat = (row.get("getty_aat_uri") or "").strip()
        ndl = (row.get("web_ndl_uri") or "").strip()
        note = (row.get("scopeNote_en") or "").strip()

        labels: list[str] = []
        if en:
            labels.append(f'"{ttl_escape(en)}"@en')
        if ja:
            labels.append(f'"{ttl_escape(ja)}"@ja')
        if de:
            labels.append(f'"{ttl_escape(de)}"@de')

        matches = [u for u in (wd, aat, ndl) if u.startswith("http")]

        concept_lines = [
            f"hj:{cid} a skos:Concept ;",
            "    skos:inScheme hj:scheme ;",
            f"    skos:broader hj:cat_{cat} ;",
        ]
        if labels:
            concept_lines.append("    skos:prefLabel " + ", ".join(labels) + " ;")
        if note:
            concept_lines.append(f'    skos:scopeNote "{ttl_escape(note)}"@en ;')
        if matches:
            concept_lines.append(
                "    skos:exactMatch " + ", ".join(f"<{u}>" for u in matches) + " ;"
            )
        # Replace trailing semicolon with period
        concept_lines[-1] = concept_lines[-1][:-2] + " ."
        lines.extend(concept_lines)
        lines.append("")

        hermes_json.setdefault(cat, []).append(
            {
                "id": cid,
                "uri": f"{BASE_NS}{cid}",
                "namespace": BASE_NS,
                "prefLabel": {k: v for k, v in (("en", en), ("ja", ja), ("de", de)) if v},
                "exactMatch": matches,
                "scopeNote": note,
            }
        )

    TTL_PATH.write_text("\n".join(lines), encoding="utf-8")
    JSON_PATH.write_text(
        json.dumps(hermes_json, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Generated {TTL_PATH.name} ({len(rows)} concepts) and {JSON_PATH.name}")


if __name__ == "__main__":
    main()
