---
name: bonndata-carare-bagit
description: >-
  End-to-end procedure for preparing, auditing, packaging (RFC 8493 multi-package BagIt .tar.gz),
  XSD-validating (CARARE 2.0.6), uploading, reworking, and publishing 3D cultural heritage datasets
  on BonnData (Dataverse). Activate whenever preparing 3D data for BonnData, reworking existing
  BonnData datasets, generating CARARE 2.0.6 XMLs with DAP 1-5, or troubleshooting Dataverse API
  uploads, thumbnails, file replacements, or publication locks.
---

# BonnData + CARARE 2.0.6 + RFC 8493 BagIt Publication Skill

Follow this runbook and reference [docs/BonnData_CARARE_BagIt_SOP.md](../../../docs/BonnData_CARARE_BagIt_SOP.md) for every 3D heritage dataset prepared or updated on BonnData.

## Mandatory Rules

1. **Never hardcode API tokens in committed files.** Always read `BONNDATA_API_TOKEN` from the environment or session input and never commit tokens or scratch logs containing tokens.
2. **Never modify original source files on disk** when embedding traveling provenance into `.obj` (`#` comments) or `.glb` (`asset.copyright` & 4-byte-padded `asset.extras`). Always patch in the `.tar.gz` output stream only.
3. **Never publish datasets without explicit user confirmation.** Always prepare and verify in `DRAFT` state first.
4. **Always run Pre-Flight Forensic Audit first:**
   ```powershell
   python scripts/bonndata/preflight_audit.py "<source_folder>"
   ```
   Verify real OBJ/GLB face & vertex counts, camera/EXIF capture dates, `scale.txt` math, invisible Unicode characters (`U+2028`), and BonnData's 20 GB single-file limit.
5. **Draft-First DOI Rule:** Create the BonnData `DRAFT` **before** final packaging so the real minted Dataset-DOI (`doi:10.60507/FK2/...`) is written into every OBJ header, GLB `asset.extras.dataset`, and `bag-info.txt` (`External-Identifier`) — zero `PENDING` placeholders.
6. **Strict CARARE 2.0.6 XSD Gate (0 Errors Required):**
   ```powershell
   python scripts/bonndata/bagit_builder.py validate-xml "<path_to_xml>"
   ```
   - `<generalType>` must be one of: `Monument`, `Artefact`, `Text`, `Image`, `Sound`, `Movie`, `3D`.
   - `<digitalResource>/<type>` must be one of: `Text`, `Image`, `Sound`, `Movie`, `3D`.
   - Inject verified BonnData File-DOIs into `<link>` and `<object>` of every `<digitalResource>`.
   - Include all 5 dimensions of the Digital Authenticity Profile (`DAP-1` to `DAP-5`) inside `<activity>/<consistsOf>`.
7. **RFC 8493 Central Documentation Bag (`1 of N`):**
   - Include `fetch.txt` pointing to BonnData's direct datafile persistentId URLs (`https://bonndata.uni-bonn.de/api/access/datafile/:persistentId?persistentId=...`), exact byte sizes, and `data/...` paths.
   - Include `fetch.txt` in `tagmanifest-sha256.txt` and `tagmanifest-sha512.txt`.
   - Verify with:
     ```powershell
     python scripts/bonndata/bagit_builder.py verify-bag "<CARARE_BagIt.tar.gz>"
     ```
8. **Compulsory BonnData Root READMEs + Thumbnail:**
   - Upload `README.txt` (with Dataset-DOI, all File-DOIs, verified MD5/SHA-256, coordinate shifts/scales, and DAP 1–5) plus any project Markdown README at dataset root.
   - Set the dataset card thumbnail via `POST /api/datasets/:persistentId/thumbnail?persistentId=...`.

## Critical BonnData / Dataverse API Safeguards

- **`metadataLanguage` placement:** Always put `"metadataLanguage": "en"` at the **top level** of the dataset JSON payload (sibling of `datasetVersion`, never inside it).
- **Semicolon-safe multipart JSON:** When calling `curl` against `/api/files/{id}/metadata`, `/add`, or `/replace`, ALWAYS use `--form-string "jsonData=..."` (never `-F "jsonData=..."`, which breaks on `;` inside descriptions).
- **Reworking existing multi-GB datasets (no re-upload):**
  - Update dataset metadata via `PUT /api/datasets/:persistentId/versions/:draft`.
  - Update descriptions/categories on existing archives via `POST /api/files/{id}/metadata`.
  - Replace small docs (`README.txt`, `.md`, Bag 1) via `POST /api/files/{id}/replace` with `"forceReplace": true` and verify MD5 immediately.
- **Rate limits & locks:** Sleep `1.5–2.5 s` between API calls; avoid downloading files back via `/api/access/datafile/` (prone to `HTTP 429`) when local MD5s match; check `GET /api/datasets/:persistentId/locks` before editing or publishing. If a `finalizePublication` lock persists > 1 hour, report the Dataset-DOI, ID, user, and timestamp to `forschungsdaten@uni-bonn.de`.
- **Canonical Affiliations Check:** Verify affiliations consistently across Dataverse metadata, READMEs, and CARARE XML (see Section 4 of [docs/BonnData_CARARE_BagIt_SOP.md](../../../docs/BonnData_CARARE_BagIt_SOP.md), notably **Salcedo Paparoni, Ana Valentina → `Staatliche Museen zu Berlin, SMB`** and **Backes, Burkhard → `Eberhard Karls Universität Tübingen, GND: 173598331`**).
- **Three-Tier Rights Separation (CARARE 2.0.6 & READMEs):**
  - `<recordInformation>/<metadataRights>`: `https://creativecommons.org/publicdomain/zero/1.0/` (CC0 1.0 for metadata).
  - `<heritageAssetIdentification>/<rights>`: **Public Domain Mark 1.0** (`https://creativecommons.org/publicdomain/mark/1.0/`) for historical/ancient physical objects — **NEVER** assign the 3D digital resource CC license (or ShareAlike/NC wording) to the physical Heritage Asset!
  - `<collectionInformation>/<rights>` and `<digitalResource>/<rights>`: exact Dataset license (e.g., `https://creativecommons.org/licenses/by/4.0/` or `by-nc-sa/4.0/`), with juristically matching `<reproductionRights>` wording (no ShareAlike wording on CC BY 4.0, no "for research only" restriction on CC BY 4.0), 100% identical across BonnData, CARARE XML, `bag-info.txt`, `README.txt`, and any project `.md` README.
- **Controlled Vocabularies (HECTOR + Kerameikos.org + iDAI.chronontology):**
  - Query HECTOR SKOSMOS using `vocab=hector` (`https://vocabs.bcdh.uni-bonn.de/rest/v1/search?vocab=hector&query=...`) AND **always inspect each concept's `broader` hierarchy** (`/rest/v1/hector/data?uri=...`) to avoid wrong homonyms (e.g., `concept_9863d832` *Altar* is under *Architekturtyp*, not sculptural altars; `concept_9960105c` *Böotische Vasen* is under *Schwarzfigurig*, not Geometric — use `concept_de7c53f7` *Böotische Keramik* instead).
  - Note: Direct `http(s)://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_...` URIs currently return HTTP 404 in browsers (no server redirect), whereas SKOSMOS web pages resolve at `https://vocabs.bcdh.uni-bonn.de/hector/en/page/?uri=<encoded-rdf-uri>`.
  - Use Dataverse 6.12.1 field name **`topicClassVocabURI`** (not `topicClassVocabURL`) in BonnData `topicClassification`.
  - For all Greek pottery/vases, link BOTH **HECTOR** (`hector_heritage_assets`) AND **Kerameikos.org** (`http://kerameikos.org/id/...`) in BonnData `topicClassification` and CARARE XML.
  - For ALL epochs across every dataset, link BOTH **HECTOR Epochs** (`hector_epochs`) AND **iDAI.chronontology** (`https://chronontology.dainst.org/period/...`) in `topicClassification` and CARARE `<timeSpan>/<dateRangeQualifier>`.
