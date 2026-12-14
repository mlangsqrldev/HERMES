# Changelog

Consolidated release history for **HERMES (Heritage Metadata Entry System)**.

---

## `v1.38.0` (2026-12-14) — Unified HECTOR v2.2 Facets, BibTeX Importer, Zenodo Mapping & Sequential Template Reset
- **Unified HECTOR v2.0–v2.2 Integration (`src/utils/hectorFacets.js`)**:
  - Migrated all vocabulary inputs (`HectorMonumentTypeInput`, `HectorMaterialInput`, `HectorKeywordInput`, `PeriodoAutocomplete`, `PersonAssignmentList`, `DigitalResource3DMetadata`, `ActivityCrud`, `hector3dVocab.js`) to the unified `hector` Skosmos endpoint (`https://vocabs.bcdh.uni-bonn.de/rest/v1/hector/search`) with `parent=` facet scoping.
  - Aligned with HECTOR v2.2: LVR Rhineland catch-all branches (`Geologie`, `Werkzeug und Gerät`, `Siedlung und Architektur`) cleaned up, `Chronologisches Raster` separated from `Epoche`, and 144 epochs enriched with iDAI.chronontology timespans.
- **Sequential Template Reset (`src/utils/templateHydration.js`)**:
  - Fixed stale-state bleed when loading multiple templates sequentially: `applyTemplate` now runs a full `resetForm(true)` and clears `isEditing`/`editIndex`, 3D metadata refs (`DigitalResource3DMetadata.vue`), and DAP dimension texts (`ActivityParadata.vue`) before hydrating the next template.
- **BibTeX Importer & Zenodo InvenioRDM Export**:
  - Added `.bib` BibTeX importer (`src/utils/bibtexParser.js`) in Heritage Asset references (supporting Citavi `DD.MM.YYYY` dates and braced author names) and expanded `DOI` column/label to `DOI / ISBN / ID`.
  - Upgraded `src/utils/zenodoExporter.js` with 19 live-verified InvenioRDM metadata fields, `Family, Given` creator formatting, dual `related_identifiers` + `references`, and documented mappings (`wiki/Zenodo-Mapping-Ostia-Synagogue.md`, `wiki/BonnData-Mapping-Ostia-Synagogue.md`).
- **QA & Console Fixes**:
  - Fixed `Steleon` → `Stele` typo (`termResolver.js`, `vocabHistory.js`), added missing `heritageAssetsCount` computed in `App.vue`, and widened `ActivityParadata.vue` `description` prop to `[String, Array]`.

---

## `v0.1.37` (2026-11-30) — Optional BonnData Extension Template, Security & Triple-Agent Audit Polish
- **Optional Repository Extension (`BonnData / Dataverse`)**:
  - Made the BonnData / Dataverse integration opt-in (`apiCredentials.bonnDataExportEnabled: false` by default, toggleable under **🔑 APIs**), keeping the export sidebar clean and repository-agnostic for external users.
  - Refactored `src/utils/bonndataExporter.js` with a centralized `BONNDATA_TEMPLATE_CONFIG` so institutions can use it directly as a template for other Dataverse instances or repositories (Zenodo, RADAR, ARCHE, IANUS, DaSCH).
- **Legal, Security & Mapper Hardening (Triple-Agent Audit Remediation)**:
  - **Dataset-level license prompt & strict mapping**: `BonnDataExportModal.vue` now requires explicit selection of the overall dataset license and target collection (no silent `CC BY 4.0` default or pre-selected `3D` collection) and displays high-contrast warnings for mixed licenses, license downgrades, `Restricted access`, and missing contact emails.
  - **Token security & resilient uploads**: Stores BonnData API tokens in `sessionStorage` by default (optional local opt-in + 🗑️ clear button), resets modal state cleanly on reopen, resumes partial file uploads without creating duplicate datasets, and adds `AbortController` timeouts.
  - **Mapper accuracy**: Added `topicClassification` (HECTOR / PeriodO / HECTOR Epochs / HECTOR 3D), `distributor`, `grantNumber`, ISBN & `IsReferencedBy` publication parsing, institutional `contributor` separation without author duplication, 45+ mapped countries (including Mediterranean & Near Eastern archaeology), strict URI & lat/lon validation, and unambiguous `geospatial` bounding boxes.
- **CARARE 2.0.6 XSD & DAP Consistency**:
  - Removed all synthetic `http://hector.org/vocab/dap/` URIs, enforced CARARE 2.0.6 `maxOccurs="1"` merging on `conditionAssessment`/`hasGeneralPurpose`/`hadSpecificPurpose`, and unified multilingual DE/EN `DAP-1` / `DAP-5` `<assessments>` titles.
- **Documentation & Tests**:
  - Added bilingual **Section 15 (Repository Extension: BonnData / Dataverse — Template & Field-by-Field Mapping)** to `public/manual.html` and `wiki/Exports-and-BonnData.md`, removed the outdated § 08 duplicate table, and expanded `tests/bonndataExporter.test.js` (30/30 tests passing).

---

## `v0.1.36` (2026-11-26) — Triple-Agent Quality, XSD Conformance & Security Release
- **Strict CARARE 2.0.6 XSD Conformance (0 Validation Errors)**:
  - Enforced strict XSD child-element and attribute whitelists in the XML serializer (`App.vue`), fixing illegal attributes on `<keywords>`/`<materials>`/`<methods>`/`<techniques>`, dropping invalid `<contacts><type>`, `<activity><rights>`, `<activity><isSuccessorOf>`, `<digitalResource><wasDigitizedBy>`, `<collectionInformation><recordInformation>`, and `<quickpoint><uri>`, and enforcing `maxOccurs="1"` on `<activity><spatial>`.
  - Migrated misplaced `<spatialReferenceSystem>` into `<geometry>` and `<periodName>` out of `<timeSpan>` into `<temporal>`.
  - Regenerated `samples/giza_pyramid_carare_2.0.6.xml` and cleaned `public/CARARE_Demo_Collection_3D_Master_and_Derivatives.xml` — both pass official `carare-v2.0.6.xsd` validation with **0 errors**.
  - Stopped fabricating dummy `<link>https://carare.eu/resource</link>`, hardcoded dates/licences on import, and forcing `colId` into `isPartOf`.
- **Critical Bug & Data-Loss Remediation**:
  - Fixed `autoMatchRelations` argument mismatch crash in Step 5 (`relationsHelper.js`, `RelationsGraphEditor.vue`).
  - Fixed **Cancel** buttons in `HeritageAssetIdentificationCrud.vue` and `CollectionInformationCrud.vue` that previously deleted saved records; added confirmation prompts for destructive deletions and fixed `editIndex` shifting & stale form bleed across all 4 CRUDs.
  - Fixed `exportSingleCarareXmlsZip` (strict per-asset filtering + filename deduplication) and `getBonnDataRawSections()` (correct section keys for BonnData XML/Markdown uploads).
  - Fixed `bonndataExporter.js` (excluded historical creators from modern authors, fixed `[object Object]` publications, added `CC BY-ND` / `CC BY-NC-ND`, country vocabulary mapping, and geospatial extraction).
  - Fixed sidebar workflow progress (`N/6` instead of `N/5`), sidebar sub-entry IDs, global `Ctrl+S` shortcut, `beforeunload` unsaved-session guard, and BagIt `tagmanifest-sha256.txt` (`manifest-sha256.txt` hash included).
  - Fixed Tailwind v4 + DaisyUI v5 Dark Mode (`@custom-variant dark` + `[data-theme="business"]`), modal scrolling in `OrganizationPickerModal.vue`, 3D dropzone bubbling, and exposed **"Save & Next"** on Heritage Assets.
- **UI & Design System Unification**:
  - Standardized DaisyUI theme radii (`--radius-box: 0.75rem`, `--radius-field: 0.5rem`, `--radius-selector: 0.5rem`) and unified all form boxes across Steps 1–5 to consistent `rounded-xl`, `bg-base-100`, and `1px border-base-300` (removing grey inner form wrappers and mixed `rounded-box`/`rounded-2xl` corners).
  - Made all 4 sticky Save action bars uniformly rounded on all 4 corners (`rounded-xl border border-base-300`).
  - Removed all inline relation panels and *Expertenansicht* collapses from Steps 1–4; all linking (including Collection `dcRelation` external references) now lives exclusively at the bottom in Step 5 (`RelationsGraphEditor.vue`).
- **Security Hardening**:
  - Eliminated XSS sinks in `LiveXmlPreview.vue` and `SpatialMapPicker.vue`.
  - Restricted `openExternalUrl()` to `https:`, `http:`, and `mailto:`.
  - Replaced unrestricted `fs:scope: ["**"]` / `fs:read-all` / `fs:write-all` with dialog-scoped permissions, enabled a strict Tauri Content Security Policy (CSP), and hardened Rust `generate_bag_hashes` directory/error handling.

---

## `v0.1.35` (2026-11-26) — Strict Collection `dcRelation`, Code Cleanup & Full Wiki
- **Strict CARARE 2.0.6 Collection Relations**: Enforced `<dcRelation>` as the sole relation element on `<collectionInformation>` across `CollectionDcRelations.vue`, `relationsHelper.js`, `carareXmlParser.js`, and the XML serializer XSD guard in `App.vue` (preventing illegal `<hasPart>` / `<isPartOf>` / `<wasDigitizedBy>` tags on Collection).
- **Repository Cleanup & Internationalization**: Removed 40+ unused legacy assets/scripts and the third-party `CARARE/` reference folder, standardized all repository filenames and code comments to English (`src/assets/tooltips_translations.json`, `samples/giza_pyramid_carare_2.0.6.xml`, `public/CARARE_Demo_Collection_3D_Master_and_Derivatives.xml`), reducing the packaged binary size.
- **GitHub Wiki & Cross-Platform Build Guide**: Published the 12-page HERMES Wiki (including Linux, macOS, Windows, and Rust-free Web build instructions), BCDH branding, and NFDI4Objects / DFG funding attribution.

---

## `v0.1.34` (2026-11-25) — Two-List Relations UI, Simplified Rights & Clean Start
- **Relations & Assignment UI (`RelationsGraphEditor.vue`)**: Streamlined into a clean Two-List layout — (1) Object Hierarchy (`partOf` dropdown per Heritage Asset) and (2) Full-width Digital Resource rows with stacked selectors for Heritage Asset (`isRepresentationOf`), Master (`isDerivativeOf`), and **per-resource Activity** (`hasCreated`).
- **Consistency Check (`relationsHelper.js`)**: `analyzeRelationsHealth` accounts for `partOf` and `replicaOf` links alongside `hasRepresentation` and `wasDigitizedBy`.
- **Simplified Global Rights (`RightsSettingsModal.vue`)**: Focused on 3 core fields (License, Access Rights, Rights Holder / Credit Line) with presets; rarely used fields moved under *Advanced global fields*.
- **Clean Empty Start**: Removed silent auto-restoration of stale `hermes_session_draft_v1` drafts and removed cluttered "Recently used" chip bars.
- **Repository Separation**: Separated `repositoryLocation` (physical repository of a Heritage Asset) from `collectionInstitution` (Collection data provider), keeping optional 1-click *"Adopt from collection"*.
- **EPSG & 3D Fixes**: Migrated EPSG lookup to `spatialreference.org` with offline fallback; fixed Point Cloud formatting and English labels.
- **Dropdown & Modal Hardening**: Fixed `blurActiveElement()` language-badge `TypeError`, widened language dropdowns (`w-36`, `z-[60]`), fixed Spatial/Temporal modal opening, responsive 2-column contact editor, and `getAppStore()` browser fallback.
- **Sample Dataset**: Added `samples/giza_pyramid_carare_2.0.6.xml` (10 hierarchical Heritage Assets, 20 Digital Resources, 1 Activity) with roundtrip test coverage.
- **Code Review & Wiki (2026-11-26)**: Removed 30+ unused legacy/mock/asset files (~2.6 MB), standardized all code comments across `src/` and `src-tauri/` to English, and established the structured `wiki/` documentation.

---

## `v0.1.33` (2026-11-24) — Central Relations Step & Manual Redesign
- **Step 5 Relations**: Moved complex relation management out of Modules 1–4 into a dedicated Step 5 before Archival Package export; added `RelationsPanelCollapse.vue` to collapse inline `*DcRelations` panels with a direct jump link and expandable expert view.
- **Bilingual Manual Redesign (`public/manual.html`)**: Full editorial redesign (14 sections, 3 inline SVG architecture/relations diagrams, live search, light/dark themes, CJK font stack ready for Japanese localization).
- **CARARE Bibliographic References**: Confirmed 100% XSD conformance against `carare-v2.0.6.xsd` and added sequential `REF-N` fallback IDs when DOI is omitted.

---

## `v0.1.32` (2026-11-20 → 2026-11-24) — UX Overhaul, BonnData & Practice-Test Bugfixes
- **3D Scaling & Georeferencing**, Save-All workflow, and **BonnData / Dataverse** collection picker (`BonnDataExportModal.vue`, `bonndataExporter.js`).
- **Practice-Test Bugfixes (2026-11-24)**:
  - Fixed `LanguageBadgePicker.vue` DaisyUI v5 / Tailwind v4 `.dropdown-content.flex` click-trap affecting IPTC & DAP controls; routed `IPTC ↗` / `HECTOR ↗` through Tauri `openExternalUrl`.
  - Separated Organizations from Persons (`isOrganizationEntity()`) and added GND-normalized duplicate detection in `OrganizationPickerModal.vue`.
  - Replaced unresponsive `<datalist>` contact role input with a native `<select>` + custom option for Windows WebView2.
  - Guarded all `localStorage` writes (`safeSetStorage`), fixed `cloneAsWebDerivative` `format` array type, debounced Live XML only while open (`600 ms`), enlarged & made all template modals searchable/scrollable, and added 1-click **Pool Backup / Restore (JSON)**.

---

## `v0.1.31` (2026-11-17) — HECTOR 3D/IPTC, CARARE Cleanup & Scholarly PDF Report
- Added HECTOR 3D & IPTC AI toggle controls in `ActivityCrud.vue`.
- Enhanced CARARE XML cleanup, 3D state reset, and scholarly PDF report generator (`markdownReportGenerator.js`, `tests/pdfReport.test.js`).

---

## `v0.1.30` (2026-11-17) — Senior IT Audit Fixes
- Improved template modal ergonomics, global rights inheritance, and workflow step counters.

---

## `v0.1.11` – `v0.1.29` (2026) — DAP, Authority APIs & Live XML
- Introduced the 5-dimension **Digital Authenticity Profile (DAP)** serialized as CARARE `<consistsOf>` blocks.
- Integrated live HECTOR SKOSMOS, GND (lobid), ORCID, PeriodO, Pleiades, GeoNames, and Leaflet map pickers.
- Added resizable Live XML Split-Screen Inspector, native Rust SHA-256 BagIt hashing (`generate_bag_hashes`), and embedded desktop manual window (`open_manual_window`).

---

## `v0.1.5` – `v0.1.6` (Early Releases)
- Core 4-pillar CARARE 2.0.6 CRUD forms (Collection, Heritage Asset, Digital Resource, Activity), bilingual DE/EN interface, and initial BagIt / CARARE XML export.
