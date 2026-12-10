<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      @click.self="emitClose"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="
          currentLocale === 'de'
            ? 'Direkt-Export nach BonnData'
            : 'Direct Export to BonnData'
        "
        class="bg-base-100 rounded-2xl shadow-2xl border border-base-300 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-6 py-4 border-b border-base-300 bg-base-200/80"
        >
          <div class="flex items-center gap-3">
            <div
              class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0"
            >
              🏛️
            </div>
            <div>
              <h3 class="font-bold text-lg leading-tight">
                {{
                  currentLocale === "de"
                    ? "Direkt-Export nach BonnData (Dataverse)"
                    : "Direct Export to BonnData (Dataverse)"
                }}
              </h3>
              <p class="text-xs text-base-content/65">
                {{
                  currentLocale === "de"
                    ? "Optionale Repository-Extension — Metadaten, CARARE-XML & 3D-Dateien als Dataset hochladen oder als JSON speichern"
                    : "Optional repository extension — upload metadata, CARARE XML & 3D files as a dataset or download JSON"
                }}
              </p>
            </div>
          </div>
          <button
            type="button"
            class="btn btn-sm btn-circle btn-ghost"
            @click="emitClose"
            :aria-label="currentLocale === 'de' ? 'Schließen' : 'Close'"
          >
            ✕
          </button>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-y-auto p-6 space-y-5">
          <!-- Shortcut to Multi-GB RFC 8493 BagIt (.tar.gz) Cockpit -->
          <div class="p-3.5 rounded-xl bg-primary/8 border border-primary/30 flex items-center justify-between gap-3 flex-wrap">
            <div class="text-xs space-y-0.5 min-w-0">
              <div class="font-bold text-primary">
                📦
                {{
                  currentLocale === "de"
                    ? "Große 3D- oder Grabungsdaten (Multi-GB) als RFC-8493 BagIt (.tar.gz) publizieren?"
                    : "Publishing large multi-GB 3D / excavation datasets as RFC 8493 BagIt (.tar.gz)?"
                }}
              </div>
              <div class="text-base-content/70">
                {{
                  currentLocale === "de"
                    ? "Nutzen Sie das geführte Publikations-Cockpit mit Live-Fortschrittsbalken, MB/s, ETA, MD5-/Datei-DOI-Verifikation & fetch.txt."
                    : "Use the guided Publishing Cockpit with live progress bars, MB/s, ETA, MD5/File-DOI verification & fetch.txt."
                }}
              </div>
            </div>
            <button
              type="button"
              class="btn btn-xs btn-primary shrink-0"
              :disabled="isUploading"
              @click="$emit('open-multi-bag')"
            >
              🚀 {{ currentLocale === "de" ? "BagIt-Cockpit öffnen" : "Open BagIt Cockpit" }}
            </button>
          </div>

          <!-- 1. API Key & Target Collection -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div class="form-control space-y-1.5">
              <label for="bonndata-api-token" class="label py-0">
                <span class="label-text font-semibold text-xs">
                  {{
                    currentLocale === "de"
                      ? "1. BonnData API-Token (X-Dataverse-key) *"
                      : "1. BonnData API Token (X-Dataverse-key) *"
                  }}
                </span>
              </label>
              <div class="join w-full">
                <input
                  id="bonndata-api-token"
                  v-model="apiToken"
                  :type="showToken ? 'text' : 'password'"
                  autocomplete="off"
                  class="input input-bordered input-sm join-item w-full font-mono text-xs"
                  :placeholder="
                    currentLocale === 'de'
                      ? 'z. B. 4f66954c-...'
                      : 'e.g. 4f66954c-...'
                  "
                />
                <button
                  type="button"
                  class="btn btn-sm btn-outline join-item"
                  @click="showToken = !showToken"
                  :title="
                    showToken
                      ? currentLocale === 'de'
                        ? 'Verbergen'
                        : 'Hide'
                      : currentLocale === 'de'
                        ? 'Anzeigen'
                        : 'Show'
                  "
                  :aria-label="
                    showToken
                      ? currentLocale === 'de'
                        ? 'Token verbergen'
                        : 'Hide token'
                      : currentLocale === 'de'
                        ? 'Token anzeigen'
                        : 'Show token'
                  "
                >
                  {{ showToken ? "🙈" : "👁️" }}
                </button>
                <button
                  v-if="apiToken"
                  type="button"
                  class="btn btn-sm btn-outline btn-error join-item"
                  @click="clearStoredToken"
                  :title="
                    currentLocale === 'de'
                      ? 'Gespeicherten Token löschen'
                      : 'Clear stored token'
                  "
                  :aria-label="
                    currentLocale === 'de'
                      ? 'Gespeicherten Token löschen'
                      : 'Clear stored token'
                  "
                >
                  🗑️
                </button>
              </div>
              <div class="flex items-center justify-between gap-2 pt-0.5">
                <label class="label cursor-pointer gap-1.5 py-0">
                  <input
                    type="checkbox"
                    v-model="rememberTokenLocally"
                    class="checkbox checkbox-xs checkbox-primary"
                  />
                  <span class="label-text text-[11px] text-base-content/70">
                    {{
                      currentLocale === "de"
                        ? "Token dauerhaft im Browser merken (nicht auf geteilten PCs)"
                        : "Remember token permanently in browser (avoid on shared PCs)"
                    }}
                  </span>
                </label>
              </div>
              <p class="text-[11px] text-base-content/55">
                {{
                  rememberTokenLocally
                    ? currentLocale === "de"
                      ? "Wird lokal gespeichert (bonndata.uni-bonn.de → API Token). Nur für Direkt-Upload nötig."
                      : "Stored locally (bonndata.uni-bonn.de → API Token). Required for direct upload only."
                    : currentLocale === "de"
                      ? "Nur für diese Browser-Sitzung im Speicher (sessionStorage). Nur für Direkt-Upload nötig."
                      : "Kept for this browser session only (sessionStorage). Required for direct upload only."
                }}
              </p>
            </div>

            <div class="form-control space-y-1.5">
              <div class="flex items-center justify-between">
                <label for="bonndata-alias-select" class="label py-0">
                  <span class="label-text font-semibold text-xs">
                    {{
                      currentLocale === "de"
                        ? "Ziel-Collection (Dataverse Alias) *"
                        : "Target Collection (Dataverse Alias) *"
                    }}
                  </span>
                </label>
                <button
                  type="button"
                  class="btn btn-xs btn-ghost text-primary"
                  :disabled="isLoadingDataverses"
                  @click="fetchAvailableDataverses"
                >
                  <span v-if="isLoadingDataverses" class="loading loading-spinner loading-xs"></span>
                  <span v-else>↻ {{ currentLocale === "de" ? "Laden" : "Load" }}</span>
                </button>
              </div>
              <div class="flex gap-1.5">
                <select
                  id="bonndata-alias-select"
                  v-if="availableDataverses.length > 0"
                  v-model="dataverseAlias"
                  @change="handleAliasChange"
                  class="select select-bordered select-sm flex-1 min-w-0 text-xs"
                >
                  <option value="" disabled>
                    {{
                      currentLocale === "de"
                        ? "— Bitte Ziel-Collection wählen —"
                        : "— Select target collection —"
                    }}
                  </option>
                  <option
                    v-for="dv in availableDataverses"
                    :key="dv.alias"
                    :value="dv.alias"
                  >
                    {{ dv.name }} ({{ dv.alias }})
                  </option>
                </select>
                <input
                  v-model="dataverseAlias"
                  type="text"
                  class="input input-bordered input-sm w-28 font-mono text-xs"
                  @blur="handleAliasChange"
                  :placeholder="currentLocale === 'de' ? 'Alias...' : 'Alias...'"
                  :aria-label="
                    currentLocale === 'de'
                      ? 'Dataverse Alias manuell eingeben'
                      : 'Enter Dataverse alias manually'
                  "
                />
              </div>
              <div class="pt-1 space-y-1">
                <label for="bonndata-lang-select" class="text-[11px] font-semibold text-base-content/85 flex items-center justify-between gap-1">
                  <span>
                    🌐
                    {{
                      currentLocale === "de"
                        ? "Metadatensprache (BonnData) *"
                        : "Metadata language (BonnData) *"
                    }}
                  </span>
                  <span class="text-[10px] font-normal text-warning">
                    {{ currentLocale === "de" ? "vor Entwurf wählen!" : "choose before draft!" }}
                  </span>
                </label>
                <div class="flex items-center gap-2">
                  <select
                    id="bonndata-lang-select"
                    v-model="selectedLanguage"
                    class="select select-bordered select-sm font-mono flex-1 text-xs"
                  >
                    <option
                      v-for="lang in allowedLanguages"
                      :key="lang.locale"
                      :value="lang.locale"
                    >
                      {{ lang.locale }} ({{ lang.title }})
                    </option>
                  </select>
                  <span
                    v-if="isCheckingLangs"
                    class="loading loading-spinner loading-xs text-primary"
                  ></span>
                </div>
              </div>
              <p class="text-[11px] text-base-content/55">
                {{
                  currentLocale === "de"
                    ? "Alle BonnData-Metadaten (Titel, Beschreibung, Schlagwörter) werden in dieser Sprache exportiert. In Dataverse nach Entwurfsanlage nicht mehr änderbar."
                    : "All BonnData metadata (title, description, keywords) are exported in this language. Fixed by Dataverse once the draft is created."
                }}
              </p>
            </div>
            <!-- DFG Subject Refinement -->
            <div class="pt-1 space-y-1">
              <label for="bonndata-dfg-select" class="text-[11px] font-semibold text-base-content/85">
                📚
                {{
                  currentLocale === "de"
                    ? "Fachsystematik (Subject Refinement · DFG 2024):"
                    : "Subject Refinement (DFG Classification 2024):"
                }}
              </label>
              <select
                id="bonndata-dfg-select"
                v-model="selectedDfgSubject"
                class="select select-bordered select-sm w-full text-xs"
              >
                <option value="">
                  {{ currentLocale === "de" ? "— Optional (kein DFG-Fachgebiet) —" : "— Optional (no DFG refinement) —" }}
                </option>
                <option
                  v-for="dfg in DFG_SUBJECT_REFINEMENTS"
                  :key="dfg.code"
                  :value="dfg.code"
                >
                  {{ dfg.value }}
                </option>
              </select>
            </div>
          </div>

          <!-- 1b. Author vs. Contributor Pre-Selection -->
          <div
            v-if="authorCandidates.length > 0"
            class="p-3.5 rounded-xl bg-base-200/40 border border-base-300 space-y-2"
          >
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="text-xs font-bold text-base-content/85">
                👤
                {{
                  currentLocale === "de"
                    ? "Autoren für BonnData-Zitation (abgewählte Personen werden als Contributor geführt):"
                    : "Authors for BonnData Citation (unchecked persons become Contributors):"
                }}
              </span>
              <span class="text-[11px] font-mono text-base-content/60">
                {{ selectedAuthorKeys.length }} / {{ authorCandidates.length }}
              </span>
            </div>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="cand in authorCandidates"
                :key="cand.key"
                class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer"
                :class="
                  selectedAuthorKeys.includes(cand.key)
                    ? 'bg-primary/10 border-primary/40 text-base-content'
                    : 'bg-base-100 border-base-300 text-base-content/60'
                "
              >
                <input
                  type="checkbox"
                  class="checkbox checkbox-xs checkbox-primary"
                  :checked="selectedAuthorKeys.includes(cand.key)"
                  :disabled="isUploading"
                  @change="toggleSelectedAuthor(cand.key)"
                />
                <span class="font-medium">{{ cand.name }}</span>
                <span v-if="cand.roles.length > 0" class="text-[10px] opacity-70">
                  ({{ cand.roles.slice(0, 2).join(", ") }})
                </span>
                <span
                  v-if="!selectedAuthorKeys.includes(cand.key)"
                  class="badge badge-outline badge-xs text-[10px]"
                >
                  → {{ cand.suggestedContributorType }}
                </span>
              </label>
            </div>
          </div>

          <!-- 2. Dataset-Level License Selector (highlighted legal section) -->
          <div
            class="p-4 rounded-xl bg-base-200/60 border border-base-300 border-l-4 border-l-primary/80 space-y-2.5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="bonndata-license-select" class="text-xs font-bold text-base-content">
                ⚖️
                {{
                  currentLocale === "de"
                    ? "2. Lizenz für den gesamten BonnData-Datensatz *"
                    : "2. License for the entire BonnData dataset *"
                }}
              </label>
              <select
                id="bonndata-license-select"
                v-model="selectedLicense"
                class="select select-bordered select-sm font-mono text-xs"
                :class="{ 'select-warning': !selectedLicense }"
              >
                <option value="" disabled>
                  {{
                    currentLocale === "de"
                      ? "— Bitte Lizenz explizit wählen —"
                      : "— Please select license explicitly —"
                  }}
                </option>
                <option
                  v-for="lic in BONNDATA_LICENSES"
                  :key="lic.name"
                  :value="lic.name"
                >
                  {{ lic.name }}
                </option>
              </select>
            </div>
            <p class="text-[11px] text-base-content/75 leading-relaxed">
              {{
                currentLocale === "de"
                  ? "BonnData / Dataverse vergibt genau eine Lizenz für den gesamten Datensatz (inkl. aller Dateien). Bitte wählen und bestätigen Sie die Gesamtlizenz bewusst."
                  : "BonnData / Dataverse assigns a single license to the entire dataset (including all files). Please confirm the intended overall dataset license explicitly."
              }}
            </p>

            <!-- Warning: Restricted Access set in HERMES -->
            <div
              v-if="hasRestrictedAccess"
              class="p-2.5 rounded-lg bg-error/15 border border-error/40 text-[11px] text-base-content leading-relaxed"
            >
              <strong class="text-error">⛔ {{ currentLocale === "de" ? "Eingeschränkter Zugang aktiv:" : "Restricted Access active:" }}</strong>
              {{
                currentLocale === "de"
                  ? " In Ihren HERMES-Rechten ist „Eingeschränkter Zugang (Restricted access)“ eingestellt. BonnData setzt Dateizugriffsbeschränkungen nicht über die CC-Lizenz — bitte Dateien nach dem Upload im BonnData-Draft manuell auf „Restrict“ setzen."
                  : ' Your HERMES rights specify "Restricted access". BonnData does not enforce file restrictions via CC licenses — please mark files as "Restricted" in the BonnData draft after upload.'
              }}
            </div>

            <!-- Warning: License Downgrade / Unrecognized License -->
            <div
              v-if="hasLicenseDowngrade"
              class="p-2.5 rounded-lg bg-error/15 border border-error/40 text-[11px] text-base-content leading-relaxed"
            >
              <strong class="text-error">⚠️ {{ currentLocale === "de" ? "Lizenz-Konflikt / Herabstufung:" : "License Conflict / Downgrade:" }}</strong>
              {{
                currentLocale === "de"
                  ? ` Die gewählte Gesamtlizenz (${selectedLicense}) ist freizügiger als mindestens eine Einzel-/Sammlungslizenz im Projekt (${detectedResourceLicenses.join(", ")}). Bitte prüfen Sie die rechtliche Freigabe vor der Veröffentlichung!`
                  : ` The selected dataset license (${selectedLicense}) is more permissive than at least one license recorded in your project (${detectedResourceLicenses.join(", ")}). Please verify legal clearance before publishing!`
              }}
            </div>

            <!-- Info-Warning: Multiple mixed CC licenses (without downgrade) -->
            <div
              v-else-if="detectedResourceLicenses.length > 1"
              class="p-2.5 rounded-lg bg-warning/15 border border-warning/40 text-[11px] text-base-content leading-relaxed"
            >
              <strong class="text-warning">⚠️ {{ currentLocale === "de" ? "Hinweis zu Einzellizenzen:" : "Note on mixed licenses:" }}</strong>
              {{
                currentLocale === "de"
                  ? ` Ihr Projekt enthält unterschiedliche Einzellizenzen (${detectedResourceLicenses.join(", ")}). Prüfen Sie, ob die gewählte Gesamtlizenz (${selectedLicense || "—"}) rechtlich zu allen Dateien passt.`
                  : ` Your project records multiple distinct licenses (${detectedResourceLicenses.join(", ")}). Verify that the selected overall license (${selectedLicense || "—"}) is compatible with all included files.`
              }}
            </div>

            <!-- Warning: Missing contact email (required by BonnData API) -->
            <div
              v-if="isMissingContactEmail"
              class="p-2.5 rounded-lg bg-warning/15 border border-warning/40 text-[11px] text-base-content leading-relaxed"
            >
              <strong class="text-warning">⚠️ {{ currentLocale === "de" ? "Kontakt-E-Mail fehlt:" : "Missing contact email:" }}</strong>
              {{
                currentLocale === "de"
                  ? " BonnData verlangt mindestens eine Kontakt-E-Mail-Adresse (Modul 1 → Kontakte). Ohne E-Mail kann der API-Upload mit HTTP 400 abgelehnt werden."
                  : " BonnData requires at least one dataset contact email (Module 1 → Contacts). Without an email, the API upload may fail with HTTP 400."
              }}
            </div>
          </div>

          <!-- 3. Included generated files -->
          <div class="p-3.5 rounded-xl bg-base-200/40 border border-base-300 space-y-2">
            <div class="text-xs font-bold text-base-content/85">
              {{
                currentLocale === "de"
                  ? "3. Automatisch generierte HERMES-Dateien anhängen:"
                  : "3. Attach automatically generated HERMES files:"
              }}
            </div>
            <div class="flex flex-wrap gap-4 text-xs">
              <label class="label cursor-pointer gap-2 py-0">
                <input
                  v-model="includeCarareXml"
                  type="checkbox"
                  class="checkbox checkbox-xs checkbox-primary"
                />
                <span class="font-mono">carare.xml</span>
                <span class="text-base-content/60">(CARARE 2.0.6)</span>
              </label>
              <label class="label cursor-pointer gap-2 py-0">
                <input
                  v-model="includeArchivalReport"
                  type="checkbox"
                  class="checkbox checkbox-xs checkbox-primary"
                />
                <span class="font-mono">{{
                  currentLocale === "de"
                    ? "HERMES_Archivbericht.md"
                    : "HERMES_Archival_Report.md"
                }}</span>
                <span class="text-base-content/60">(Markdown)</span>
              </label>
            </div>
          </div>

          <!-- User Data Files Dropzone -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-base-content/85">
                {{
                  currentLocale === "de"
                    ? "3D-Modelle & Forschungsdaten anhängen (optional):"
                    : "Attach 3D models & research files (optional):"
                }}
              </span>
              <button
                type="button"
                class="btn btn-xs btn-outline"
                @click="fileInputRef?.click()"
              >
                + {{ currentLocale === "de" ? "Dateien wählen" : "Select files" }}
              </button>
              <input
                ref="fileInputRef"
                type="file"
                multiple
                class="hidden"
                @change="handleFilesSelected"
              />
            </div>

            <div
              class="border-2 border-dashed rounded-xl p-4 text-center transition-colors cursor-pointer"
              :class="
                isDragging
                  ? 'border-primary bg-primary/10'
                  : 'border-base-300 hover:border-primary/50 bg-base-200/30'
              "
              @dragover.prevent="isDragging = true"
              @dragleave.prevent="isDragging = false"
              @drop.prevent="handleDrop"
              @click="fileInputRef?.click()"
            >
              <p class="text-xs text-base-content/70">
                {{
                  currentLocale === "de"
                    ? "Dateien hierher ziehen oder klicken — z. B. 3D-Modelle (.glb, .gltf, .obj, .ply, .e57, .las), Texturen (.tif, .jpg) oder BagIt (.tar.gz)"
                    : "Drag & drop files here or click — e.g. 3D models (.glb, .gltf, .obj, .ply, .e57, .las), textures (.tif, .jpg), or BagIt (.tar.gz)"
                }}
              </p>
            </div>

            <div v-if="attachedFiles.length > 0" class="space-y-1.5 max-h-36 overflow-y-auto">
              <div
                v-for="(f, idx) in attachedFiles"
                :key="`${f.name}-${idx}`"
                class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-base-200/60 border border-base-300 text-xs"
              >
                <span class="font-mono truncate max-w-[75%]">
                  📎 {{ f.name }}
                  <span class="text-base-content/50">({{ formatBytes(f.size) }})</span>
                </span>
                <button
                  type="button"
                  class="btn btn-ghost btn-xs text-error"
                  @click="attachedFiles.splice(idx, 1)"
                  :aria-label="currentLocale === 'de' ? 'Datei entfernen' : 'Remove file'"
                >
                  ✕
                </button>
              </div>
            </div>
          </div>

          <!-- Progress / Result / Error -->
          <div
            v-if="uploadProgress"
            class="p-3 rounded-xl bg-info/10 border border-info/30 text-xs flex items-center gap-2"
          >
            <span class="loading loading-spinner loading-xs text-info"></span>
            <span>{{ uploadProgress }}</span>
          </div>

          <div
            v-if="uploadError"
            class="p-3 rounded-xl bg-error/10 border border-error/30 text-xs text-error space-y-1"
          >
            <div>⚠️ {{ uploadError }}</div>
            <div v-if="createdPersistentId" class="text-[11px] text-base-content/75">
              {{
                currentLocale === "de"
                  ? `Hinweis: Das Dataset (${createdPersistentId}) wurde bereits angelegt. Ein erneuter Klick auf „Hochladen“ lädt fehlende Dateien direkt in dieses Dataset nach (kein Duplikat).`
                  : `Note: The dataset (${createdPersistentId}) was already created. Clicking Upload again will resume uploading remaining files to this dataset (no duplicate).`
              }}
            </div>
          </div>

          <div
            v-if="createdPersistentId && !uploadError"
            class="p-4 rounded-xl bg-success/15 border border-success/40 text-xs space-y-1.5"
          >
            <div class="font-bold text-success flex items-center gap-1.5">
              <span>✓</span>
              <span>
                {{
                  currentLocale === "de"
                    ? "Dataset erfolgreich auf BonnData angelegt!"
                    : "Dataset successfully created on BonnData!"
                }}
              </span>
            </div>
            <div>
              <strong>DOI:</strong>
              <span class="font-mono ml-1">{{ createdPersistentId }}</span>
            </div>
            <div>
              <a
                :href="`${baseUrl}/dataset.xhtml?persistentId=${encodeURIComponent(createdPersistentId)}`"
                target="_blank"
                rel="noopener noreferrer"
                class="link link-primary font-semibold"
              >
                🔗 {{ baseUrl }}/dataset.xhtml?persistentId={{ createdPersistentId }}
              </a>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div
          class="px-6 py-4 border-t border-base-300 bg-base-200/40 space-y-2"
        >
          <div
            v-if="uploadDisabledReason"
            class="text-[11px] text-base-content/65"
          >
            ℹ️ {{ uploadDisabledReason }}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              class="btn btn-sm btn-outline"
              :disabled="isUploading || !selectedLicense"
              @click="
                emit(
                  'download-json',
                  selectedLanguage,
                  selectedLicense,
                  authorCandidates.length > 0 ? selectedAuthorKeys : null,
                  selectedDfgSubject ? [selectedDfgSubject] : [],
                )
              "
            >
              💾
              {{
                currentLocale === "de"
                  ? "Nur JSON speichern"
                  : "Download JSON only"
              }}
            </button>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="btn btn-sm btn-ghost"
                :disabled="isUploading"
                @click="emitClose"
              >
                {{ currentLocale === "de" ? "Schließen" : "Close" }}
              </button>
              <button
                type="button"
                class="btn btn-sm btn-primary gap-2"
                :disabled="isUploading || !canUpload"
                @click="uploadToBonnData"
              >
                <span v-if="isUploading" class="loading loading-spinner loading-xs"></span>
                <span v-else>🚀</span>
                <span>
                  {{
                    createdPersistentId && uploadError
                      ? currentLocale === "de"
                        ? "Fehlende Dateien nachladen"
                        : "Retry remaining files"
                      : currentLocale === "de"
                        ? "Direkt nach BonnData hochladen"
                        : "Upload directly to BonnData"
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from "vue";
import {
  buildBonnDataJson,
  extractBonnDataAuthorCandidates,
  BONNDATA_LICENSES,
  DFG_SUBJECT_REFINEMENTS,
  BONNDATA_TEMPLATE_CONFIG,
  mapLicence,
  isLicenceDowngrade,
} from "../utils/bonndataExporter.js";
import { apiCredentials } from "../utils/sharedState.js";
import { resolveDataverseConfig } from "../utils/repositoryPlugins.js";
import { HERMES_VERSION } from "../utils/bagitMultiPackage.js";

const TOKEN_STORAGE_KEY = "hermes_bonndata_api_token";
const ALIAS_STORAGE_KEY = "hermes_bonndata_last_alias";

const readInitialToken = () => {
  try {
    const sess = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (sess) return { token: sess, remembered: false };
    const local = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (local) return { token: local, remembered: true };
  } catch {
    // ignore storage errors
  }
  return { token: "", remembered: false };
};

const readLastAlias = () => {
  try {
    return localStorage.getItem(ALIAS_STORAGE_KEY) || BONNDATA_TEMPLATE_CONFIG.defaultDataverseAlias;
  } catch {
    return BONNDATA_TEMPLATE_CONFIG.defaultDataverseAlias;
  }
};

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  currentLocale: { type: String, default: "de" },
  defaultMetadataLanguage: { type: String, default: "de" },
  exportData: { type: Object, default: () => ({}) },
  getXmlString: { type: Function, default: null },
  getMarkdownReport: { type: Function, default: null },
});

const emit = defineEmits(["close", "download-json", "open-multi-bag"]);

const initialTokenState = readInitialToken();
const baseUrl = computed(() => resolveDataverseConfig(apiCredentials).baseUrl);
const apiToken = ref(initialTokenState.token);
const rememberTokenLocally = ref(initialTokenState.remembered);
const showToken = ref(false);
const dataverseAlias = ref(readLastAlias());
const availableDataverses = ref([...BONNDATA_TEMPLATE_CONFIG.fallbackDataverses]);
const isLoadingDataverses = ref(false);
const allowedLanguages = ref([{ locale: "en", title: "English" }]);
const selectedLanguage = ref("en");
const isCheckingLangs = ref(false);
const selectedLicense = ref("");
const selectedDfgSubject = ref("111-04");
const authorCandidates = computed(() =>
  extractBonnDataAuthorCandidates(props.exportData || {}),
);
const selectedAuthorKeys = ref([]);
const syncAuthorSelectionFromProject = () => {
  selectedAuthorKeys.value = authorCandidates.value
    .filter((c) => c.recommendedAsAuthor)
    .map((c) => c.key);
};
const toggleSelectedAuthor = (key) => {
  if (selectedAuthorKeys.value.includes(key)) {
    selectedAuthorKeys.value = selectedAuthorKeys.value.filter((k) => k !== key);
  } else {
    selectedAuthorKeys.value = [...selectedAuthorKeys.value, key];
  }
};

const includeCarareXml = ref(true);
const includeArchivalReport = ref(true);
const attachedFiles = ref([]);
const fileInputRef = ref(null);
const isDragging = ref(false);

const isUploading = ref(false);
const uploadProgress = ref("");
const uploadError = ref("");
const createdPersistentId = ref("");
const uploadedFileKeys = ref(new Set());

const detectedResourceLicenses = computed(() => {
  const ed = props.exportData || {};
  const raw = [
    ed.collectionForm?.["rights.licence"],
    ed.globalRights?.licence,
    ...(Array.isArray(ed.digitalItems)
      ? ed.digitalItems.map((d) => d?.["rights.licence"] || d?.licence)
      : []),
  ]
    .map((r) => String(r || "").trim())
    .filter(Boolean);

  return [
    ...new Set(
      raw.map((r) => {
        const strict = mapLicence(r, { strict: true });
        return strict ? strict.name : r;
      }),
    ),
  ];
});

const hasLicenseDowngrade = computed(() => {
  if (!selectedLicense.value || detectedResourceLicenses.value.length === 0) {
    return false;
  }
  return isLicenceDowngrade(selectedLicense.value, detectedResourceLicenses.value);
});

const hasRestrictedAccess = computed(() => {
  const ed = props.exportData || {};
  const vals = [
    ed.collectionForm?.["rights.accessRights"],
    ed.globalRights?.accessRights,
    ...(Array.isArray(ed.digitalItems)
      ? ed.digitalItems.map((d) => d?.["rights.accessRights"])
      : []),
  ]
    .map((v) => String(v || "").toLowerCase())
    .filter(Boolean);
  return vals.some((v) => v.includes("restricted") || v.includes("eingeschränkt"));
});

const isMissingContactEmail = computed(() => {
  const ed = props.exportData || {};
  const contacts = [
    ...(Array.isArray(ed.collectionForm?.contacts) ? ed.collectionForm.contacts : []),
    ...(Array.isArray(ed.collectionForm?.["recordInformation.creation.contacts"])
      ? ed.collectionForm["recordInformation.creation.contacts"]
      : []),
    ...(Array.isArray(ed.digitalItems)
      ? ed.digitalItems.flatMap((d) => d?.["recordInformation.creation.contacts"] || [])
      : []),
    ...(Array.isArray(ed.heritageItems)
      ? ed.heritageItems.flatMap((h) => h?.["recordInformation.creation.contacts"] || [])
      : []),
  ];
  return !contacts.some((c) => String(c?.email || "").trim().includes("@"));
});

const canUpload = computed(
  () =>
    Boolean(apiToken.value.trim()) &&
    Boolean(dataverseAlias.value.trim()) &&
    Boolean(selectedLicense.value),
);

const uploadDisabledReason = computed(() => {
  const isDe = props.currentLocale === "de";
  if (!selectedLicense.value) {
    return isDe
      ? "Bitte zuerst eine Gesamtlizenz für den Datensatz wählen (erforderlich für Upload und JSON-Export)."
      : "Please select an overall dataset license first (required for upload and JSON export).";
  }
  if (!apiToken.value.trim() || !dataverseAlias.value.trim()) {
    return isDe
      ? "Für den Direkt-Upload werden API-Token und Ziel-Collection benötigt — „Nur JSON speichern“ funktioniert auch ohne Token."
      : 'Direct upload requires an API token and target collection — "Download JSON only" works without a token.';
  }
  return "";
});

const persistToken = () => {
  const val = apiToken.value || "";
  try {
    if (rememberTokenLocally.value && val) {
      localStorage.setItem(TOKEN_STORAGE_KEY, val);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } else if (val) {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, val);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
};

watch([apiToken, rememberTokenLocally], persistToken);

const clearStoredToken = () => {
  apiToken.value = "";
  rememberTokenLocally.value = false;
  showToken.value = false;
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
};

const handleAliasChange = () => {
  const alias = dataverseAlias.value.trim();
  try {
    if (alias) localStorage.setItem(ALIAS_STORAGE_KEY, alias);
  } catch {
    // ignore
  }
  fetchAllowedLanguages();
};

const emitClose = () => {
  if (!isUploading.value) emit("close");
};

const handleEscape = (e) => {
  if (e.key === "Escape" && props.isOpen) emitClose();
};

onMounted(() => window.addEventListener("keydown", handleEscape));
onBeforeUnmount(() => window.removeEventListener("keydown", handleEscape));

const fetchWithTimeout = async (url, options = {}, timeoutMs = 20000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const formatApiError = (rawText, status) => {
  const txt = String(rawText || "").trim();
  if (!txt) return `HTTP ${status}`;
  // Prevent dumping full reverse-proxy HTML error pages into the UI
  if (/^\s*<!doctype html|^\s*<html/i.test(txt)) {
    return `HTTP ${status} (HTML proxy/server error)`;
  }
  return txt.length > 320 ? `${txt.slice(0, 320)}…` : txt;
};

const fetchAllowedLanguages = async () => {
  const alias = dataverseAlias.value.trim();
  if (!alias) return;
  isCheckingLangs.value = true;
  try {
    const res = await fetchWithTimeout(
      `${baseUrl.value}/api/dataverses/${encodeURIComponent(alias)}/allowedMetadataLanguages`,
      {},
      15000,
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.data) && json.data.length > 0) {
        allowedLanguages.value = json.data;
        // Preserve user's explicit language selection if supported; otherwise default to English ("en")
        const alreadyValid = json.data.some((l) => l.locale === selectedLanguage.value);
        if (!alreadyValid) {
          const enMatch = json.data.find((l) => l.locale === "en");
          selectedLanguage.value = enMatch ? enMatch.locale : json.data[0].locale;
        }
      }
    }
  } catch {
    // keep current fallback list
  } finally {
    isCheckingLangs.value = false;
  }
};

const fetchAvailableDataverses = async () => {
  isLoadingDataverses.value = true;
  try {
    const headers = {};
    if (apiToken.value.trim()) {
      headers["X-Dataverse-key"] = apiToken.value.trim();
    }
    const res = await fetchWithTimeout(
      `${baseUrl.value}/api/search?q=*&type=dataverse&per_page=100`,
      { headers },
      15000,
    );
    if (res.ok) {
      const json = await res.json();
      const items = Array.isArray(json?.data?.items) ? json.data.items : [];
      const parsed = items
        .map((it) => ({
          alias: it.identifier || it.alias || "",
          name: it.name || it.identifier || "",
        }))
        .filter((d) => d.alias);
      if (parsed.length > 0) {
        availableDataverses.value = parsed;
      }
    }
  } catch {
    // keep fallback list
  } finally {
    isLoadingDataverses.value = false;
  }
};

// Unified open watcher: cleanly resets transient modal state and avoids parallel fetch race condition
watch(
  () => props.isOpen,
  async (open) => {
    if (!open) return;
    uploadError.value = "";
    uploadProgress.value = "";
    createdPersistentId.value = "";
    uploadedFileKeys.value = new Set();
    attachedFiles.value = [];
    showToken.value = false;

    const ed = props.exportData || {};
    const initialRaw =
      ed.collectionForm?.["rights.licence"] || ed.globalRights?.licence || "";
    const strictInitial = mapLicence(initialRaw, { strict: true });
    selectedLicense.value = strictInitial ? strictInitial.name : "";
    syncAuthorSelectionFromProject();

    await fetchAvailableDataverses();
    if (dataverseAlias.value.trim()) {
      await fetchAllowedLanguages();
    }
  },
);

const handleFilesSelected = (e) => {
  const files = Array.from(e.target?.files || []);
  attachedFiles.value.push(...files);
  if (e.target) e.target.value = "";
};

const handleDrop = (e) => {
  isDragging.value = false;
  const files = Array.from(e.dataTransfer?.files || []);
  attachedFiles.value.push(...files);
};

const formatBytes = (bytes) => {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const uploadFileToDataset = async (persistentId, fileObj, description) => {
  const formData = new FormData();
  formData.append("file", fileObj);
  formData.append(
    "jsonData",
    JSON.stringify({ description, categories: ["Data"] }),
  );
  const res = await fetchWithTimeout(
    `${baseUrl.value}/api/datasets/:persistentId/add?persistentId=${encodeURIComponent(persistentId)}`,
    {
      method: "POST",
      headers: { "X-Dataverse-key": apiToken.value.trim() },
      body: formData,
    },
    120000,
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Upload ${fileObj.name} (${res.status}): ${formatApiError(errText, res.status)}`,
    );
  }
};

const uploadToBonnData = async () => {
  if (!canUpload.value) return;
  isUploading.value = true;
  uploadError.value = "";

  try {
    const isDe = props.currentLocale === "de";
    let persistentId = createdPersistentId.value;

    // Reuse existing PID on retry after partial file failure instead of creating a duplicate dataset
    if (!persistentId) {
      uploadProgress.value = isDe
        ? "1/2 Dataset-Metadaten auf BonnData anlegen..."
        : "1/2 Creating dataset metadata on BonnData...";

      const payload = buildBonnDataJson({
        ...props.exportData,
        metadataLanguage: selectedLanguage.value,
        licenseOverride: selectedLicense.value,
        selectedAuthorKeys: authorCandidates.value.length > 0 ? selectedAuthorKeys.value : null,
        subjectRefinements: selectedDfgSubject.value ? [selectedDfgSubject.value] : [],
        hermesVersion: HERMES_VERSION,
      });

      const createRes = await fetchWithTimeout(
        `${baseUrl.value}/api/dataverses/${encodeURIComponent(dataverseAlias.value.trim())}/datasets`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Dataverse-key": apiToken.value.trim(),
          },
          body: JSON.stringify(payload),
        },
        30000,
      );

      const createText = await createRes.text();
      let createData = null;
      try {
        createData = JSON.parse(createText);
      } catch {
        // non-JSON response
      }
      if (!createRes.ok || createData?.status !== "OK") {
        throw new Error(
          createData?.message ||
            (isDe
              ? `HTTP ${createRes.status} beim Anlegen: ${formatApiError(createText, createRes.status)}`
              : `HTTP ${createRes.status} while creating dataset: ${formatApiError(createText, createRes.status)}`),
        );
      }

      persistentId = createData.data.persistentId;
      createdPersistentId.value = persistentId;
    }

    const filesToUpload = [];

    if (includeCarareXml.value && typeof props.getXmlString === "function") {
      const xmlStr = props.getXmlString();
      if (xmlStr) {
        filesToUpload.push({
          key: "carare.xml",
          file: new File([xmlStr], "carare.xml", { type: "application/xml" }),
          desc: "CARARE 2.0.6 XML metadata exported from HERMES",
        });
      }
    }
    if (
      includeArchivalReport.value &&
      typeof props.getMarkdownReport === "function"
    ) {
      const mdStr = props.getMarkdownReport();
      if (mdStr) {
        const mdFilename = isDe
          ? "HERMES_Archivbericht.md"
          : "HERMES_Archival_Report.md";
        filesToUpload.push({
          key: mdFilename,
          file: new File([mdStr], mdFilename, {
            type: "text/markdown",
          }),
          desc: "HERMES Archival Report (Markdown)",
        });
      }
    }
    for (const f of attachedFiles.value) {
      filesToUpload.push({
        key: `${f.name}:${f.size}`,
        file: f,
        desc: "Uploaded from HERMES",
      });
    }

    const remaining = filesToUpload.filter((item) => !uploadedFileKeys.value.has(item.key));
    for (let i = 0; i < remaining.length; i++) {
      const item = remaining[i];
      uploadProgress.value = isDe
        ? `Datei ${i + 1}/${remaining.length} hochladen: ${item.file.name}...`
        : `Uploading file ${i + 1}/${remaining.length}: ${item.file.name}...`;
      await uploadFileToDataset(persistentId, item.file, item.desc);
      uploadedFileKeys.value.add(item.key);
    }

    uploadProgress.value = "";
  } catch (err) {
    console.error("BonnData direct upload failed:", err);
    uploadError.value = err?.name === "AbortError"
      ? props.currentLocale === "de"
        ? "Zeitüberschreitung bei der Verbindung zu BonnData."
        : "Connection to BonnData timed out."
      : err.message || String(err);
    uploadProgress.value = "";
  } finally {
    isUploading.value = false;
  }
};
</script>
