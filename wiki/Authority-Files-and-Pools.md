# Authority Files, Controlled Vocabularies & Central Pools

HERMES integrates live cultural-heritage authority services with resilient offline fallbacks and local reusable entity pools.

---

## 1. Controlled Vocabularies & Authority APIs

| Domain | Service / Vocabulary | Component / Utility | Offline Fallback |
| :--- | :--- | :--- | :--- |
| **Monument Types, Materials, Keywords, Agents, 3D Methods** | Unified HECTOR v2.2 SKOSMOS (`hector`, 9+1 facets) & Getty AAT | `src/utils/hectorFacets.js`, `HectorMonumentTypeInput.vue`, `HectorMaterialInput.vue`, `HectorKeywordInput.vue`, `PersonAssignmentList.vue`, `DigitalResource3DMetadata.vue`, `src/utils/hector3dVocab.js`, `src/utils/termResolver.js` | Bundled curated bilingual dictionaries |
| **Organizations & Institutions** | GND (lobid.org) | `InstitutionAutocomplete.vue`, `OrganizationPickerModal.vue` | Local Organization Pool |
| **Persons & Historical Creators** | GND (lobid.org) & ORCID | `PersonPickerModal.vue`, `PersonAssignmentList.vue` | Local Person Pool |
| **Epochs & Dating** | HECTOR Epochs & PeriodO | `PeriodoAutocomplete.vue` | Curated regional/historical epochs (incl. Egyptian, Classical, Medieval, etc.) |
| **Ancient Places** | Pleiades Gazetteer | `PlaceAutocomplete.vue` | Manual historical place entry |
| **Modern Places & Coordinates** | GeoNames, OpenStreetMap Nominatim & Leaflet Map | `PlaceAutocomplete.vue`, `SpatialMapPicker.vue`, `SpatialSection.vue` | Interactive coordinate picker & manual entry |
| **Coordinate Reference Systems** | SpatialReference.org (`projjson.json`) | `DigitalResource3DMetadata.vue` | Common EPSG lookup table (`4326`, `25832`, `3857`, etc.) |

> **API Settings (`ApiSettingsModal.vue`):** Configure your GeoNames username and toggle optional repository extensions (such as **BonnData / Dataverse Export**, disabled by default) under `hermes_api_credentials` in `localStorage`. The BonnData API token itself is stored in `sessionStorage` by default (with an optional local opt-in and a 🗑️ clear button).

---

## 2. How Controlled Vocabularies Work (XML & Custom SKOS Integration)

### Controlled Selection vs. Free Text → CARARE 2.0.6 XML
When a user picks a suggestion from any vocabulary autocomplete, HERMES stores both the human-readable label and its persistent URI. On export:
- **Controlled term** → serialized with `@term`, `@namespace`, and `@termUID` in CARARE 2.0.6 XML (and automatically mapped to controlled `keyword` / `topicClassification` fields in `bonndataExporter.js`):
  ```xml
  <heritageAssetType lang="de" term="Grabrelief"
    namespace="http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/"
    termUID="http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9b922858">
    Grabrelief
  </heritageAssetType>
  ```
- **Free text** → exported cleanly as plain text without inventing fake URIs.
- **Offline mode** → if an API endpoint is unreachable (e.g. during fieldwork), HERMES seamlessly falls back to bundled bilingual dictionaries (`src/utils/hector3dVocab.js`, `src/utils/termResolver.js`) and local "Recently used" history.

### Using or Extending HECTOR for Your Project
If you would like to use **HECTOR** / **HECTOR 3D Documentation** for your own collection or project (or need additional domain terms), please contact the **[Bonn Center for Digital Humanities (BCDH)](https://www.bcdh.uni-bonn.de/)** (`bcdh@uni-bonn.de`) — we will be happy to discuss the best workflow together.

### Adapting HERMES to Your Own SKOS / Skosmos Vocabularies
Institutions can point HERMES to their own Skosmos servers (e.g., **iDAI.vocab**, **DANTE**, **Getty AAT**, or domain-specific SKOS endpoints):
1. **Skosmos REST endpoints & Facet Registry:** `src/utils/hectorFacets.js` (`HECTOR_SKOSMOS_API`, `HECTOR_FACETS`, `buildHectorSearchUrl()`) targets the unified `hector` vocabulary (`https://vocabs.bcdh.uni-bonn.de/rest/v1/hector/search`) and scopes each HERMES field via `parent=` to its exact top-level facet (separating *Epochs* with iDAI.chronontology timespans from the *Chronological Grid*). `SkosmosAutocomplete.vue`, `HectorMonumentTypeInput.vue`, `HectorMaterialInput.vue`, and `HectorKeywordInput.vue` consume standard Skosmos REST endpoints.
2. **Offline / 3D dictionaries:** Update or extend `src/utils/hector3dVocab.js` and `src/utils/termResolver.js` for domain-specific offline terms.
3. **Repository exporter recognition:** Add your vocabulary URI prefix to `inferVocabName()` in `src/utils/bonndataExporter.js` so repository exports label your authority automatically.

---

## 3. Central Local Entity Pools (`src/utils/sharedState.js`)

To eliminate repetitive typing across 30+ objects, HERMES maintains five local pools shared across all modules:

1. **Persons Pool (`hermes_saved_persons`)**: Stores natural persons only (first/last name, GND, ORCID, affiliation, email). `isOrganizationEntity()` actively blocks corporate bodies from entering the Person Pool and routes them to Organizations instead.
2. **Organizations Pool (`hermes_saved_organizations`)**: Stores institutions, museums, universities, and workshops with GND normalization (`normalizeGndId`) and duplicate detection (`findDuplicateOrganization`) so identical organizations cannot be duplicated with conflicting data.
3. **Collections Pool (`hermes_saved_collections`)**: Reusable collection records.
4. **Software Pool (`hermes_saved_software`)**: Processing software & version presets (Metashape, RealityCapture, MeshLab, Blender, CloudCompare, etc.).
5. **Equipment Pool (`hermes_saved_equipment`)**: Cameras, lenses, structured-light and laser scanners, and calibration targets.

### Storage Safety & JSON Pool Backup / Restore
- All `localStorage` writes are guarded by `safeSetStorage(...)` (`try/catch` against `QuotaExceededError`).
- Both **PersonPickerModal** and **OrganizationPickerModal** provide 1-click **Backup Pools (JSON)** (`exportPoolsBackup`) and **Restore Pools (JSON)** (`importPoolsBackup`) buttons so teams can share institutional pools across computers or safeguard them before clearing browser cache.
