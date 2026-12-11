# HERMES (CARARE 2.0.6) → Zenodo (InvenioRDM) Mapping Example: Synagogue of Ostia Antica

This reference document documents the exact field-by-field mapping implemented in [`src/utils/zenodoExporter.js`](../src/utils/zenodoExporter.js) (`buildZenodoMetadataPayload`) and verified live against the **Zenodo Deposition API v1 / InvenioRDM** using the **Synagogue of Ostia Antica** 3D documentation dataset (`metadataLanguage: "en"`).

* **Companion BonnData Mapping:** [`BonnData-Mapping-Ostia-Synagogue.md`](BonnData-Mapping-Ostia-Synagogue.md)
* **General Exports & Plugins Guide:** [`Exports-and-BonnData.md`](Exports-and-BonnData.md)

---

## 1. Core Basic Information (`metadata`)

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | Zenodo API v1 / InvenioRDM Field | Mapped Output on Zenodo |
| :--- | :--- | :--- | :--- |
| Constant (3D dataset archive) | — | `upload_type` → `resource_type` | `"dataset"` (`Dataset`) |
| `collectionInformation.title` *(filtered by `metadataLanguage`)* | `3D Documentation of the Synagogue of Ostia Antica` (`@en`) | `title` | `"3D Documentation of the Synagogue of Ostia Antica"` |
| Current export date | `2026-12-11` | `publication_date` | `"2026-12-11"` (ISO `YYYY-MM-DD`) |
| Pre-reserved DOI flag | Enabled during draft creation | `prereserve_doi` | `true` → Zenodo reserves `10.5281/zenodo.<id>` before upload (written into `README.txt` & CARARE XML) |
| `activity.actors` (operational roles: *Surveyor*, *Data Processing*, *Author*) | Matthias Lang, Philippe Pathé, Sabine Feist (with ORCIDs & affiliations) | `creators` | Formatted as `Family, Given` (`"Lang, Matthias"`, `"Pathé, Philippe"`, `"Feist, Sabine"`) so InvenioRDM splits `family_name` & `given_name` cleanly, with `orcid` and `affiliation` |
| `collection.statement` + `heritageAsset.description` + BagIt package list + `rights.copyrightCreditLine` | Overview, monument description, `README.txt` + `CARARE_Ostia_Synagogue_BagIt_1of1.tar.gz`, CC BY-NC-SA 4.0 credit line | `description` | Clean HTML block (`<p>`, `<br>`, `<b>`, `<i>`, `<ul>`, `<li>`, `<code>`) strictly in `metadataLanguage` |
| `rights.accessRights` + `rights.licence` (or modal override) | Open Access · `CC BY-NC-SA 4.0` | `access_right` & `license` → `rights` | `access_right: "open"`, `license: "cc-by-nc-sa-4.0"` (mapped to SPDX `CC BY-NC-SA 4.0`) |

---

## 2. Recommended Information, Methodology & Funding

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | Zenodo API v1 / InvenioRDM Field | Mapped Output on Zenodo |
| :--- | :--- | :--- | :--- |
| `activity.actors` (leadership/dual roles) + institutional `collection.contacts` | Sabine Feist (*Project Leader*, dual role), Jan Rüggemeier (*Project Leader*), Parco Archeologico di Ostia Antica (*Hosting Institution*) | `contributors` | `Family, Given` + ORCID for persons (`type: "ProjectLeader"`), uninverted corporate name for institutions (`type: "HostingInstitution"`) |
| `collection.keywords` + `heritageAsset.keywords`, `heritageAssetType`, `materials`, `temporal` + `activity.methods` | `Ostia Antica`, `Synagogue`, `Roman Archaeology`, `Brick`, `Late Antiquity`, `Laserscanning (TLS)`, `Photogrammetry` + standard tags | `keywords` → `subjects` | Deduplicated subject list (`11` keywords incl. `CARARE 2.0.6`, `BagIt RFC 8493`, `3D Cultural Heritage`) |
| `metadataLanguage` | `en` | `language` → `languages` | ISO 639-3 `"eng"` (`English`; `de` → `"deu"`, `it` → `"ita"`, `fr` → `"fra"`, `es` → `"spa"`) |
| `activity.startDate` / `endDate` (or `activity.temporal`) | `2023-09-10` to `2023-09-15` | `dates` | `[{ start: "2023-09-10", end: "2023-09-15", type: "Collected", description: "Terrestrial Laser Scanning & Photogrammetry" }]` |
| `collectionForm.version` (default `"1.0.0"`) | `1.0.0` | `version` | `"1.0.0"` |
| `digitalResource.publicationStatement.publisher` (fallback `collection.recordInformation.source`) | `Bonn Center for Digital Humanities (BCDH), University of Bonn` | `imprint_publisher` → `publisher` | `"Bonn Center for Digital Humanities (BCDH), University of Bonn"` |
| `activity.methods`, `activity.consistsOf` (equipment, software), `activity.paradata` (DAP-1..5) | TLS + Photogrammetry, Faro Focus S350, Nikon Z8, FARO SCENE 2023, Agisoft Metashape 2.1, 5-dim DAP | `method` → `additional_descriptions` (`type: "methods"`) | Structured HTML block with **Capture & Documentation Methods**, **Hardware / Sensors**, **Processing Software**, and **Digital Authenticity Profile (DAP)** |
| `rights.copyrightCreditLine` + `collection.funding` / `grantNumber` + HERMES version | Credit line + `DFG – NFDI4Objects — 441958489` + `HERMES v1.38.0` | `notes` → `additional_descriptions` (`type: "notes"`) | Concise attribution, funding reference, and HERMES / CARARE 2.0.6 / RFC 8493 BagIt provenance note |
| Optional Zenodo Community slug | e.g. `bcdh` | `communities` | `[{ identifier: "bcdh" }]` |

---

## 3. Related Works, Bibliography & Geospatial Locations

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | Zenodo API v1 / InvenioRDM Field | Mapped Output on Zenodo |
| :--- | :--- | :--- | :--- |
| `heritageAsset.references` (with DOI or URL — also importable via **📚 BibTeX Import**) | `Pathé – Lang – Feist 2026` (`10.14627/vdvmagazin-2026-5-3`, `IsSupplementTo`) | `related_identifiers` | `[{ identifier: "10.14627/vdvmagazin-2026-5-3", relation: "isSupplementTo", scheme: "doi" }]` |
| All `heritageAsset.references` (both DOI citations and plain bibliography) | `Pathé – Lang – Feist 2026` + `Floriani Squarciapino 1961, BdA 46, 326–337` | `references` | Full bibliography list (`Pathé – Lang – Feist 2026. https://doi.org/10.14627/vdvmagazin-2026-5-3` + `Floriani Squarciapino 1961, BdA 46, 326–337`) |
| `heritageAsset.spatial` *(fallback: Collection/Activity)* | `Synagogue of Ostia Antica, Ostia Antica, Lazio, Italy` · `41.7519, 12.2886` | `locations` | GeoJSON Point (`coordinates: [12.2886, 41.7519]`), `place`, and `description` |

---

## 4. Bucket File Upload & RFC 8493 BagIt Integrity

* **Upload Endpoint:** Direct Bucket Streaming `PUT <bucket_url>/<filename>` (supports up to **50 GB** per dataset on Zenodo).
* **MD5 Verification:** `verifyZenodoFilesAgainstLocal()` compares every uploaded file's remote MD5 checksum and byte size against the local RFC 8493 `.tar.gz` archive.
* **`fetch.txt` Resolution:** `buildZenodoFileDownloadUrl()` generates canonical `https://zenodo.org/records/<id>/files/<filename>?download=1` links for RFC 8493 Multi-Package BagIt `fetch.txt` manifests.
