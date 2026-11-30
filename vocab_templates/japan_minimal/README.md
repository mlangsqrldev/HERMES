# HECTOR Japan Minimal Vocabulary — Prototype Kit

A lightweight, review-friendly workflow for building a **Japanese minimal cultural heritage vocabulary** connected to **HECTOR / Skosmos** and **HERMES**, using verified **Wikidata**, **Getty AAT**, and **Web NDL Authorities** URIs.

## Files in This Folder

| File | Purpose |
| :--- | :--- |
| `hector_japan_minimal.csv` | **Review spreadsheet** (UTF-8 with BOM — opens cleanly in Microsoft Excel & Google Sheets with Japanese kanji/kana). Edit labels, add terms, or mark `review_status` as `approved`. |
| `csv_to_skos.py` | **1-click converter** (Python 3 standard library only, no pip packages required). Converts the CSV deterministically into `hector_japan_minimal.ttl` and `hector_japan_minimal.json`. |
| `hector_japan_minimal.ttl` | **SKOS / Turtle** ready to import into HECTOR / Skosmos (BCDH). Includes `@ja`, `@en`, `@de` `skos:prefLabel` and `skos:exactMatch` links to Wikidata, Getty AAT, and Web NDL Authorities. |
| `hector_japan_minimal.json` | **HERMES offline fallback** dictionary grouped by HERMES category (`heritageAssetType`, `materials`, `temporal`, `hector_3d_documentation`). |
| `fetch_wikidata_seeds.mjs` | Optional Node helper to resolve new Japanese terms against Wikidata (`wbsearchentities` + SPARQL `P1014` Getty AAT & `P349` Web NDL). |

## Recommended 3-Step Workflow

1. **Review & expand `hector_japan_minimal.csv`** together with colleagues in Japan (e.g., based on Prof. Noguchi's first archaeological test datasets).
2. **Regenerate SKOS & JSON:**
   ```bash
   python vocab_templates/japan_minimal/csv_to_skos.py
   ```
3. **Import into HECTOR / Skosmos** (either as a dedicated `hector_japan` vocabulary or by merging `@ja` labels into existing HECTOR concepts).
