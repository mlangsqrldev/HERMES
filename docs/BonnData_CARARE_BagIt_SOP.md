# Standard Operating Procedure: 3D Cultural Heritage Publication on BonnData (CARARE 2.0.6 + RFC 8493 BagIt)

**Status:** Verified in production across *Ostia Synagogue* (`7BXA4G`), *Funerary Ensemble of Ta-ir-kap* (`tairkap`, 7 datasets), *Funerary Ensemble of Pestjenfi* (`pestjenfi`, 7 datasets), and *Tomb of Padiniset* (`ODWFUN`).  
**Tooling:** HERMES `v1.38.0+` & `scripts/bonndata/` CLI Toolkit.

---

## 1. Core Architecture: Three-Layer Provenance Without Fragile Signatures

Following the BCDH / SMB documentation model (Valentina Salcedo Paparoni & Matthias Lang, 2026), authenticity and record maintenance are secured across three independent layers:

| Layer | Question Answered | Carrier | Maintained By |
| --- | --- | --- | --- |
| **Preserved** | Is the record unchanged? | RFC 8493 BagIt `.tar.gz` archives with SHA-256 & SHA-512 payload/tag manifests | Repository (BonnData) |
| **Linked** | Which files belong together and which object do they depict? | Verified BonnData File-DOIs + SMB/MuseumPlus IDs + `fetch.txt` + CARARE 2.0.6 XML | HERMES / Producers |
| **Traveling** | Where does a detached 3D file come from? | Non-destructive provenance headers in OBJ (`# ...`) and GLB (`asset.copyright`, `asset.extras`) | Producers / HERMES |

---

## 2. End-to-End 7-Phase Publication Workflow

### Phase 1 — Pre-Flight Forensic Audit (Before Touching BonnData)
Run `python scripts/bonndata/preflight_audit.py <source_folder>` to verify ground truth directly from binary files (never trust manual `.txt` summaries blindly):
1. **3D Geometry:** Extract real face/vertex counts and bounding boxes directly from `.obj` and `.glb` headers. Confirm `.mtl` texture references match actual files.
2. **EXIF Capture Metadata:** Read camera model(s) and actual min/max capture dates from raw/JPEG EXIF headers.
3. **Orthophotos & Scale Math:** Check TIFF pixel dimensions and verify `scale.txt` math (`1 m / (mm_per_px / 1000) == px_per_m`).
4. **Filename & Encoding Hygiene:** Detect stray invisible Unicode characters (e.g., `U+2028` Line Separator), duplicate/mismatched inventory numbers, or inconsistent folder names (`reference/` vs. `references/`).
5. **Size Check (BonnData Limits):**
   - API / WebUI single-file limit: **< 20 GB** (prefer `.tar.gz` with `compresslevel=1`; avoid `.zip` > 1 GB via WebUI).
   - Files **20–100 GB**: require SFTP project storage via `forschungsdaten@uni-bonn.de` or splitting into parts (`_part01.tar.gz`, `_part02.tar.gz`).

### Phase 2 — Mint Draft & Dataset-DOI First (Zero `PENDING` Placeholders)
1. Create the BonnData `DRAFT` dataset **before** packing the data bags (`POST /api/dataverses/<alias>/datasets`).
2. Record the minted Dataset-DOI (`doi:10.60507/FK2/XXXXXX`).
3. Upload the dataset thumbnail immediately via `POST /api/datasets/:persistentId/thumbnail?persistentId=...`.

### Phase 3 — Build RFC 8493 Multi-Package Data Bags (Bags `2..N`)
For each digitized unit, build self-contained `.tar.gz` BagIt archives (`compresslevel=1` for fast streaming of incompressible JPG/TIF/GLB):
- `01_3D_Models/<key>_highpoly.tar.gz` — `Package-Role: high-poly master`
- `01_3D_Models/<key>_gameready.tar.gz` — `Package-Role: game-ready GLB` (`Derived-From: <key>_highpoly.tar.gz`)
- `02_Orthophotos/<key>_orthos.tar.gz` — `Package-Role: orthophotos` (`Derived-From: <key>_highpoly.tar.gz`)
- `03_Photogrammetry_Images/<key>_images.tar.gz` — `Package-Role: image dataset`
- `04_References/<key>_references.tar.gz` — `Package-Role: scaling reference data`

**Non-Destructive Traveling Provenance (Never Modify Source Disk Files!):**
- **OBJ:** Prepend `#` comment header in the tar stream right before `mtllib`:
  ```text
  # object: <Inventory>, <Institution>
  # object-id: <MuseumPlus/Authority ID>
  # object-uri: <Permalink>
  # dataset: https://doi.org/10.60507/FK2/XXXXXX
  # bag-group: <Bag-Group-Identifier>
  # file: <filename.obj>
  # record: CARARE 2.0.6 + Digital Authenticity Profile (DAP 1-5), in 05_Documentation/<Bag1.tar.gz>
  # contains-simulated-geometry: no (see DAP-3)
  # licence: <Licence URL>
  ```
- **GLB (glTF 2.0):** Patch JSON chunk `asset.copyright` and `asset.extras` (`heritageAsset`, `museumPlusId`, `inventoryNumber`, `dataset`, `file`, `bagGroup`, `documentationPackage`, `derivedFrom`, `simulatedGeometry`, `licence`), pad JSON chunk with `0x20` spaces to a **4-byte boundary**, update header total length & JSON chunk length, preserve `BIN\0` chunk verbatim, and self-verify header alignment before hashing.
- **Order of Operations:** Always compute `manifest-sha256.txt` and `manifest-sha512.txt` on the **final patched bytes**, then compute `tagmanifest-sha256.txt` and `tagmanifest-sha512.txt`, then compute the archive's `MD5`, `SHA-256`, `SHA-512`, and byte size.

### Phase 4 — Upload Data Bags & Verify MD5 Against BonnData
- Stream each `.tar.gz` via `POST /api/datasets/:persistentId/add?persistentId=...` with `directoryLabel`, `description`, and `categories`.
- Immediately compare BonnData's returned `dataFile.md5` and `dataFile.filesize` against local values. Stop on any mismatch.
- Capture every minted **File-DOI** (`doi:10.60507/FK2/XXXXXX/YYYYYY`).
- Pause `1.5–2.5 s` between API calls to respect BonnData's rate limits.

### Phase 5 — Finalize CARARE 2.0.6 XML & Central Documentation Bag (`1 of N`)
1. Inject every verified File-DOI into each `<digitalResource>` (`<link>` and `<object>`) and the Dataset-DOI into `<heritageAssetIdentification>/<dcRelation>`.
2. Strictly validate against `scripts/bonndata/schemas/carare-v2.0.6.xsd` using `lxml.etree.XMLSchema` (**0 errors required!**):
   - `<generalType>` must be one of: `Monument`, `Artefact`, `Text`, `Image`, `Sound`, `Movie`, `3D`.
   - `<digitalResource>/<type>` must be one of: `Text`, `Image`, `Sound`, `Movie`, `3D`.
   - Include full 5-dimension **Digital Authenticity Profile (DAP 1–5)** inside `<activity>/<consistsOf>`.
3. Generate RFC 8493 `fetch.txt`:
   ```text
   https://bonndata.uni-bonn.de/api/access/datafile/:persistentId?persistentId=doi:10.60507/FK2/XXXXXX/YYYYYY <exact_bytes> data/<dir>/<filename>
   ```
4. Include `fetch.txt` in `tagmanifest-sha256.txt` and `tagmanifest-sha512.txt`, include all `2..N` archive SHA-256/SHA-512 hashes in `manifest-sha256.txt` / `manifest-sha512.txt`, and upload Bag 1 to `05_Documentation/`.

### Phase 6 — Compulsory BonnData Root READMEs
Upload at dataset root (`directoryLabel: ""`):
- `README.txt` (human-readable plain text with Dataset-DOI, all File-DOIs, verified MD5/SHA-256, coordinate shifts/scales, and DAP 1–5).
- Ensemble/Project Markdown README (`README_*.md`) with YAML frontmatter.

### Phase 7 — Review in `DRAFT` State & Controlled Publication
- Never auto-publish before user/curator review.
- When publishing (`POST /api/datasets/:persistentId/actions/:publish?persistentId=...&type=major|minor`):
  - Adding or replacing files on a previously released dataset requires `type=major`.
  - Metadata-only updates allow `type=minor`.
  - Space publish calls (`5–8 s`) and monitor `GET /api/datasets/:persistentId/locks` until `locks == []` and `versionState == "RELEASED"`.

---

## 3. Hard-Won BonnData / Dataverse API Rules (Pitfalls Solved)

| Issue Encountered | Root Cause | Verified Solution |
| --- | --- | --- |
| `HTTP 400: Specified metadatalanguage not allowed in this collection` | `metadataLanguage` placed inside `datasetVersion` | Place `"metadataLanguage": "en"` at the **top level** of the JSON payload (sibling of `datasetVersion`). |
| `HTTP 400: Error in parsing provided json` on file metadata | `curl -F "jsonData=..."` splits values containing semicolons (`;`) | Always use `curl --form-string "jsonData=..."` or Python multipart encoding. |
| `HTTP 429 Too Many Requests` on `/api/access/datafile/{id}` | Aggressive server-side download rate limiting on BonnData | Keep local working copies + `package_manifest.json` with MD5s; compare MD5 via metadata API instead of downloading files back; sleep `1.5–2.5 s` between calls. |
| Updating metadata/descriptions on 30+ GB datasets | Re-uploading archives is slow and unnecessary | Use `POST /api/files/{fileId}/metadata` for descriptions/categories and `POST /api/files/{fileId}/replace` (`forceReplace: true`) for small docs (`README`, Bag 1) without touching large archives. |
| Stuck `finalizePublication` lock (> 1–2 hours) | Dataverse asynchronous DataCite/file-validation job hung | Check `GET /api/datasets/:persistentId/locks`; if stuck > 1 hour, email `forschungsdaten@uni-bonn.de` with Dataset-DOI, ID, user, and lock timestamp. |
| License URI rejection | Trailing slash / HTTPS mismatch in some Dataverse versions | Use Dataverse's canonical URI strings (`http://creativecommons.org/licenses/by/4.0`, `http://creativecommons.org/licenses/by-nc/4.0`, `http://creativecommons.org/licenses/by-nc-sa/4.0`). |
| Geospatial CRS documentation | Missing EPSG info for georeferenced sites (Ostia, Saqqara) | Populate Dataverse `geospatial` block `coordinateReferenceSystem` (`crsCodeSpace: "EPSG"`, `crsCode: "32633"` / `"32636"`, `crsVersion`) and document any local 3D coordinate shift explicitly in `dsDescription` & `README.txt`. |

---

## 4. Canonical Persons, Identifiers & Affiliations (Reference Pool)

Always verify spelling, identifier, and **current institutional affiliation** across **all three places**: Dataverse Citation Metadata, README files, and CARARE XML:

| Person | Role(s) | Authority ID | Canonical Affiliation |
| --- | --- | --- | --- |
| **Lang, Matthias** | Author / Producer / Contact / Depositor | ORCID `0000-0003-3047-2722` | `Bonn Center for Digital Humanities (BCDH), University of Bonn` |
| **Pathé, Philippe** *(Kluge)* | Author / Producer | ORCID `0009-0007-2582-964X` | `Bonn Center for Digital Humanities (BCDH), University of Bonn` |
| **Salcedo Paparoni, Ana Valentina** | Data Curator | — | `Staatliche Museen zu Berlin, SMB` *(never list as BCDH)* |
| **Kerth, Kathleen** | Project Member (Conservation) | — | `Wood Conservator, Ägyptisches Museum und Papyrussammlung, SMB` |
| **Backes, Burkhard** | Project Leader (Ta-ir-kap & Pestjenfi) | GND `173598331` (`https://d-nb.info/gnd/173598331`) | `Eberhard Karls Universität Tübingen` |
| **Feist, Sabine** | Author / Project Leader (Ostia) | ORCID `0000-0002-7968-1501` | `Department of Christian Archaeology, University of Bonn` |
| **Leitz, Christian** | Project Leader (SSTP Saqqara) | — | `Eberhard Karls Universität Tübingen` |
| **Hussein, Ramadan B.** | Project Leader (SSTP Saqqara) | — | `Eberhard Karls Universität Tübingen` |
| **Beck, Susanne** | Project Manager (SSTP Saqqara) | — | `Eberhard Karls Universität Tübingen` |
| **Glissmann, Benjamin** | Researcher (SSTP Saqqara) | — | `Eberhard Karls Universität Tübingen` |

---

## 5. Controlled Vocabularies: HECTOR, Kerameikos.org & iDAI.chronontology

To maximize Linked Open Data interoperability with **NFDI4Objects (`graph.nfdi4objects.net`)**:
- **Greek Vases & Pottery (`akm`, `mut`, `SOLN50`, `YC2GVR`, etc.):** Always map object shapes, styles, wares, and painters to BOTH **HECTOR** (`http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/...`, queried via SKOSMOS `vocab=hector`) AND **Kerameikos.org** (`http://kerameikos.org/id/...`, e.g. `amphora`, `neck_amphora`, `kyathos`, `attic`, `black-figure`, `red-figure`, `tyrrhenian_group`, `kyllenios_painter`, `skyphos`, `lekythos`, `krater`, `aryballos`, `oinochoe`, `hydria`, `kantharos`, `kylix`, `pelike`, `pyxis`, `olpe`).
- **All Historical Epochs:** Always link every epoch to BOTH **HECTOR Epochs** (`http://vocabs.bcdh.uni-bonn.de/hector_epochs/...`) AND **iDAI.chronontology** (`https://chronontology.dainst.org/period/...`, e.g. `N9TrJTPm4rMS` Ptolemaic Period, `EfFq8qCFODK8` Archaic Greece, `18ez6pGxXomr` 26th Dynasty Saite, `TJTXR5s3rLXa` Late Period Egypt, `KPy3nmGk1Ssk` Mittelalter, `F0bpsv2VdI42` Neuzeit, `zEGYthNmg2OY` Mongol Empire).
- **Where to encode:**
  1. **BonnData `topicClassification`:** Populate `topicClassValue`, `topicClassVocab` (`HECTOR` / `Kerameikos.org` / `iDAI.chronontology`), and `topicClassVocabURL` (exact URI).
  2. **CARARE 2.0.6 XML:** Put the HECTOR URI in `<heritageAssetType termUID="...">`, the iDAI.chronontology URI in `<timeSpan>/<dateRangeQualifier>`, and additional Kerameikos/HECTOR/Chronontology URIs in `<heritageAssetIdentification>/<dcRelation>`.
  3. **N4O RDF Harvester:** Automatically converts `topicClassVocabURL` into `crm:P2_has_type` (HECTOR/Kerameikos) and `crm:P10_falls_within` + `crm:E4_Period` (Chronontology/HECTOR Epochs).

