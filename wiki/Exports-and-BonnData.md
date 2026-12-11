# Exports, Checksums, Reports & Repository Extensions (BonnData Template)

Step 6 (**Archival Package**) and the top toolbar turn your project metadata into archival-grade outputs.

---

## 1. Live XML Split-Screen Preview (`LiveXmlPreview.vue`)

- Toggleable side-by-side split-screen panel with resizable width (persisted in `hermes_xml_panel_width`).
- Uses a debounced refresh (`600 ms`) that runs **only while the preview is open**, keeping typing fast even with 30–100+ records.
- Shows live record counts, syntax-highlighted CARARE 2.0.6 XML, and quick section navigation.

---

## 2. Export Formats

| Output | Description | Implementation |
| :--- | :--- | :--- |
| **Combined CARARE 2.0.6 XML** | Single `<carareWrap>` XML file containing Collection, all Heritage Assets, all Digital Resources, and all Activities | `src/App.vue` (`buildXml`) |
| **Split Single-Record XML ZIP** | ZIP archive with one standalone `CARARE_<ID>.xml` file per record for aggregators requiring per-entity ingest | `src/App.vue` (JSZip) |
| **BagIt Archive (RFC 8493) ZIP** | Standard archival package including `bagit.txt`, `bag-info.txt`, `manifest-sha256.txt`, `tagmanifest-sha256.txt`, and CARARE metadata | `src/App.vue` + Rust `generate_bag_hashes` (`src-tauri/src/main.rs`) |
| **Scholarly PDF & Markdown Report** | Print-ready, structured project report (Collection overview, Heritage Assets, Master & Derivative 3D resources, Activities, and full 5-dimension DAP) with internal jump links & pagination | `src/utils/markdownReportGenerator.js` (jsPDF) |
| **BonnData / Dataverse Export (Optional Extension)** | Disabled by default (toggle in **API Settings 🔑**). Direct API upload or JSON download mapped to Dataverse Citation & Geospatial metadata blocks — serves as a **reference template** for other repositories | `src/utils/bonndataExporter.js`, `src/components/BonnDataExportModal.vue` |
| **JSON Templates (Single / Module / All)** | Export and import reusable field or record templates across team members (`hermes-templates-v1`) | `src/App.vue` + CRUD template modals |

---

## 3. Optional Repository Extension: BonnData / Dataverse (Reference Template)

> **Important for external users & developers:** The BonnData integration is an **optional institutional extension** created for the University of Bonn / BCDH (`bonndata.uni-bonn.de`). It is **disabled by default** so external users see a clean, repository-neutral export sidebar. To enable it, open **API Settings (🔑)** and toggle **BonnData / Dataverse Export** on (`hermes_api_credentials.bonnDataExportEnabled`).

Because all transformation logic is cleanly isolated in `src/utils/bonndataExporter.js` (`buildBonnDataJson`) and `src/components/BonnDataExportModal.vue`, it is explicitly designed as a **template / blueprint** for connecting HERMES to:
- **Other Dataverse installations** (often only `baseUrl` needs to be changed), or
- **Other research data repositories** such as Zenodo, RADAR, ARCHE, IANUS, or DaSCH (by adapting `buildBonnDataJson` to the target JSON schema).

### Field-by-Field Mapping: CARARE 2.0.6 → BonnData / Dataverse

> **Worked Examples & Ready-to-Use Templates (Synagogue of Ostia Antica):**
> - **BonnData / Dataverse:** [`BonnData-Mapping-Ostia-Synagogue.md`](BonnData-Mapping-Ostia-Synagogue.md) + Dataverse Native API JSON template [`samples/bonndata_ostia_synagogue_template.json`](../samples/bonndata_ostia_synagogue_template.json)
> - **Zenodo (InvenioRDM):** [`Zenodo-Mapping-Ostia-Synagogue.md`](Zenodo-Mapping-Ostia-Synagogue.md) (live-verified against Zenodo Deposition API v1 / InvenioRDM)

| BonnData / Dataverse Field | CARARE 2.0.6 Source in HERMES | Mapping Rule & Normalization |
| :--- | :--- | :--- |
| `metadataLanguage` | Selection in **BonnData Export Modal** (checked against target collection) | Top-level Dataverse API field (e.g., `"en"` for `3D`, `"en"` or `"de-DE"` for `bcdh`). |
| `title` | `collectionInformation.title` → fallback `digitalResource` / `heritageAsset` `appellation.name` | Preferred primary title (`preferred="true"`). |
| `alternativeTitle` | Additional titles from `collectionInformation.title` & `heritageAsset.appellation.name` | Deduplicated against `title`; per-file `digitalResource` derivative titles are excluded. |
| `alternativeURL` | `digitalResource.isShownAt` (fallback `link`) | First valid `http(s)://` URL (e.g., museum catalog permalink). |
| `otherId` | `heritageAsset.appellation.id`, `repositoryLocation.inventoryNumber`, `dcRelation` (e.g., Arachne) | External object/catalog IDs only; internal CARARE record IDs of DigitalResources/Activities are omitted. |
| `author` | Persons from `collection.contacts`, `activity.actors`, `digitalResource.actors` | Name, affiliation, and auto-detected identifier scheme (`ORCID`, `GND`, `ROR` without URL prefix). Historical creators from `heritageAsset.actors` are excluded. |
| `datasetContact` & `depositor` | `collection.contacts`, `digitalResource/heritageAsset.recordInformation.creation.contacts` | Name, organization, and email (required on BonnData; missing email triggers a warning in the modal). First contact name is also mapped to `depositor`. |
| `dsDescription` | `heritageAsset.characters.description` (fallback `collection.statement`) + concise DAP reference | Concise object description plus a clean reference to the full 5-dimension DAP (aggregated across all activities) in the accompanying CARARE XML / BagIt package. |
| `subject` | Constant (Dataverse controlled vocabulary) | `Arts and Humanities` |
| `freeKeyword` | `collection.keywords`, `heritageAsset.keywords`, `materials`, `monumentType` (without URI) | Plain terms without raw URLs; terms promoted to controlled `keyword` entries are deduplicated. |
| `keyword` | Controlled terms with `termUID` or embedded `(https://...)` URI | Cleanly split into `keywordValue`, `keywordVocabulary` (HECTOR, Getty AAT, Wikidata, GND, PeriodO, Pleiades, GeoNames), and validated `http(s)://` `keywordVocabularyURI`. |
| `topicClassification` | `heritageAssetType` (URI), `temporal.dateRangeQualifier` (PeriodO / HECTOR Epochs), `activity.methods` (HECTOR 3D) | Populates `topicClassKey`, `topicClassValue`, `topicClassVocab`, and `topicClassVocabURI` from validated authority URIs. |
| `publication` | `heritageAsset.references` | Citation, relation type (`References` or `IsReferencedBy`), auto-parsed DOI or ISBN and `publicationURL`. |
| `language` | `collection.recordInformation.language` / default metadata language | ISO code (string or array) → Dataverse vocabulary (`de` → `German`, `en` → `English`, etc.). |
| `producer` | `collection.recordInformation.source` + `dcRelation` URL | Populates `producerName` and (if present) `producerURL`; affiliation/abbreviation supported in the exporter template. |
| `distributor` | `digitalResource.publicationStatement.publisher` | Populates `distributorName`; affiliation/abbreviation/URL supported in the exporter template. |
| `grantNumber` | `collection.funding` / `collection.grantNumber` | Funding agency (`grantNumberAgency`, e.g., DFG – NFDI4Objects) and identifier (`grantNumberValue`, e.g., `501836407`). |
| `contributor` | Institutional contacts & remaining actors from Collection, Activity & DigitalResource | Persons already listed under `author` are never duplicated; institutional contacts (e.g., museums, centers) are cleanly recorded as contributors. |
| `productionDate` / `dateOfDeposit` / `dateOfCollection` / `timePeriodCovered` | `collection.creation.date`, `activity.temporal`, `heritageAsset.temporal` | Normalized to Dataverse ISO date format (`YYYY`, `YYYY-MM`, or `YYYY-MM-DD`; 3-digit CE years padded to `0320`). *Note:* Dataverse does not support BCE dates in `timePeriodCovered` — ancient periods are mapped via `topicClassification` (PeriodO / HECTOR Epochs). |
| `kindOfData` & `software` | `digitalResource` (`3d-model`) & `activity.consistsOf.software` | Automatically splits software name and version (e.g., `Artec Studio` + `19`). |
| `series` | `collectionInformation.title` & `collectionInformation.id` | Links an object dataset to its parent collection. |
| `originOfSources` / `characteristicOfSources` / `accessToSources` | `heritageAsset.provenance`, `repositoryLocation`, `heritageAssetType`, `materials`, `isShownAt` | Human-readable summary with embedded material/type URLs stripped. |
| `notesText` | Project statistics | Summary of included Heritage Assets, 3D Resources, and Activities (CARARE 2.0.6). |
| `geospatial.geographicCoverage` & `geographicBoundingBox` | `heritageAsset.spatial` (fallback `collection/activity.spatial`) | Prefers object-level provenance; maps 45+ ISO country codes (including Mediterranean & Near Eastern archaeology) to Dataverse controlled names. Emits point coordinates as `geographicBoundingBox` only when a single location is present (lat/lon bounds validated). |
| `datasetVersion.license` | Explicit mandatory choice in **BonnData Export Modal** (pre-filled only when a recognized CC license is set) | Because BonnData/Dataverse applies **one license to the entire dataset**, HERMES explicitly requires selecting the overall dataset license (`CC BY 4.0`, `CC BY-SA 4.0`, `CC BY-NC 4.0`, `CC BY-NC-SA 4.0`, `CC BY-ND 4.0`, `CC BY-NC-ND 4.0`, `CC0 1.0`) and warns automatically on mixed licenses, license downgrades, or `Restricted access`. |

### Recommended Dataverse Folder Structure (`directoryLabel`, manual or via File Metadata API)

- `01_3D_Models/` — High-Poly master mesh, Low-Poly derivative, Game-Ready `.glb`
- `02_Texture_Images/` — Photogrammetry / texture image dataset
- `03_Documentation/` — Complete unpacked RFC 8493 BagIt folder (`CARARE_*_BagIt/`) + optional single `.tar.gz` BagIt archive

---

## 4. Native Rust SHA-256 Streaming (Desktop Mode)

When hashing large 3D project folders (multi-gigabyte `.obj`, `.ply`, `.e57`, and RAW photo directories) in the Windows desktop app:

- The frontend invokes the async Tauri command `generate_bag_hashes(base_dir)` in `src-tauri/src/main.rs`.
- Rust walks the directory with `walkdir`, streams files in `4 MiB` chunks via `tokio::fs::File` and `sha2::Sha256`, normalizes relative paths to forward slashes for RFC 8493 manifests, and emits live `hash-progress` events back to the Vue UI.
- In browser mode, HERMES falls back seamlessly to Web Crypto (`crypto.subtle.digest("SHA-256", ...)`).

---

## 5. Importing Existing CARARE XML & BagIt Packages

Click **Load CARARE File** in the top header to import either:
- A standalone CARARE 2.0.6 `.xml` file, or
- A BagIt `.zip` archive (HERMES automatically locates the CARARE XML inside the archive).

Parsing is handled by `src/utils/carareXmlParser.js`, which reconstructs all four modules, cross-links Master/Derivative resources and relations, and populates the form lists cleanly.
