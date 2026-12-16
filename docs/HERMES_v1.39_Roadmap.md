# HERMES v1.39.0 Roadmap — Production Hardening from Live BonnData Campaigns

Derived directly from the December 2026 production publications (*Ostia Synagogue*, *Ta-ir-kap* [7 datasets], *Pestjenfi* [7 datasets], *Tomb of Padiniset*).

## Priority 1 — BonnData & Dataverse Cockpit Enhancements
1. **Direct Dataset Thumbnail Upload:** Add thumbnail picker in the BonnData Cockpit calling `POST /api/datasets/:persistentId/thumbnail?persistentId=...`.
2. **Existing Dataset Rework Mode (No Multi-GB Re-Upload):**
   - Edit/update Citation & Geospatial metadata on existing released/draft datasets (`PUT /versions/:draft`).
   - Update file descriptions & categories in-place (`POST /api/files/{id}/metadata`) using safe multipart encoding (avoiding semicolon truncation bugs).
   - In-place file replacement (`POST /api/files/{id}/replace`, `forceReplace: true`) for `README.txt`, Markdown READMEs, and updated `CARARE_*_BagIt.tar.gz` packages.
3. **Draft-First DOI Injection Guarantee:** Enforce minting/verifying the BonnData Draft Dataset-DOI *before* building data bags `2..N`, eliminating `PENDING` placeholders from OBJ headers, GLB `asset.extras`, and `bag-info.txt`.
4. **Geospatial CRS & Coordinate Shift Fields:** Support Dataverse `coordinateReferenceSystem` (`crsCodeSpace`, `crsCode`, `crsVersion`) and structured 3D local coordinate shift (`X/Y/Z` offset + Y-up/Z-up convention) in both CARARE export and BonnData mapping.
5. **Lock & Rate-Limit Resilience:**
   - Pre-flight check on `GET /api/datasets/:persistentId/locks` with clear user warning if `finalizePublication` is active/stuck.
   - Automatic `HTTP 429` exponential backoff and configurable inter-request pacing (`1.5–2.5 s`).
   - Fix `metadataLanguage: "en"` placement at top-level payload + canonical Dataverse license URIs.

## Priority 2 — Pre-Flight Forensic Inspector (Built Into HERMES)
1. **Binary Geometry & EXIF Auto-Reader (Rust/Tauri):**
   - Automatically read real face/vertex counts & bounding boxes from `.obj` and `.glb` files.
   - Read camera model(s) and min/max capture dates from `.jpg`/RAW EXIF headers.
   - Verify `.mtl` texture links and check `scale.txt` arithmetic against orthophoto TIFF dimensions.
   - Warn on invisible Unicode characters (e.g., `U+2028`), stray typos, or files exceeding the 20 GB BonnData API threshold.
2. **Parallel Gzip-Level-1 Streaming:** Parallelize BagIt `.tar.gz` creation across CPU cores for multi-object ensembles (~3–4× speedup on SSDs).

## Priority 3 — CARARE 2.0.6 Validation & Authority Sync
1. **Strict Built-In XSD Gate:** Bundle `carare-v2.0.6.xsd` and block export/upload if validation produces > 0 errors (catching invalid `<generalType>` or `<type>` enum values immediately).
2. **Unified Affiliation Propagation:** Ensure person affiliation updates in the Person Pool automatically propagate to BonnData Contributors, CARARE `<actors>`/`<contacts>`, and generated `README.txt`/`README.md` templates.
3. **Compulsory BonnData Root README Generator:** Always generate and upload a plain-text `README.txt` (with verified File-DOIs, MD5/SHA-256, and DAP 1–5) alongside the central BagIt package.
