# HERMES (CARARE 2.0.6) → BonnData / Dataverse Mapping Example: Synagogue of Ostia Antica

This reference document illustrates the exact field-by-field transformation performed by [`src/utils/bonndataExporter.js`](../src/utils/bonndataExporter.js) (`buildBonnDataJson`) using the **Synagogue of Ostia Antica** 3D documentation project as a concrete worked example (exported with `metadataLanguage: "en"`, matching the BonnData `3D` collection policy).

* **Ready-to-Use Dataverse Native API JSON Template:** [`samples/bonndata_ostia_synagogue_template.json`](../samples/bonndata_ostia_synagogue_template.json)
* **General BonnData & Export Guide:** [`Exports-and-BonnData.md`](Exports-and-BonnData.md)

---

## 1. Dataset Header, Language & License

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | BonnData / Dataverse Field | Mapped Output in Dataverse JSON |
| :--- | :--- | :--- | :--- |
| Export modal language selector | `en` *(validated against target collection)* | `metadataLanguage` *(top-level)* | `"en"` *(strict single-language filtering: German/Italian variants are excluded from English fields)* |
| `rights` + mandatory modal selection | `CC BY-NC-SA 4.0` | `datasetVersion.license` | `{ "name": "CC BY-NC-SA 4.0", "uri": "http://creativecommons.org/licenses/by-nc-sa/4.0" }` *(single dataset-wide license; automatic warning on mixed licenses or downgrades)* |

---

## 2. Citation Metadata Block (`metadataBlocks.citation.fields`)

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | BonnData / Dataverse Field | Mapped Output in Dataverse JSON |
| :--- | :--- | :--- | :--- |
| `collectionInformation.title` *(filtered by `metadataLanguage`)* | `3D Documentation of the Synagogue of Ostia Antica` (`@en`) | `title` | `"3D Documentation of the Synagogue of Ostia Antica"` |
| Additional titles in the same language (`collection.title`, `heritageAsset.appellation.name`) | `Synagogue of Ostia Antica` (`@en`) *(non-English titles filtered out)* | `alternativeTitle` | `["Synagogue of Ostia Antica"]` |
| `digitalResource.isShownAt` (fallback `link`) | Catalog / 3D viewer permalink (if set) | `alternativeURL` | First valid `http(s)://` URL |
| `heritageAsset.appellation.id`, `inventoryNumber`, `dcRelation` | `Ostia_Synagogue` | `otherId` | `otherIdAgency: "HERMES / CARARE"`, `otherIdValue: "Ostia_Synagogue"` *(internal DigitalResource/Activity IDs omitted)* |
| `activity.actors` (operational roles: *Surveyor*, *Data Processing*, *Author*) | Matthias Lang (`0000-0003-3047-2722`), Philippe Pathé (`0009-0007-2582-964X`), Sabine Feist (`0000-0002-7968-1501`) | `author` | `authorName` (`"Lang, Matthias"`, `"Pathé, Philippe"`, `"Feist, Sabine"`), `authorAffiliation`, `authorIdentifierScheme: "ORCID"`, `authorIdentifier` *(historical creators in `heritageAsset.actors` are excluded)* |
| `activity.actors` (project leadership / contact roles) + institutional contacts | Sabine Feist (`Projektleitung`, dual role), Jan Rüggemeier (`Projektleitung`, `0000-0003-3506-3207`) | `contributor` | `contributorType: "Project Leader"` (`"Feist, Sabine"`, `"Rüggemeier, Jan"`) |
| `collection.contacts` | Matthias Lang (`matthias.lang@uni-bonn.de`, BCDH) | `datasetContact` & `depositor` | `datasetContactName`, `datasetContactAffiliation`, `datasetContactEmail`; first contact also populates `depositor` |
| `collection.statement` + `heritageAsset.description` + DAP summary + BagIt folder tree + `rights.copyrightCreditLine` | English overview, monument description, 5-dimension DAP, 5 BagIt packages, CC BY-NC-SA 4.0 credit line | `dsDescription` | Single Dataverse-safe HTML block (`<p>`, `<br>`, `<b>`, `<i>`, `<ul>`, `<li>`, `<code>` — see Section 4 below) |
| Constant (Dataverse controlled vocabulary) + DFG selection in modal | `Arts and Humanities` + DFG `111-04` | `subject` & `subjectRefinement` | `subject: ["Arts and Humanities"]` + `Classical, Roman, Christian and Islamic Archaeology [111-04]` (`dfgfo2024`, `https://w3id.org/dfgfo/2024/111-04`) |
| Controlled terms with `termUID` (`materials`, `keywords`) | `Brick` (`.../hector_heritage_assets/concept_ae24045d`) | `keyword` | `keywordValue: "Brick"`, `keywordVocabulary: "HECTOR"`, `keywordVocabularyURI: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ae24045d"` |
| Plain keywords / materials without URI | `Ostia Antica`, `3D Laser Scanning`, `Photogrammetry` | `freeKeyword` | Plain terms without raw URLs (deduplicated against controlled `keyword` entries) |
| `heritageAssetType` (URI), `temporal` (PeriodO / HECTOR Epochs), `activity.methods` (HECTOR 3D) | `Synagogue` (HECTOR), `laser scanning` (HECTOR) | `topicClassification` | `topicClassValue`, `topicClassVocab: "HECTOR"`, `topicClassVocabURI` |
| `heritageAsset.references` (with DOI/ISBN/URL or explicit relation) | `Pathé – Lang – Feist 2026` (`10.14627/vdvmagazin-2026-5-3`, `IsSupplementTo`) | `publication` | `publicationCitation`, `publicationRelationType: "IsSupplementTo"`, `publicationIDType: "doi"`, `publicationIDNumber: "10.14627/vdvmagazin-2026-5-3"`, `publicationURL` |
| `heritageAsset.references` (general background bibliography without DOI/URL) | `Floriani Squarciapino 1961, BdA 46, 326–337` | `otherReferences` | `["Floriani Squarciapino 1961, BdA 46, 326–337"]` |
| `collection.recordInformation.language` | `en` | `language` | `["English"]` |
| `collection.recordInformation.source` | `Bonn Center for Digital Humanities (BCDH), University of Bonn` | `producer` | `producerName` (+ `producerURL` if present) |
| `digitalResource.publicationStatement.publisher` | `University of Bonn / BonnData` | `distributor` | `distributorName` |
| `collection.funding` / `grantNumber` | `DFG – NFDI4Objects`, `441958489` | `grantNumber` | `grantNumberAgency: "DFG – NFDI4Objects"`, `grantNumberValue: "441958489"` |
| `collection.creation.date`, `activity.temporal`, `heritageAsset.temporal` | `2026-11-26` *(BCE dates omitted from Dataverse date fields and mapped via `topicClassification`)* | `productionDate`, `dateOfDeposit`, `dateOfCollection`, `timePeriodCovered` | ISO dates (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`; 3-digit CE years zero-padded e.g. `0320`) |
| `digitalResource` (`3d-model`) & `activity.consistsOf.software` | `3D Model`, `FARO SCENE 2023`, `Agisoft Metashape 2.1` | `kindOfData` & `software` | `kindOfData: ["3D Model"]`; `softwareName` + `softwareVersion` split automatically |
| `collectionInformation.title` & `id` | `Ostia_Synagogue_2023` | `series` | `seriesName` + `seriesInformation` |
| `heritageAsset.provenance`, `repositoryLocation`, `materials` | `Ostia Antica, Parco Archeologico di Ostia Antica` | `originOfSources`, `characteristicOfSources`, `accessToSources` | Clean human-readable summary with embedded URIs stripped |
| HERMES project counts | Assets, 3D resources, activities | `notesText` | Compact CARARE 2.0.6 project statistics |

---

## 3. Geospatial Metadata Block (`metadataBlocks.geospatial.fields`)

| HERMES / CARARE 2.0.6 Source | Ostia Synagogue Input | BonnData / Dataverse Field | Mapped Output in Dataverse JSON |
| :--- | :--- | :--- | :--- |
| `heritageAsset.spatial` *(fallback: Collection/Activity)* | `IT`, `Lazio`, `Ostia Antica` | `geographicCoverage` | `country: "Italy"` *(ISO normalized to Dataverse controlled country list)*, `state: "Lazio"`, `city: "Ostia Antica"` |
| `heritageAsset.spatial.geometry` (WGS 84) | `41.7519° N, 12.2886° E` | `geographicBoundingBox` | `westLongitude: "12.2886"`, `eastLongitude: "12.2886"`, `northLatitude: "41.7519"`, `southLatitude: "41.7519"` |
| `digitalResource.extent` / `formatDetails` (`EPSG:32633`) | `EPSG:32633` | `CoordinateReferenceSystem` | `CoordinateReferenceSystemCodeSpace: "EPSG"`, `CoordinateReferenceSystemCode: "32633"` |

---

## 4. Dataverse-Safe HTML Formatting for `dsDescription`

Dataverse renders `dsDescriptionValue` through Jsoup's `Safelist.basic()`, which supports `<p>`, `<br>`, `<b>`, `<i>`, `<ul>`, `<li>`, `<code>`, and `<a href="...">`. HERMES automatically emits a single structured HTML block (also included in [`samples/bonndata_ostia_synagogue_template.json`](../samples/bonndata_ostia_synagogue_template.json)):

```html
<p><b>Overview</b><br>High-resolution terrestrial laser scanning (TLS) and photogrammetric 3D documentation of the ancient Synagogue of Ostia Antica (Lazio, Italy), authored in CARARE 2.0.6 with HERMES and archived as an RFC 8493 Multi-Package BagIt dataset.</p>
<p><b>Synagogue of Ostia Antica</b><br>Late antique Roman synagogue complex located outside the Porta Marina of Ostia Antica, featuring brick-faced opus vittatum and opus latericium masonry, a main prayer hall with aedicula (Torah shrine), triclinium, and adjacent service rooms.</p>
<p><b>Documentation &amp; Paradata</b><br>Complete paradata and the 5-dimension Digital Authenticity Profile (DAP) are provided in the accompanying CARARE 2.0.6 XML / RFC 8493 BagIt documentation package.</p>
<p><b>Dataset Structure (RFC 8493 Multi-Package BagIt, 5 packages + root README.txt)</b></p>
<ul>
  <li><code>README.txt</code> — Dataset overview &amp; package inventory</li>
  <li><code>01_3D_Models/</code> — High-resolution master mesh &amp; textured derivative 3D models</li>
  <li><code>02_TLS_Pointcloud/</code> — Georeferenced terrestrial laser scanning point clouds (E57)</li>
  <li><code>03_Photogrammetry_Images/</code> — Calibrated photogrammetry image set</li>
  <li><code>04_Geodetic_Survey/</code> — Control points, total station survey &amp; georeferencing log</li>
  <li><code>05_Documentation/</code> — Central RFC 8493 BagIt package with CARARE 2.0.6 XML, SHA-256/SHA-512 manifests &amp; PDF report</li>
</ul>
<p><b>Mandatory Attribution &amp; Copyright Notice (CC BY-NC-SA 4.0)</b><br><i>© Bonn Center for Digital Humanities (BCDH), University of Bonn / Parco Archeologico di Ostia Antica. Licensed under CC BY-NC-SA 4.0.</i></p>
```
