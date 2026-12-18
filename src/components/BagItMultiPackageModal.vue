<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-sm p-2.5 sm:p-4"
      @click.self="emitClose"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="
          isDe
            ? 'BonnData & RFC 8493 BagIt Publikations-Cockpit (.tar.gz)'
            : 'BonnData & RFC 8493 BagIt Publishing Cockpit (.tar.gz)'
        "
        class="bg-base-100 rounded-2xl shadow-2xl border border-base-300 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden"
      >
        <!-- Header -->
        <div
          class="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-base-300 bg-base-200/80 shrink-0"
        >
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0"
            >
              {{ mode === "zenodo" ? "🌐" : mode === "repository" ? "🏛️" : "📦" }}
            </div>
            <div class="min-w-0">
              <h3 class="font-bold text-base sm:text-lg leading-tight truncate">
                {{
                  mode === "zenodo"
                    ? isDe
                      ? `${zenodoConfig.shortName} & BagIt Publikations-Cockpit (.tar.gz)`
                      : `${zenodoConfig.shortName} & BagIt Publishing Cockpit (.tar.gz)`
                    : mode === "repository"
                      ? isDe
                        ? `${dataverseConfig.shortName} & BagIt Publikations-Cockpit (.tar.gz)`
                        : `${dataverseConfig.shortName} & BagIt Publishing Cockpit (.tar.gz)`
                      : isDe
                        ? "RFC 8493 BagIt Export-Cockpit (.tar.gz)"
                        : "RFC 8493 BagIt Export Cockpit (.tar.gz)"
                }}
              </h3>
              <p class="text-xs text-base-content/65 truncate">
                {{
                  isRepoMode
                    ? isDe
                      ? "RFC 8493 Multi-Paket Streaming (SHA-256 / SHA-512 / MD5), OBJ/PLY/GLB-Verweise & direkter Repository-Entwurf-Upload"
                      : "RFC 8493 Multi-Package Streaming (SHA-256 / SHA-512 / MD5), OBJ/PLY/GLB provenance & direct repository draft upload"
                    : isDe
                      ? "RFC 8493 Multi-Paket Streaming (SHA-256 / SHA-512 / MD5), CARARE 2.0.6 + DAP & zerstörungsfreie OBJ/PLY/GLB-Verweise"
                      : "RFC 8493 Multi-Package Streaming (SHA-256 / SHA-512 / MD5), CARARE 2.0.6 + DAP & non-destructive OBJ/PLY/GLB provenance"
                }}
              </p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span
              v-if="connectedUser && mode === 'repository'"
              class="badge badge-success badge-sm gap-1 hidden sm:inline-flex font-mono"
            >
              ● {{ connectedUser }}
            </span>
            <span
              v-else-if="zenodoDepositionId && mode === 'zenodo'"
              class="badge badge-success badge-sm gap-1 hidden sm:inline-flex font-mono"
            >
              ● #{{ zenodoDepositionId }}
            </span>
            <button
              type="button"
              class="btn btn-xs btn-ghost text-base-content/70 hidden sm:inline-flex"
              :disabled="isBusy"
              @click="$emit('open-settings')"
              :title="isDe ? 'Repository-Plugins konfigurieren (BonnData/Dataverse, Zenodo)' : 'Configure Repository Plugins (Dataverse, Zenodo)'"
            >
              🔌 {{ isDe ? "Plugins" : "Plugins" }}
            </button>
            <button
              type="button"
              class="btn btn-sm btn-circle btn-ghost"
              :disabled="isBusy"
              @click="emitClose"
              :aria-label="isDe ? 'Schließen' : 'Close'"
            >
              ✕
            </button>
          </div>
        </div>

        <!-- PINNED LIVE PIPELINE STEPPER & TELEMETRY PROGRESS BAR -->
        <div
          class="px-5 sm:px-6 py-3 border-b border-base-300 bg-base-100 shrink-0 space-y-2.5"
        >
          <!-- Visual Stepper -->
          <div class="grid gap-1.5" :class="isRepoMode ? 'grid-cols-5' : 'grid-cols-3'">
            <div
              v-for="(st, idx) in pipelineSteps"
              :key="st.key"
              class="px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 min-w-0 transition-all"
              :class="stepBadgeClass(st.status)"
            >
              <span v-if="st.status === 'running'" class="loading loading-spinner loading-xs shrink-0"></span>
              <span v-else-if="st.status === 'done'" class="font-bold shrink-0">✓</span>
              <span v-else-if="st.status === 'error'" class="font-bold shrink-0">✕</span>
              <span v-else class="font-mono opacity-60 shrink-0">{{ idx + 1 }}.</span>
              <span class="truncate font-semibold">{{ st.label }}</span>
            </div>
          </div>

          <!-- Active Live Progress Telemetry (Dual Bars + Speed + ETA) -->
          <div
            v-if="progressState.active || activityLog.length > 0"
            class="rounded-xl border p-3 space-y-2 transition-all"
            :class="
              progressState.active
                ? 'bg-primary/6 border-primary/35'
                : errorBanner
                  ? 'bg-error/8 border-error/30'
                  : 'bg-success/8 border-success/30'
            "
          >
            <!-- Overall Pipeline Progress -->
            <div class="space-y-1">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="font-bold flex items-center gap-2 min-w-0">
                  <span
                    v-if="progressState.active"
                    class="loading loading-spinner loading-xs text-primary shrink-0"
                  ></span>
                  <span v-else-if="errorBanner" class="text-error">⚠️</span>
                  <span v-else class="text-success">✓</span>
                  <span class="truncate">{{ progressState.headline || (isDe ? "Bereit" : "Ready") }}</span>
                </span>
                <div class="flex items-center gap-2.5 shrink-0 font-mono text-[11px]">
                  <span v-if="progressState.active && formattedSpeed" class="badge badge-primary badge-outline badge-xs">
                    {{ formattedSpeed }}
                  </span>
                  <span v-if="progressState.active && formattedEta" class="text-base-content/70">
                    ETA {{ formattedEta }}
                  </span>
                  <span class="font-bold text-primary">{{ overallPipelinePercent }}%</span>
                </div>
              </div>
              <progress
                class="progress w-full h-2"
                :class="errorBanner ? 'progress-error' : progressState.active ? 'progress-primary' : 'progress-success'"
                :value="overallPipelinePercent"
                max="100"
              ></progress>
            </div>

            <!-- Current Byte-Stream Progress (during Hashing/Packing/Uploading) -->
            <div v-if="progressState.active && progressState.pkgTotalBytes > 0" class="space-y-1 pt-0.5">
              <div class="flex items-center justify-between gap-2 text-[11px] font-mono text-base-content/75">
                <span class="truncate">
                  {{ progressState.currentFile || progressState.packageName }}
                </span>
                <span class="shrink-0">
                  {{ formatBagSize(progressState.pkgBytesProcessed) }} / {{ formatBagSize(progressState.pkgTotalBytes) }}
                  ({{ currentStreamPercent }}%)
                </span>
              </div>
              <progress
                class="progress progress-info w-full h-1.5"
                :value="currentStreamPercent"
                max="100"
              ></progress>
            </div>

            <!-- Collapsible Activity Log Toggle -->
            <div v-if="activityLog.length > 0" class="flex items-center justify-between pt-0.5">
              <button
                type="button"
                class="btn btn-xs btn-ghost px-1.5 h-6 min-h-0 text-[11px] text-base-content/70"
                @click="showLog = !showLog"
              >
                {{ showLog ? "▾" : "▸" }}
                {{ isDe ? `Protokoll (${activityLog.length})` : `Activity Log (${activityLog.length})` }}
              </button>
              <span class="text-[11px] font-mono text-base-content/60 truncate max-w-[65%]">
                {{ activityLog[activityLog.length - 1]?.text }}
              </span>
            </div>
            <div
              v-if="showLog && activityLog.length > 0"
              class="max-h-32 overflow-y-auto rounded-lg bg-base-100/90 border border-base-300 p-2 space-y-0.5 font-mono text-[11px]"
            >
              <div
                v-for="(entry, i) in activityLog"
                :key="i"
                class="flex items-start gap-2"
                :class="
                  entry.level === 'error'
                    ? 'text-error'
                    : entry.level === 'success'
                      ? 'text-success'
                      : 'text-base-content/80'
                "
              >
                <span class="opacity-50 shrink-0">{{ entry.time }}</span>
                <span class="break-all">{{ entry.text }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Scrollable Body -->
        <div class="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          <!-- Web fallback notice -->
          <div
            v-if="!desktopMode"
            class="p-4 rounded-xl bg-warning/10 border border-warning/30 text-xs space-y-1.5"
          >
            <div class="font-bold flex items-center gap-2">
              <span>⚠️</span>
              <span>{{
                isDe
                  ? "Desktop-App (Tauri) für Multi-GB-Streaming erforderlich"
                  : "Desktop App (Tauri) required for multi-GB .tar.gz streaming"
              }}</span>
            </div>
            <p class="text-base-content/80">
              {{
                isDe
                  ? "Das Streaming-Packen großer 3D-/Grabungsdaten (.tar.gz) und der Streaming-Upload nach BonnData laufen im Rust-Backend der Desktop-App."
                  : "Streaming multi-GB 3D/excavation .tar.gz packaging and BonnData streaming uploads require the HERMES Desktop App (Rust backend)."
              }}
            </p>
          </div>

          <!-- Global Error / Ready Banner -->
          <div
            v-if="errorBanner"
            class="p-3.5 rounded-xl bg-error/10 border border-error/30 text-xs text-error font-medium whitespace-pre-wrap"
          >
            ⚠️ {{ errorBanner }}
          </div>

          <!-- Publication Ready Summary Card -->
          <div
            v-if="pipelineCompleteBanner"
            class="p-4 rounded-xl bg-success/10 border border-success/35 space-y-2.5"
          >
            <div class="flex items-center justify-between gap-3 flex-wrap">
              <div class="font-bold text-sm text-success flex items-center gap-2">
                <span>🎉</span>
                <span>{{ pipelineCompleteBanner }}</span>
              </div>
              <div class="flex items-center gap-2">
                <button
                  v-if="mode === 'repository' && bonnDataDraftUrl"
                  type="button"
                  class="btn btn-xs btn-success"
                  @click="openExternalUrl(bonnDataDraftUrl)"
                >
                  🏛️ {{ isDe ? `${dataverseConfig.shortName}-Entwurf öffnen ↗` : `Open ${dataverseConfig.shortName} Draft ↗` }}
                </button>
                <button
                  v-if="mode === 'zenodo' && zenodoDraftHtmlUrl"
                  type="button"
                  class="btn btn-xs btn-success"
                  @click="openExternalUrl(zenodoDraftHtmlUrl)"
                >
                  🌐 {{ isDe ? `${zenodoConfig.shortName}-Entwurf öffnen ↗` : `Open ${zenodoConfig.shortName} Draft ↗` }}
                </button>
              </div>
            </div>
            <div
              v-if="isRepoMode && normalizedDatasetPid"
              class="text-xs font-mono bg-base-100/80 border border-success/25 rounded-lg p-2.5 space-y-1"
            >
              <div><b>Dataset-DOI:</b> {{ normalizedDatasetPid }}</div>
              <div v-if="centralRemoteResult?.persistent_id || centralRemoteResult?.key">
                <b>Paket 1:</b> {{ centralRemoteResult.persistent_id || centralRemoteResult.key }}
              </div>
              <div v-for="p in activeDataPackages" :key="p.id">
                <b>{{ p.built?.archive_filename }}:</b> {{ p.remote?.persistentId || p.remote?.downloadUrl }} (MD5 ✓)
              </div>
            </div>
          </div>

          <!-- Neutral Info Banner when NO Repository Plugin is enabled -->
          <div
            v-if="enabledRepoPlugins.length === 0"
            class="p-3 rounded-xl bg-base-200/60 border border-base-300 flex items-center justify-between gap-3 flex-wrap text-xs"
          >
            <div class="text-base-content/75">
              💾
              {{
                isDe
                  ? "Standalone-BagIt-Modus aktiv (kein Repository-Plugin eingeschaltet). Optionale Direkt-Uploads für BonnData/Dataverse oder Zenodo können jederzeit aktiviert werden."
                  : "Standalone BagIt mode active (no repository plugin enabled). Optional direct uploads for Dataverse/BonnData or Zenodo can be enabled anytime."
              }}
            </div>
            <button
              type="button"
              class="btn btn-xs btn-outline btn-primary shrink-0"
              :disabled="isBusy"
              @click="$emit('open-settings')"
            >
              🔌 {{ isDe ? "Repository-Plugins aktivieren" : "Enable Repository Plugins" }}
            </button>
          </div>

          <!-- Publication Mode Switch (dynamically shows only enabled plugins + Standalone) -->
          <div
            v-if="enabledRepoPlugins.length > 0"
            class="grid grid-cols-1 gap-3"
            :class="enabledRepoPlugins.length >= 2 ? 'md:grid-cols-3' : 'md:grid-cols-2'"
          >
            <button
              v-if="isDataversePluginEnabled"
              type="button"
              class="text-left p-3.5 rounded-xl border transition-all"
              :class="
                mode === 'repository'
                  ? 'bg-primary/8 border-primary shadow-2xs'
                  : 'bg-base-100 border-base-300 hover:border-primary/50'
              "
              :disabled="isBusy"
              @click="mode = 'repository'"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-sm">
                  🏛️ {{ dataverseConfig.shortName }} (Dataverse)
                </span>
                <span v-if="mode === 'repository'" class="badge badge-primary badge-xs">
                  {{ isDe ? "Aktiv" : "Active" }}
                </span>
              </div>
              <p class="text-xs text-base-content/70 mt-1">
                {{
                  isDe
                    ? `Entwurf, Streaming-Upload (≤ ${dataverseConfig.maxApiFileSizeGb} GB/Datei), MD5 & Datei-DOIs + fetch.txt für ${dataverseConfig.shortName}.`
                    : `Draft, streaming upload (≤ ${dataverseConfig.maxApiFileSizeGb} GB/file), MD5 & File DOIs + fetch.txt for ${dataverseConfig.shortName}.`
                }}
              </p>
            </button>

            <button
              v-if="isZenodoPluginEnabled"
              type="button"
              class="text-left p-3.5 rounded-xl border transition-all"
              :class="
                mode === 'zenodo'
                  ? 'bg-primary/8 border-primary shadow-2xs'
                  : 'bg-base-100 border-base-300 hover:border-primary/50'
              "
              :disabled="isBusy"
              @click="mode = 'zenodo'"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-sm">
                  🌐 {{ zenodoConfig.shortName }}
                </span>
                <span v-if="mode === 'zenodo'" class="badge badge-primary badge-xs">
                  {{ isDe ? "Aktiv" : "Active" }}
                </span>
              </div>
              <p class="text-xs text-base-content/70 mt-1">
                {{
                  isDe
                    ? "Offenes Repositorium (bis 50 GB/Datensatz), vorab reservierte DOI, Bucket-Streaming, MD5-Prüfung & fetch.txt."
                    : "Open repository (up to 50 GB/dataset), pre-reserved DOI, bucket streaming, MD5 verification & fetch.txt."
                }}
              </p>
            </button>

            <button
              type="button"
              class="text-left p-3.5 rounded-xl border transition-all"
              :class="
                mode === 'standalone'
                  ? 'bg-primary/8 border-primary shadow-2xs'
                  : 'bg-base-100 border-base-300 hover:border-primary/50'
              "
              :disabled="isBusy"
              @click="mode = 'standalone'"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-sm">
                  💾 {{ isDe ? "Ohne Repositorium (Standalone)" : "Standalone Archive" }}
                </span>
                <span v-if="mode === 'standalone'" class="badge badge-primary badge-xs">
                  {{ isDe ? "Aktiv" : "Active" }}
                </span>
              </div>
              <p class="text-xs text-base-content/70 mt-1">
                {{
                  isDe
                    ? "Kein Token, keine fetch.txt: Alle Datenpakete (2..N) werden direkt in data/ von Paket 1 eingebettet."
                    : "No token, no fetch.txt: all data packages (2..N) are embedded directly under data/ inside Package 1."
                }}
              </p>
            </button>
          </div>

          <!-- SECTION A-ZENODO: ZENODO ACCOUNT, METADATA & DRAFT DEPOSITION -->
          <section
            v-if="mode === 'zenodo'"
            class="p-4 sm:p-5 bg-base-100 border border-base-300 rounded-xl shadow-2xs space-y-4"
          >
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h4 class="font-bold text-sm flex items-center gap-2">
                <span class="badge badge-primary badge-sm">1</span>
                <span>{{ isDe ? `${zenodoConfig.shortName}-Zugang, Metadaten & Entwurf` : `${zenodoConfig.shortName} Account, Metadata & Draft` }}</span>
                <span
                  v-if="zenodoConfig.isSandbox"
                  class="badge badge-warning badge-xs font-mono"
                >
                  SANDBOX
                </span>
              </h4>
              <div class="flex items-center gap-2">
                <button
                  v-if="zenodoDraftHtmlUrl"
                  type="button"
                  class="btn btn-xs btn-ghost text-primary"
                  @click="openExternalUrl(zenodoDraftHtmlUrl)"
                >
                  {{ isDe ? "Zenodo-Entwurf öffnen ↗" : "Open Zenodo Draft ↗" }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <!-- Zenodo Token -->
              <div class="md:col-span-5 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Zenodo Personal Access Token (Bearer) *" : "Zenodo Personal Access Token (Bearer) *" }}
                </label>
                <div class="join w-full">
                  <input
                    v-model="zenodoToken"
                    :type="showZenodoToken ? 'text' : 'password'"
                    autocomplete="off"
                    class="input input-bordered input-sm join-item w-full font-mono text-xs"
                    placeholder="Personal Access Token (deposit:write + deposit:actions)"
                  />
                  <button
                    type="button"
                    class="btn btn-sm btn-outline join-item"
                    @click="showZenodoToken = !showZenodoToken"
                  >
                    {{ showZenodoToken ? "🙈" : "👁️" }}
                  </button>
                  <button
                    v-if="zenodoToken"
                    type="button"
                    class="btn btn-sm btn-outline btn-error join-item"
                    @click="clearStoredZenodoToken"
                  >
                    🗑️
                  </button>
                </div>
                <label class="flex items-center gap-1.5 cursor-pointer pt-0.5">
                  <input
                    v-model="rememberZenodoTokenLocally"
                    type="checkbox"
                    class="checkbox checkbox-xs checkbox-primary"
                  />
                  <span class="text-[11px] text-base-content/65">
                    {{ isDe ? "Token dauerhaft merken (sonst nur diese Sitzung)" : "Remember token locally (otherwise session only)" }}
                  </span>
                </label>
              </div>

              <!-- Language + Community -->
              <div class="md:col-span-4 form-control space-y-1">
                <label class="text-xs font-semibold">
                  🌐 {{ isDe ? "Metadatensprache (Zenodo) *" : "Metadata Language (Zenodo) *" }}
                </label>
                <select
                  v-model="selectedLanguage"
                  class="select select-bordered select-sm font-mono w-full text-xs"
                >
                  <option value="en">en (English)</option>
                  <option value="de-DE">de-DE (Deutsch)</option>
                </select>
                <div class="pt-1 space-y-0.5">
                  <label class="text-[11px] font-semibold text-base-content/75">
                    {{ isDe ? "Zenodo Community-Slug (optional)" : "Zenodo Community Slug (optional)" }}
                  </label>
                  <input
                    v-model="zenodoCommunity"
                    type="text"
                    class="input input-bordered input-xs font-mono w-full"
                    placeholder="z. B. bcdh, nfdi4objects"
                  />
                </div>
              </div>

              <!-- License -->
              <div class="md:col-span-3 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Dataset-Lizenz *" : "Dataset License *" }}
                </label>
                <select
                  v-model="selectedLicense"
                  class="select select-bordered select-sm w-full text-xs"
                  :class="{ 'select-warning': !selectedLicense }"
                >
                  <option value="" disabled>
                    {{ isDe ? "— Bitte Lizenz wählen —" : "— Select license —" }}
                  </option>
                  <option v-for="lic in BONNDATA_LICENSES" :key="lic.name" :value="lic.name">
                    {{ lic.name }}
                  </option>
                </select>
                <div v-if="!selectedLicense" class="text-[11px] text-warning font-semibold">
                  ⚠️ {{ isDe ? "Keine Lizenz im Projekt gesetzt!" : "No license set in project!" }}
                </div>
                <div v-else class="text-[11px] text-base-content/60 font-mono truncate">
                  {{ zenodoConfig.baseUrl.replace(/^https?:\/\//, "") }} · ≤ 50 GB
                </div>
              </div>
            </div>

            <!-- Author vs. Contributor Pre-Selection (shared with Dataverse) -->
            <div
              v-if="authorCandidates.length > 0"
              class="p-3 rounded-xl bg-base-200/40 border border-base-300 space-y-2"
            >
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-semibold flex items-center gap-1.5">
                  <span>👤</span>
                  <span>
                    {{
                      isDe
                        ? "Autoren für Zenodo-Zitation (abgewählte Personen werden als Contributor geführt)"
                        : "Creators for Zenodo Citation (unchecked persons become Contributors)"
                    }}
                  </span>
                </span>
                <span class="text-[11px] text-base-content/60 font-mono">
                  {{ selectedAuthorKeys.length }} / {{ authorCandidates.length }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="cand in authorCandidates"
                  :key="cand.key"
                  class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors"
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
                    :disabled="isBusy"
                    @change="toggleSelectedAuthor(cand.key)"
                  />
                  <span class="font-medium">{{ cand.name }}</span>
                  <span v-if="cand.identifierScheme" class="badge badge-ghost badge-xs font-mono text-[10px]">
                    {{ cand.identifierScheme }}
                  </span>
                  <span v-if="!selectedAuthorKeys.includes(cand.key)" class="badge badge-outline badge-xs text-[10px]">
                    → {{ cand.suggestedContributorType }}
                  </span>
                </label>
              </div>
            </div>

            <!-- Zenodo Draft Deposition Row -->
            <div class="p-3 rounded-xl bg-base-200/55 border border-base-300 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              <div class="md:col-span-3 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Deposition-ID (leer = neu)" : "Deposition ID (empty = new)" }}
                </label>
                <input
                  v-model="zenodoDepositionId"
                  type="text"
                  class="input input-bordered input-sm w-full font-mono text-xs"
                  placeholder="1234567"
                />
              </div>
              <div class="md:col-span-4 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Vorab reservierte Zenodo-DOI" : "Pre-Reserved Zenodo DOI" }}
                </label>
                <input
                  v-model="groupMeta.externalIdentifier"
                  type="text"
                  class="input input-bordered input-sm w-full font-mono text-xs"
                  placeholder="doi:10.5281/zenodo.XXXXXXX"
                />
              </div>
              <div class="md:col-span-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  class="btn btn-sm btn-outline btn-primary"
                  :disabled="isBusy || !zenodoToken.trim()"
                  @click="createZenodoDraft"
                >
                  + {{ isDe ? "Neuen Entwurf anlegen" : "Create Draft" }}
                </button>
                <button
                  v-if="zenodoDepositionId.trim()"
                  type="button"
                  class="btn btn-sm btn-outline"
                  :disabled="isBusy || !zenodoToken.trim()"
                  @click="inspectZenodoDraft"
                >
                  🔍 {{ isDe ? "Prüfen" : "Inspect" }}
                </button>
                <button
                  v-if="zenodoDepositionId.trim()"
                  type="button"
                  class="btn btn-sm btn-outline btn-error"
                  :disabled="isBusy || !zenodoToken.trim()"
                  @click="deleteZenodoDraft"
                >
                  🗑️ {{ isDe ? "Löschen" : "Delete" }}
                </button>
              </div>
              <div
                v-if="zenodoDraftSummary"
                class="md:col-span-12 text-[11px] font-mono text-base-content/75 bg-base-100 px-3 py-1.5 rounded-lg border border-base-300"
              >
                {{ zenodoDraftSummary }}
              </div>
            </div>
          </section>

          <!-- SECTION A: BONNDATA / DATAVERSE ACCOUNT, COLLECTION & DRAFT CONTROL -->
          <section
            v-if="mode === 'repository'"
            class="p-4 sm:p-5 bg-base-100 border border-base-300 rounded-xl shadow-2xs space-y-4"
          >
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h4 class="font-bold text-sm flex items-center gap-2">
                <span class="badge badge-primary badge-sm">1</span>
                <span>{{ isDe ? "BonnData-Zugang, Ziel-Collection & Entwurf" : "BonnData Account, Target Collection & Draft" }}</span>
              </h4>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="btn btn-xs btn-outline btn-primary"
                  :disabled="isBusy || !apiToken.trim()"
                  @click="verifyBonnDataConnection"
                >
                  🔌 {{ isDe ? "Verbindung & Collections laden" : "Connect & Load Collections" }}
                </button>
                <button
                  v-if="bonnDataDraftUrl"
                  type="button"
                  class="btn btn-xs btn-ghost text-primary"
                  @click="openExternalUrl(bonnDataDraftUrl)"
                >
                  {{ isDe ? "Entwurf öffnen ↗" : "Open Draft ↗" }}
                </button>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <!-- API Token -->
              <div class="md:col-span-5 form-control space-y-1">
                <label class="text-xs font-semibold">BonnData API-Token (X-Dataverse-key) *</label>
                <div class="join w-full">
                  <input
                    v-model="apiToken"
                    :type="showToken ? 'text' : 'password'"
                    autocomplete="off"
                    class="input input-bordered input-sm join-item w-full font-mono text-xs"
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                  />
                  <button
                    type="button"
                    class="btn btn-sm btn-outline join-item"
                    @click="showToken = !showToken"
                    :title="showToken ? (isDe ? 'Verbergen' : 'Hide') : (isDe ? 'Anzeigen' : 'Show')"
                  >
                    {{ showToken ? "🙈" : "👁️" }}
                  </button>
                  <button
                    v-if="apiToken"
                    type="button"
                    class="btn btn-sm btn-outline btn-error join-item"
                    @click="clearStoredToken"
                    :title="isDe ? 'Token löschen' : 'Clear token'"
                  >
                    🗑️
                  </button>
                </div>
                <label class="flex items-center gap-1.5 cursor-pointer pt-0.5">
                  <input
                    v-model="rememberTokenLocally"
                    type="checkbox"
                    class="checkbox checkbox-xs checkbox-primary"
                  />
                  <span class="text-[11px] text-base-content/65">
                    {{
                      isDe
                        ? "Token dauerhaft merken (sonst nur diese Sitzung)"
                        : "Remember token locally (otherwise session only)"
                    }}
                  </span>
                </label>
              </div>

              <!-- Target Collection -->
              <div class="md:col-span-4 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Ziel-Collection (Dataverse Alias) *" : "Target Collection (Alias) *" }}
                </label>
                <div class="flex gap-1.5">
                  <select
                    v-model="dataverseAlias"
                    @change="fetchAllowedLanguages"
                    class="select select-bordered select-sm flex-1 min-w-0 text-xs"
                  >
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
                    class="input input-bordered input-sm w-20 font-mono text-xs"
                    @blur="fetchAllowedLanguages"
                    placeholder="bcdh"
                  />
                </div>
                <div class="pt-1 space-y-0.5">
                  <label class="text-[11px] font-semibold text-base-content/85 flex items-center justify-between gap-1">
                    <span>
                      🌐 {{ isDe ? "Metadatensprache (BonnData) *" : "Metadata Language (BonnData) *" }}
                    </span>
                    <span class="text-[10px] font-normal text-warning">
                      {{ isDe ? "vor Entwurf wählen!" : "choose before draft!" }}
                    </span>
                  </label>
                  <select
                    v-model="selectedLanguage"
                    class="select select-bordered select-sm font-mono w-full text-xs"
                  >
                    <option v-for="lang in allowedLanguages" :key="lang.locale" :value="lang.locale">
                      {{ lang.locale }} ({{ lang.title }})
                    </option>
                  </select>
                  <p class="text-[10px] text-base-content/60 leading-snug">
                    {{
                      isDe
                        ? "Alle BonnData-Metadaten (Titel, Beschreibung, Schlagwörter) werden in dieser Sprache exportiert. In Dataverse nach Entwurfsanlage nicht mehr änderbar."
                        : "All BonnData metadata (title, description, keywords) are exported in this language. Fixed by Dataverse once the draft is created."
                    }}
                  </p>
                </div>
              </div>

              <!-- Overall License -->
              <div class="md:col-span-3 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Dataset-Lizenz *" : "Dataset License *" }}
                </label>
                <select
                  v-model="selectedLicense"
                  class="select select-bordered select-sm w-full text-xs"
                  :class="{ 'select-warning': !selectedLicense }"
                >
                  <option value="" disabled>
                    {{ isDe ? "— Bitte Lizenz wählen —" : "— Select license —" }}
                  </option>
                  <option
                    v-for="lic in BONNDATA_LICENSES"
                    :key="lic.name"
                    :value="lic.name"
                  >
                    {{ lic.name }}
                  </option>
                </select>
                <div v-if="!selectedLicense" class="text-[11px] text-warning font-semibold">
                  ⚠️ {{ isDe ? "Keine Lizenz im Projekt gesetzt!" : "No license set in project!" }}
                </div>
                <div v-else class="text-[11px] text-base-content/60 font-mono truncate">
                  v{{ groupMeta.datasetVersion || "1" }} · {{ bonnDataBaseUrl.replace(/^https?:\/\//, "") }}
                </div>
              </div>

              <!-- DFG Subject Refinement (dfgfo2024) -->
              <div class="md:col-span-12 form-control space-y-1">
                <label class="text-xs font-semibold">
                  📚 {{ isDe ? "Fachsystematik (Subject Refinement · DFG 2024)" : "Subject Refinement (DFG Classification 2024)" }}
                </label>
                <select
                  v-model="selectedDfgSubject"
                  class="select select-bordered select-sm w-full text-xs"
                >
                  <option value="">
                    {{ isDe ? "— Optional (kein DFG-Fachgebiet) —" : "— Optional (no DFG refinement) —" }}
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

            <!-- Author vs. Contributor Pre-Selection (before creating BonnData Draft) -->
            <div
              v-if="authorCandidates.length > 0"
              class="p-3 rounded-xl bg-base-200/40 border border-base-300 space-y-2"
            >
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span class="text-xs font-semibold flex items-center gap-1.5">
                  <span>👤</span>
                  <span>
                    {{
                      isDe
                        ? "Autoren für BonnData-Zitation (abgewählte Personen werden als Contributor geführt)"
                        : "Authors for BonnData Citation (unchecked persons become Contributors)"
                    }}
                  </span>
                </span>
                <span class="text-[11px] text-base-content/60 font-mono">
                  {{ selectedAuthorKeys.length }} / {{ authorCandidates.length }}
                  {{ isDe ? "als Autor gewählt" : "selected as author" }}
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                <label
                  v-for="cand in authorCandidates"
                  :key="cand.key"
                  class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors"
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
                    :disabled="isBusy"
                    @change="toggleSelectedAuthor(cand.key)"
                  />
                  <span class="font-medium">{{ cand.name }}</span>
                  <span
                    v-if="cand.identifierScheme"
                    class="badge badge-ghost badge-xs font-mono text-[10px]"
                  >
                    {{ cand.identifierScheme }}
                  </span>
                  <span
                    v-if="cand.roles.length > 0"
                    class="text-[10px] opacity-70"
                  >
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

            <!-- Draft DOI Row (Create new OR attach existing) -->
            <div class="p-3 rounded-xl bg-base-200/55 border border-base-300 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              <div class="md:col-span-6 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{
                    isDe
                      ? "BonnData Dataset-DOI (leer lassen = wird automatisch neu angelegt)"
                      : "BonnData Dataset DOI (leave empty = auto-creates a new draft)"
                  }}
                </label>
                <input
                  v-model="groupMeta.externalIdentifier"
                  type="text"
                  class="input input-bordered input-sm w-full font-mono text-xs"
                  placeholder="doi:10.60507/FK2/XXXXXX"
                />
              </div>
              <div class="md:col-span-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  class="btn btn-sm btn-outline btn-primary"
                  :disabled="isBusy || !apiToken.trim() || !dataverseAlias.trim()"
                  @click="createBonnDataDraft"
                >
                  + {{ isDe ? "Neuen Entwurf anlegen" : "Create Draft" }}
                </button>
                <button
                  v-if="normalizedDatasetPid"
                  type="button"
                  class="btn btn-sm btn-outline"
                  :disabled="isBusy || !apiToken.trim()"
                  @click="inspectExistingDraft"
                >
                  🔍 {{ isDe ? "Entwurf prüfen" : "Inspect Draft" }}
                </button>
                <button
                  v-if="normalizedDatasetPid"
                  type="button"
                  class="btn btn-sm btn-outline btn-error"
                  :disabled="isBusy || !apiToken.trim()"
                  @click="deleteCurrentDraft"
                  :title="isDe ? 'Unveröffentlichten Test-Entwurf auf BonnData löschen' : 'Delete unpublished draft on BonnData'"
                >
                  🗑️ {{ isDe ? "Entwurf löschen" : "Delete Draft" }}
                </button>
              </div>
              <div
                v-if="draftRemoteSummary"
                class="md:col-span-12 text-[11px] font-mono text-base-content/75 bg-base-100 px-3 py-1.5 rounded-lg border border-base-300"
              >
                {{ draftRemoteSummary }}
              </div>
            </div>
          </section>

          <!-- SECTION B: LOCAL OUTPUT DIR & DATA PACKAGES -->
          <section class="p-4 sm:p-5 bg-base-100 border border-base-300 rounded-xl shadow-2xs space-y-4">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <h4 class="font-bold text-sm flex items-center gap-2">
                <span class="badge badge-primary badge-sm">{{ isRepoMode ? "2" : "1" }}</span>
                <span>{{
                  isDe
                    ? `Lokale Pakete (2 bis ${totalBags} of ${totalBags}) & Zielordner`
                    : `Local Packages (2 to ${totalBags} of ${totalBags}) & Output Folder`
                }}</span>
              </h4>

              <!-- Quick Presets -->
              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  class="btn btn-xs btn-outline"
                  :disabled="isBusy"
                  @click="applyPreset('3d')"
                >
                  🏛️ {{ isDe ? "3D-Standard (4 Pakete)" : "3D Standard (4 pkgs)" }}
                </button>
                <button
                  type="button"
                  class="btn btn-xs btn-outline"
                  :disabled="isBusy"
                  @click="applyPreset('single')"
                >
                  🗺️ {{ isDe ? "Einzelpaket / Grabung (1 Paket)" : "Single / GIS (1 pkg)" }}
                </button>
                <button
                  type="button"
                  class="btn btn-xs btn-outline btn-primary"
                  :disabled="isBusy"
                  @click="addCustomDataPackage"
                >
                  + {{ isDe ? "Paket" : "Package" }}
                </button>
              </div>
            </div>

            <!-- Output directory + Bag-Group-Identifier -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div class="md:col-span-6 form-control space-y-1">
                <label class="text-xs font-semibold">
                  {{ isDe ? "Lokaler Zielordner für erzeugte .tar.gz-Archive *" : "Local Output Folder for .tar.gz Archives *" }}
                </label>
                <div class="join w-full">
                  <input
                    v-model="outputDir"
                    type="text"
                    class="input input-bordered input-sm join-item w-full font-mono text-xs"
                    :placeholder="isDe ? 'Zielordner wählen...' : 'Select output directory...'"
                  />
                  <button
                    type="button"
                    class="btn btn-sm btn-primary join-item"
                    :disabled="!desktopMode || isBusy"
                    @click="pickOutputDirectory"
                  >
                    📁 {{ isDe ? "Wählen" : "Browse" }}
                  </button>
                </div>
              </div>
              <div class="md:col-span-3 form-control space-y-1">
                <label class="text-xs font-semibold">Bag-Group-Identifier *</label>
                <input
                  v-model="groupMeta.bagGroupIdentifier"
                  type="text"
                  class="input input-bordered input-sm w-full font-mono text-xs"
                  placeholder="SK740_Nikarete"
                />
              </div>
              <div class="md:col-span-3 form-control space-y-1">
                <label class="text-xs font-semibold">Object-Inventory-Number *</label>
                <input
                  v-model="groupMeta.inventoryNumber"
                  type="text"
                  class="input input-bordered input-sm w-full text-xs"
                  placeholder="SK 740"
                />
              </div>
            </div>

            <!-- Data Package Cards -->
            <div class="space-y-2.5">
              <div
                v-for="(pkg, idx) in dataPackages"
                :key="pkg.id"
                class="p-3.5 rounded-xl border transition-all space-y-2.5"
                :class="
                  pkg.enabled
                    ? 'bg-base-100 border-base-300'
                    : 'bg-base-200/40 border-base-300/60 opacity-60'
                "
              >
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-2 flex-wrap">
                    <input
                      v-model="pkg.enabled"
                      type="checkbox"
                      class="checkbox checkbox-sm checkbox-primary"
                      :disabled="isBusy"
                    />
                    <span class="badge badge-outline badge-sm font-mono">
                      {{ getBagCountLabel(pkg) }}
                    </span>
                    <span class="font-bold text-xs font-mono">{{ pkg.baseName }}.tar.gz</span>
                    <span v-if="pkg.built" class="badge badge-success badge-xs">
                      ✓ {{ formatBagSize(pkg.built.archive_size_bytes) }}
                    </span>
                    <span
                      v-if="mode === 'repository' && pkg.verified"
                      class="badge badge-info badge-xs font-mono"
                    >
                      ✓ MD5 & DOI: {{ pkg.remote?.persistentId }}
                    </span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      class="btn btn-xs btn-primary btn-outline"
                      :disabled="!desktopMode || isBusy || !pkg.enabled"
                      @click="pickSourceFolder(pkg)"
                    >
                      📁 {{ isDe ? "Ordner" : "Folder" }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-xs btn-outline"
                      :disabled="!desktopMode || isBusy || !pkg.enabled"
                      @click="pickSourceFiles(pkg)"
                    >
                      📄 {{ isDe ? "Datei(en)" : "File(s)" }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-xs btn-outline btn-info"
                      :disabled="!desktopMode || isBusy || !pkg.enabled"
                      @click="pickExistingTarGz(pkg)"
                      :title="
                        isDe
                          ? 'Bereits gepacktes lokales .tar.gz-BagIt-Archiv direkt wiederverwenden (ohne neu zu packen)'
                          : 'Reuse an already-built local .tar.gz BagIt archive without re-packing'
                      "
                    >
                      📦 {{ isDe ? ".tar.gz nutzen" : "Use .tar.gz" }}
                    </button>
                    <button
                      v-if="dataPackages.length > 1"
                      type="button"
                      class="btn btn-xs btn-ghost text-error"
                      :disabled="isBusy"
                      @click="removeDataPackage(idx)"
                      :title="isDe ? 'Entfernen' : 'Remove'"
                    >
                      🗑️
                    </button>
                  </div>
                </div>

                <div v-if="pkg.enabled" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  <div class="form-control space-y-0.5">
                    <label class="text-[11px] font-semibold text-base-content/70">
                      {{ isDe ? "Paketname (ohne .tar.gz)" : "Package Base Name" }}
                    </label>
                    <input v-model="pkg.baseName" type="text" class="input input-bordered input-xs font-mono" />
                  </div>
                  <div class="form-control space-y-0.5">
                    <label class="text-[11px] font-semibold text-base-content/70">Package-Role</label>
                    <input v-model="pkg.packageRole" type="text" class="input input-bordered input-xs" />
                  </div>
                  <div class="form-control space-y-0.5">
                    <label class="text-[11px] font-semibold text-base-content/70">Derived-From</label>
                    <input
                      v-model="pkg.derivedFrom"
                      type="text"
                      class="input input-bordered input-xs font-mono"
                      :placeholder="isDe ? '(leer bei Master/Fotos)' : '(empty for master/photos)'"
                    />
                  </div>
                  <div class="form-control space-y-0.5">
                    <label class="text-[11px] font-semibold text-base-content/70">
                      {{ isDe ? "Ordner im Dataset" : "Dataset Folder" }}
                    </label>
                    <input v-model="pkg.repoFolder" type="text" class="input input-bordered input-xs font-mono" />
                  </div>
                </div>

                <div v-if="pkg.enabled" class="grid grid-cols-1 lg:grid-cols-2 gap-2 items-center">
                  <div class="text-[11px] font-mono bg-base-200/60 px-2.5 py-1.5 rounded-lg truncate flex items-center justify-between gap-2">
                    <div class="truncate">
                      <span class="font-sans font-semibold text-base-content/60 mr-1.5">
                        {{ isDe ? "Quelle:" : "Source:" }}
                      </span>
                      <span v-if="pkg.sourcePaths.length > 0" :title="pkg.sourcePaths.join(', ')">
                        {{ pkg.sourcePaths.length === 1 ? pkg.sourcePaths[0] : `${pkg.sourcePaths.length} files selected` }}
                        <span v-if="pkg.includeRelPaths?.length" class="text-primary font-sans font-semibold">
                          ({{ pkg.includeRelPaths.length }} {{ isDe ? "Teilpaket-Dateien" : "chunk files" }})
                        </span>
                      </span>
                      <span v-else-if="pkg.built" class="text-info font-sans font-medium" :title="pkg.built.archive_path">
                        📦 {{ pkg.built.archive_filename }} ({{ isDe ? "vorhandenes Archiv" : "existing archive" }})
                      </span>
                      <span v-else class="text-warning font-sans font-medium">
                        {{ isDe ? "Bitte Ordner, Datei(en) oder .tar.gz wählen" : "Select folder, file(s) or .tar.gz" }}
                      </span>
                    </div>
                    <span
                      v-if="pkg.sourceScan && pkg.sourceScan.total_bytes > 0"
                      class="badge badge-xs font-mono shrink-0"
                      :class="
                        mode === 'repository' && pkg.sourceScan.total_bytes > BONNDATA_API_MAX_BYTES
                          ? 'badge-warning font-bold'
                          : 'badge-ghost'
                      "
                    >
                      {{ formatBagSize(pkg.sourceScan.total_bytes) }} · {{ pkg.sourceScan.total_files }}
                    </span>
                  </div>

                  <div v-if="digitalResources.length > 0" class="flex items-center gap-2">
                    <label class="text-[11px] text-base-content/65 shrink-0">CARARE DigitalResource:</label>
                    <select
                      v-model="pkg.linkedDigitalResourceId"
                      @change="onLinkedDigitalResourceChanged(pkg)"
                      class="select select-bordered select-xs flex-1 min-w-0 font-mono text-[11px]"
                    >
                      <option value="">{{ isDe ? "— keine automatische DOI-Zuordnung —" : "— no auto File-DOI sync —" }}</option>
                      <option v-for="dr in digitalResources" :key="dr.id" :value="dr.id">{{ dr.label }}</option>
                    </select>
                  </div>
                </div>

                <!-- 20 GB BonnData API Limit Guard & 1-Click Split Banner -->
                <div
                  v-if="
                    pkg.enabled &&
                    mode === 'repository' &&
                    pkg.sourceScan &&
                    (pkg.sourceScan.needs_split || pkg.sourceScan.total_bytes > BONNDATA_API_MAX_BYTES) &&
                    !pkg.includeRelPaths?.length
                  "
                  class="text-[11px] bg-warning/12 border border-warning/40 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div class="space-y-0.5 text-base-content/90">
                    <div class="font-bold text-warning-content flex items-center gap-1.5">
                      <span>⚠️</span>
                      <span v-if="pkg.sourceScan.needs_split">
                        {{
                          isDe
                            ? `Ordner ist ${formatBagSize(pkg.sourceScan.total_bytes)} groß (> 20 GB BonnData-API-Limit).`
                            : `Folder is ${formatBagSize(pkg.sourceScan.total_bytes)} (> 20 GB BonnData API limit).`
                        }}
                      </span>
                      <span v-else>
                        {{
                          isDe
                            ? `Einzeldatei ist unkomprimiert ${formatBagSize(pkg.sourceScan.max_single_file_bytes)} (> 20 GB).`
                            : `Single file is ${formatBagSize(pkg.sourceScan.max_single_file_bytes)} uncompressed (> 20 GB).`
                        }}
                      </span>
                    </div>
                    <div class="text-[10.5px] opacity-80">
                      <span v-if="pkg.sourceScan.needs_split">
                        {{
                          isDe
                            ? `Kann verlustfrei in ${pkg.sourceScan.chunks.length} RFC-8493-BagIt-Teilpakete (≤ 18 GB) gesplittet werden — alle Teil-DOIs werden automatisch als <hasPart> in dieselbe CARARE DigitalResource geschrieben.`
                            : `Can be split losslessly into ${pkg.sourceScan.chunks.length} RFC 8493 BagIt parts (≤ 18 GB) — all part DOIs auto-sync as <hasPart> on the same CARARE DigitalResource.`
                        }}
                      </span>
                      <span v-else>
                        {{
                          isDe
                            ? `Falls das gepackte .tar.gz ≤ 20 GB bleibt (z. B. komprimierte E57), klappt der API-Upload; darüber bitte BonnData-SFTP (fdi-projekte.uni-bonn.de, /hrz_userupload/external_uploads/BCDH) nutzen.`
                            : `If the compressed .tar.gz stays ≤ 20 GB, API upload works; above 20 GB use BonnData SFTP (fdi-projekte.uni-bonn.de).`
                        }}
                      </span>
                    </div>
                  </div>
                  <button
                    v-if="pkg.sourceScan.needs_split"
                    type="button"
                    class="btn btn-xs btn-warning font-bold shrink-0"
                    :disabled="isBusy"
                    @click="splitOversizedPackage(idx)"
                  >
                    ✂️
                    {{
                      isDe
                        ? `In ${pkg.sourceScan.chunks.length} Teilpakete (≤ 18 GB) aufteilen`
                        : `Split into ${pkg.sourceScan.chunks.length} parts (≤ 18 GB)`
                    }}
                  </button>
                </div>

                <div
                  v-if="pkg.built"
                  class="text-[11px] font-mono bg-success/8 border border-success/25 rounded-lg p-2 space-y-0.5"
                >
                  <div class="flex flex-wrap gap-x-4 gap-y-0.5">
                    <span><b>Oxum:</b> {{ pkg.built.payload_oxum }}</span>
                    <span><b>MD5:</b> {{ pkg.built.archive_md5 }}</span>
                  </div>
                  <div class="truncate"><b>SHA-256:</b> {{ pkg.built.archive_sha256 }}</div>
                  <div v-if="pkg.built.provenance_patched_files?.length" class="text-primary">
                    <b>{{ isDe ? "Verweis eingebettet in:" : "Provenance embedded in:" }}</b>
                    {{ pkg.built.provenance_patched_files.join(", ") }}
                  </div>
                </div>

                <div
                  v-if="pkg.verificationError"
                  class="text-[11px] bg-error/10 border border-error/30 text-error rounded-lg p-2 font-medium"
                >
                  ❌ {{ pkg.verificationError }}
                </div>
              </div>
            </div>
          </section>

          <!-- SECTION C: COLLAPSIBLE DETAILS (bag-info.txt metadata, Provenance, Preview & Single Steps) -->
          <details class="bg-base-100 border border-base-300 rounded-xl shadow-2xs overflow-hidden">
            <summary class="px-5 py-3 cursor-pointer font-bold text-xs flex items-center justify-between bg-base-200/40 hover:bg-base-200/70 transition-colors">
              <span>
                ⚙️
                {{
                  isDe
                    ? "Erweiterte BagIt-Metadaten, mitreisende Verweise (OBJ/PLY/GLB), Vorschau & Einzelschritte"
                    : "Advanced BagIt Metadata, Embedded Provenance (OBJ/PLY/GLB), Previews & Manual Steps"
                }}
              </span>
              <span class="text-[11px] font-normal text-base-content/60">
                {{ groupMeta.centralPackageBaseName }}.tar.gz
              </span>
            </summary>

            <div class="p-4 sm:p-5 space-y-4 border-t border-base-300">
              <!-- Extra Metadata Fields -->
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">
                    {{ isDe ? "Zentrales Paket (1 of N)" : "Central Package (1 of N)" }}
                  </label>
                  <input v-model="groupMeta.centralPackageBaseName" type="text" class="input input-bordered input-sm font-mono text-xs" />
                </div>
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">CARARE XML (in data/)</label>
                  <input v-model="groupMeta.xmlFilename" type="text" class="input input-bordered input-sm font-mono text-xs" />
                </div>
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">{{ isDe ? "Objekt-Permalink / URI" : "Object Permalink / URI" }}</label>
                  <input v-model="groupMeta.objectUri" type="text" class="input input-bordered input-sm font-mono text-xs" placeholder="https://id.smb.museum/object/..." />
                </div>
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">Source-Organization</label>
                  <input v-model="groupMeta.sourceOrganization" type="text" class="input input-bordered input-sm text-xs" />
                </div>
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">Organization-Address</label>
                  <input v-model="groupMeta.organizationAddress" type="text" class="input input-bordered input-sm text-xs" />
                </div>
                <div class="form-control space-y-1">
                  <label class="text-xs font-semibold">Contact-Name / Contact-Email</label>
                  <div class="grid grid-cols-2 gap-1.5">
                    <input v-model="groupMeta.contactName" type="text" class="input input-bordered input-sm text-xs" placeholder="Name" />
                    <input v-model="groupMeta.contactEmail" type="email" class="input input-bordered input-sm text-xs" placeholder="E-Mail" />
                  </div>
                </div>
                <div v-if="mode === 'standalone'" class="form-control space-y-1">
                  <label class="text-xs font-semibold">External-Identifier (Campaign/Project ID)</label>
                  <input v-model="groupMeta.externalIdentifier" type="text" class="input input-bordered input-sm font-mono text-xs" placeholder="HERMES-2026-01" />
                </div>
              </div>

              <!-- Embedded Provenance -->
              <div class="p-3.5 rounded-xl bg-base-200/40 border border-base-300 space-y-2">
                <label class="flex items-start gap-2.5 cursor-pointer text-xs">
                  <input v-model="groupMeta.embedProvenance" type="checkbox" class="checkbox checkbox-sm checkbox-primary mt-0.5" />
                  <div>
                    <div class="font-bold">
                      {{ isDe ? "Mitreisende Verweise in OBJ, PLY & GLB einbetten (zerstörungsfrei)" : "Embed traveling provenance in OBJ, PLY & GLB (non-destructive)" }}
                    </div>
                    <div class="text-base-content/65">
                      {{ isDe ? "Quelldateien auf der Festplatte werden nie verändert." : "Source files on disk are never modified." }}
                    </div>
                  </div>
                </label>

                <div v-if="groupMeta.embedProvenance" class="pl-7 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div class="space-y-1">
                    <label class="flex items-center gap-2 cursor-pointer text-xs">
                      <input v-model="groupMeta.containsSimulatedGeometry" type="checkbox" class="checkbox checkbox-xs checkbox-primary" />
                      <span>{{ isDe ? "Enthält simulierte Geometrie (DAP-3)" : "Contains simulated geometry (DAP-3)" }}</span>
                    </label>
                    <input
                      v-if="groupMeta.containsSimulatedGeometry"
                      v-model="groupMeta.simulatedGeometryNote"
                      type="text"
                      class="input input-bordered input-xs w-full text-xs"
                      placeholder="hole filling, see DAP-3"
                    />
                  </div>
                  <div class="space-y-1">
                    <label class="flex items-center gap-2 cursor-pointer text-xs">
                      <input v-model="groupMeta.normalizeSingleObjName" type="checkbox" class="checkbox checkbox-xs checkbox-primary" />
                      <span>{{ isDe ? "OBJ-Objektname (o ...) bei Einzel-Mesh normieren" : "Normalize single-mesh OBJ o-name" }}</span>
                    </label>
                    <label v-if="isRepoMode" class="flex items-center gap-2 cursor-pointer text-xs">
                      <input v-model="syncFileDoisToCarare" type="checkbox" class="checkbox checkbox-xs checkbox-primary" />
                      <span>{{ isDe ? "Verifizierte Datei-DOIs / Links in CARARE <digitalResource> übernehmen" : "Sync verified File DOIs / links to CARARE <digitalResource>" }}</span>
                    </label>
                  </div>
                </div>
              </div>

              <!-- Live Tag File Preview -->
              <div class="space-y-2">
                <div class="flex items-center gap-1.5 border-b border-base-300 pb-1.5">
                  <button type="button" class="btn btn-xs" :class="previewTab === 'baginfo' ? 'btn-primary' : 'btn-ghost'" @click="previewTab = 'baginfo'">bag-info.txt</button>
                  <button v-if="isRepoMode" type="button" class="btn btn-xs" :class="previewTab === 'fetch' ? 'btn-primary' : 'btn-ghost'" @click="previewTab = 'fetch'">fetch.txt</button>
                  <button type="button" class="btn btn-xs" :class="previewTab === 'readme' ? 'btn-primary' : 'btn-ghost'" @click="previewTab = 'readme'">data/README.txt</button>
                </div>
                <pre class="p-3 rounded-xl bg-base-200/70 border border-base-300 text-[11px] font-mono overflow-x-auto max-h-44 whitespace-pre-wrap">{{ currentPreviewText }}</pre>
              </div>

              <!-- Manual Single-Step Buttons (Power Users) -->
              <div class="pt-2 border-t border-base-300 space-y-2">
                <div class="text-[11px] font-bold uppercase tracking-wider text-base-content/55">
                  {{ isDe ? "Einzelschritte (Expertensteuerung)" : "Manual Individual Steps" }}
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-xs btn-outline" :disabled="!canBuildDataPackages || isBusy" @click="buildAllDataPackages">
                    ⚙️ {{ isDe ? `Nur Pakete 2..${totalBags} bauen` : `Build 2..${totalBags} only` }}
                  </button>
                  <button v-if="isRepoMode" type="button" class="btn btn-xs btn-outline" :disabled="!canUploadDataPackages || isBusy" @click="uploadDataPackagesToActiveRepo">
                    ⬆️ {{ isDe ? "Nur Pakete 2..N hochladen" : "Upload 2..N only" }}
                  </button>
                  <button v-if="isRepoMode" type="button" class="btn btn-xs btn-outline" :disabled="!canVerifyWithActiveRepo || isBusy" @click="verifyFilesWithActiveRepo">
                    🔍 {{ isDe ? "Nur MD5 & Links prüfen" : "Verify MD5 & Links" }}
                  </button>
                  <button type="button" class="btn btn-xs btn-outline" :disabled="!canBuildCentralPackage || isBusy" @click="buildCentralPackage">
                    📦 {{ isDe ? "Nur Paket 1 bauen" : "Build Package 1" }}
                  </button>
                  <button v-if="isRepoMode" type="button" class="btn btn-xs btn-outline" :disabled="!canUploadCentralPackage || isBusy" @click="uploadCentralPackageToActiveRepo">
                    🚀 {{ isDe ? "Nur Paket 1 hochladen" : "Upload Package 1" }}
                  </button>
                </div>
              </div>
            </div>
          </details>
        </div>

        <!-- STICKY PRIMARY ACTION FOOTER -->
        <div
          class="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-base-300 bg-base-200/75 shrink-0 flex-wrap"
        >
          <button
            type="button"
            class="btn btn-xs btn-ghost text-base-content/65 hover:text-primary"
            :disabled="isBusy"
            @click="$emit('legacy-zip-export')"
          >
            {{
              isDe
                ? "Leichtes Metadaten-BagIt (.zip)"
                : "Lightweight Metadata BagIt (.zip)"
            }}
          </button>

          <div class="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              class="btn btn-sm btn-outline"
              :disabled="isBusy"
              @click="emitClose"
            >
              {{ isDe ? "Schließen" : "Close" }}
            </button>

            <button
              type="button"
              class="btn btn-sm btn-primary font-bold shadow-md shadow-primary/20 gap-2"
              :disabled="!canRunFullPipeline || isBusy"
              @click="runFullGuidedPipeline"
              :title="fullPipelineDisabledReason"
            >
              <span v-if="isBusy" class="loading loading-spinner loading-xs"></span>
              <span v-else>🚀</span>
              <span>{{
                mode === "zenodo"
                  ? isDe
                    ? `Kompletten ${zenodoConfig.shortName}-Workflow starten`
                    : `Run Full ${zenodoConfig.shortName} Workflow`
                  : mode === "repository"
                    ? isDe
                      ? `Kompletten ${dataverseConfig.shortName}-Workflow starten`
                      : `Run Full ${dataverseConfig.shortName} Workflow`
                    : isDe
                      ? "Standalone BagIt-Archiv erstellen"
                      : "Build Standalone BagIt Archive"
              }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { isTauri, openExternalUrl } from "../utils/platform.js";
import {
  BONNDATA_TEMPLATE_CONFIG,
  BONNDATA_LICENSES,
  DFG_SUBJECT_REFINEMENTS,
  buildBonnDataJson,
  extractBonnDataAuthorCandidates,
  mapLicence,
} from "../utils/bonndataExporter.js";
import { apiCredentials } from "../utils/sharedState.js";
import {
  resolveDataverseConfig,
  resolveZenodoConfig,
  getEnabledRepositoryPlugins,
} from "../utils/repositoryPlugins.js";
import {
  buildZenodoMetadataPayload,
  buildZenodoFileDownloadUrl,
  verifyZenodoFilesAgainstLocal,
} from "../utils/zenodoExporter.js";
import {
  HERMES_VERSION,
  formatBagSize,
  normalizeDoiToPid,
  inferDefaultPackagePlan,
  buildDataPackageBagInfo,
  buildCentralPackageBagInfo,
  buildFetchTxt,
  buildCentralReadmeTxt,
  buildProvenanceConfigForPackage,
  verifyBonnDataFilesAgainstLocal,
  buildFallbackCarareXml,
} from "../utils/bagitMultiPackage.js";

const TOKEN_STORAGE_KEY = "hermes_bonndata_api_token";
const ALIAS_STORAGE_KEY = "hermes_bonndata_alias";
const ZENODO_TOKEN_STORAGE_KEY = "hermes_zenodo_api_token";
const ZENODO_COMMUNITY_STORAGE_KEY = "hermes_zenodo_community";

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  currentLocale: { type: String, default: "de" },
  defaultMetadataLanguage: { type: String, default: "de" },
  exportData: { type: Object, default: () => ({}) },
  getXmlString: { type: Function, required: true },
});

const emit = defineEmits(["close", "legacy-zip-export", "apply-file-dois", "open-settings"]);

const isDe = computed(() => props.currentLocale === "de");
const desktopMode = computed(() => isTauri());

// Modular Repository Plugin state (Dataverse/BonnData + Zenodo + Standalone)
const enabledRepoPlugins = computed(() => getEnabledRepositoryPlugins(apiCredentials));
const isDataversePluginEnabled = computed(() => Boolean(apiCredentials.bonnDataExportEnabled));
const isZenodoPluginEnabled = computed(() => Boolean(apiCredentials.zenodoExportEnabled));
const dataverseConfig = computed(() => resolveDataverseConfig(apiCredentials));
const zenodoConfig = computed(() => resolveZenodoConfig(apiCredentials));

const resolveInitialMode = () => {
  if (apiCredentials.bonnDataExportEnabled) return "repository";
  if (apiCredentials.zenodoExportEnabled) return "zenodo";
  return "standalone";
};
const mode = ref(resolveInitialMode()); // "repository" (Dataverse) | "zenodo" | "standalone"
const isRepoMode = computed(() => mode.value === "repository" || mode.value === "zenodo");
const syncValidMode = () => {
  if (mode.value === "repository" && !isDataversePluginEnabled.value) {
    mode.value = isZenodoPluginEnabled.value ? "zenodo" : "standalone";
  } else if (mode.value === "zenodo" && !isZenodoPluginEnabled.value) {
    mode.value = isDataversePluginEnabled.value ? "repository" : "standalone";
  }
};
watch([isDataversePluginEnabled, isZenodoPluginEnabled], syncValidMode);

const outputDir = ref("");
const groupMeta = ref({});
const dataPackages = ref([]);
const centralBuilt = ref(null);
const centralRemoteResult = ref(null);
const previewTab = ref("baginfo");
const syncFileDoisToCarare = ref(true);

const bonnDataBaseUrl = computed(() => dataverseConfig.value.baseUrl);
const apiToken = ref("");
const showToken = ref(false);
const rememberTokenLocally = ref(false);
const connectedUser = ref("");
const connectedUserProfile = ref({
  identifier: "",
  displayName: "",
  email: "",
  affiliation: "",
});
const dataverseAlias = ref("bcdh");
const availableDataverses = ref([...BONNDATA_TEMPLATE_CONFIG.fallbackDataverses]);

// Zenodo Plugin state
const zenodoToken = ref("");
const showZenodoToken = ref(false);
const rememberZenodoTokenLocally = ref(false);
const zenodoCommunity = ref("");
const zenodoDepositionId = ref("");
const zenodoBucketUrl = ref("");
const zenodoDraftHtmlUrl = ref("");
const zenodoDraftSummary = ref("");
const allowedLanguages = ref([
  { locale: "en", title: "English" },
  { locale: "de-DE", title: "German (Germany)" },
]);
const selectedLanguage = ref("en");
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
watch(
  authorCandidates,
  (list) => {
    if (selectedAuthorKeys.value.length === 0 && list.length > 0) {
      syncAuthorSelectionFromProject();
    } else {
      // Keep existing choices for still-present candidates; auto-apply defaults for newly added ones
      const validKeys = new Set(list.map((c) => c.key));
      selectedAuthorKeys.value = selectedAuthorKeys.value.filter((k) => validKeys.has(k));
    }
  },
  { immediate: true },
);
watch(selectedLicense, (newLicName) => {
  const found = BONNDATA_LICENSES.find((l) => l.name === newLicName);
  if (groupMeta.value) {
    groupMeta.value.licence = found?.uri
      ? found.uri.replace(/^http:\/\//i, "https://")
      : "";
    groupMeta.value.missingLicence = !groupMeta.value.licence;
  }
});
const draftRemoteSummary = ref("");
const draftNumericId = ref(null);

const isBusy = ref(false);
const errorBanner = ref("");
const pipelineCompleteBanner = ref("");
const showLog = ref(false);
const activityLog = ref([]);

// Stepper state: 'pending' | 'running' | 'done' | 'error'
const stepStatus = ref({
  draft: "pending",
  buildData: "pending",
  uploadData: "pending",
  verify: "pending",
  central: "pending",
});

const progressState = ref({
  active: false,
  headline: "",
  packageName: "",
  currentFile: "",
  pkgBytesProcessed: 0,
  pkgTotalBytes: 0,
  bytesPerSec: 0,
  pipelineWeightBase: 0, // 0..100
  pipelineWeightSpan: 100, // 0..100
});

let unlistenProgress = null;

const appendLog = (text, level = "info") => {
  const time = new Date().toTimeString().slice(0, 8);
  activityLog.value.push({ time, text, level });
};

const loadStoredBonnDataPrefs = () => {
  try {
    const localTok = localStorage.getItem(TOKEN_STORAGE_KEY);
    const sessTok = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (localTok) {
      apiToken.value = localTok;
      rememberTokenLocally.value = true;
    } else if (sessTok) {
      apiToken.value = sessTok;
      rememberTokenLocally.value = false;
    }
    dataverseAlias.value =
      localStorage.getItem(ALIAS_STORAGE_KEY) ||
      dataverseConfig.value.defaultAlias ||
      "bcdh";

    const localZenTok = localStorage.getItem(ZENODO_TOKEN_STORAGE_KEY);
    const sessZenTok = sessionStorage.getItem(ZENODO_TOKEN_STORAGE_KEY);
    if (localZenTok) {
      zenodoToken.value = localZenTok;
      rememberZenodoTokenLocally.value = true;
    } else if (sessZenTok) {
      zenodoToken.value = sessZenTok;
      rememberZenodoTokenLocally.value = false;
    }
    zenodoCommunity.value = localStorage.getItem(ZENODO_COMMUNITY_STORAGE_KEY) || "";
  } catch {
    // ignore storage errors
  }
};

const persistZenodoToken = () => {
  const val = zenodoToken.value || "";
  try {
    if (rememberZenodoTokenLocally.value && val) {
      localStorage.setItem(ZENODO_TOKEN_STORAGE_KEY, val);
      sessionStorage.removeItem(ZENODO_TOKEN_STORAGE_KEY);
    } else if (val) {
      sessionStorage.setItem(ZENODO_TOKEN_STORAGE_KEY, val);
      localStorage.removeItem(ZENODO_TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.removeItem(ZENODO_TOKEN_STORAGE_KEY);
      localStorage.removeItem(ZENODO_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
};

watch([zenodoToken, rememberZenodoTokenLocally], persistZenodoToken);
watch(zenodoCommunity, (val) => {
  try {
    localStorage.setItem(ZENODO_COMMUNITY_STORAGE_KEY, String(val || "").trim());
  } catch {
    // ignore
  }
});

const clearStoredZenodoToken = () => {
  zenodoToken.value = "";
  rememberZenodoTokenLocally.value = false;
  persistZenodoToken();
};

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
    // ignore
  }
};

watch([apiToken, rememberTokenLocally], persistToken);

watch(dataverseAlias, (val) => {
  try {
    if (val?.trim()) localStorage.setItem(ALIAS_STORAGE_KEY, val.trim());
  } catch {
    // ignore
  }
});

const clearStoredToken = () => {
  apiToken.value = "";
  rememberTokenLocally.value = false;
  connectedUser.value = "";
  persistToken();
};

const resetStepStatuses = () => {
  stepStatus.value = {
    draft:
      mode.value === "zenodo"
        ? zenodoDepositionId.value.trim()
          ? "done"
          : "pending"
        : normalizedDatasetPid.value
          ? "done"
          : "pending",
    buildData: allActiveDataBuilt.value ? "done" : "pending",
    uploadData: allActiveDataVerified.value ? "done" : "pending",
    verify: allActiveDataVerified.value ? "done" : "pending",
    central: isRepoMode.value
      ? centralRemoteResult.value
        ? "done"
        : "pending"
      : centralBuilt.value
        ? "done"
        : "pending",
  };
};

const reinitializeFromRecord = () => {
  const plan = inferDefaultPackagePlan(props.exportData);
  groupMeta.value = plan.groupMeta;
  dataPackages.value = plan.dataPackages;
  centralBuilt.value = null;
  centralRemoteResult.value = null;
  draftRemoteSummary.value = "";
  draftNumericId.value = null;
  errorBanner.value = "";
  pipelineCompleteBanner.value = "";

  const rawLic =
    props.exportData?.collectionForm?.["rights.licence"] ||
    props.exportData?.globalRights?.licence ||
    "";
  const mapped = mapLicence(rawLic, { strict: true });
  selectedLicense.value = mapped ? mapped.name : "";
  resetStepStatuses();
};

const applyPreset = (presetType) => {
  const plan = inferDefaultPackagePlan(props.exportData);
  if (presetType === "single") {
    const base = groupMeta.value.bagGroupIdentifier || plan.groupMeta.bagGroupIdentifier || "Dataset";
    dataPackages.value = [
      {
        id: "single_pkg",
        enabled: true,
        baseName: base,
        packageRole: "research data package",
        repoFolder: "01_3D_Models",
        derivedFrom: "",
        description: "Primary 3D / excavation data package",
        linkedDigitalResourceId: plan.dataPackages[0]?.linkedDigitalResourceId || "",
        sourcePaths: [],
        built: null,
        remote: null,
        verified: false,
        verificationError: "",
      },
    ];
  } else {
    dataPackages.value = plan.dataPackages;
  }
  centralBuilt.value = null;
  centralRemoteResult.value = null;
  resetStepStatuses();
};

watch(
  () => props.isOpen,
  (openNow) => {
    if (!openNow) return;
    loadStoredBonnDataPrefs();
    syncValidMode();
    if (enabledRepoPlugins.value.length === 0) {
      mode.value = "standalone";
    }
    syncAuthorSelectionFromProject();
    if (!groupMeta.value?.bagGroupIdentifier || dataPackages.value.length === 0) {
      reinitializeFromRecord();
    }
    errorBanner.value = "";
    if (mode.value === "repository" && apiToken.value.trim() && !connectedUser.value) {
      verifyBonnDataConnection({ silent: true });
    }
  },
);

watch(mode, (newMode) => {
  if (newMode === "standalone" && previewTab.value === "fetch") {
    previewTab.value = "baginfo";
  }
  resetStepStatuses();
});

const activeDataPackages = computed(() =>
  dataPackages.value.filter((p) => p.enabled),
);

const totalBags = computed(() => activeDataPackages.value.length + 1);

const getBagCountLabel = (pkg) => {
  if (!pkg.enabled) return "—";
  const idx = activeDataPackages.value.findIndex((p) => p.id === pkg.id);
  return `${idx + 2} of ${totalBags.value}`;
};

const BONNDATA_API_MAX_BYTES = 20 * 1024 * 1024 * 1024; // 20 GiB official BonnData API limit
const BONNDATA_SPLIT_CHUNK_BYTES = 18 * 1024 * 1024 * 1024; // 18 GiB safe chunk target

const digitalResources = computed(() => {
  const items = props.exportData?.digitalItems || [];
  const seen = new Set();
  return items.map((d, idx) => {
    const recId = String(d?.["recordInformation.id"] || "").trim();
    const appId = String(d?.["appellation.id"] || "").trim();
    const baseId = recId || appId || String(d?.id || "").trim() || `dr-idx-${idx}`;
    const uniqueId = seen.has(baseId) ? `${baseId}#${idx + 1}` : baseId;
    seen.add(uniqueId);

    const rawName = d?.["appellation.name"];
    const title =
      typeof rawName === "string"
        ? rawName
        : Array.isArray(rawName)
          ? rawName[0]?._value || rawName[0]?.name || ""
          : rawName?._value || "";
    const shortTitle = title.length > 52 ? `${title.slice(0, 50).trim()}…` : title;
    return {
      id: uniqueId,
      recordId: recId,
      label: shortTitle ? `[${uniqueId}] ${shortTitle}` : uniqueId,
    };
  });
});

const normalizedDatasetPid = computed(() =>
  normalizeDoiToPid(groupMeta.value?.externalIdentifier || ""),
);

const bonnDataDraftUrl = computed(() => {
  if (!normalizedDatasetPid.value) return "";
  return `${bonnDataBaseUrl.value}/dataset.xhtml?persistentId=${encodeURIComponent(normalizedDatasetPid.value)}&version=DRAFT`;
});

const pipelineSteps = computed(() => {
  if (mode.value === "standalone") {
    return [
      { key: "buildData", label: isDe.value ? "Datenpakete bauen" : "Build Data Bags", status: stepStatus.value.buildData },
      { key: "central", label: isDe.value ? "Gesamtpaket 1 of N" : "Central Bag 1 of N", status: stepStatus.value.central },
      { key: "done", label: isDe.value ? "Abgeschlossen" : "Complete", status: centralBuilt.value ? "done" : "pending" },
    ];
  }
  return [
    { key: "draft", label: isDe.value ? "Entwurf" : "Draft", status: stepStatus.value.draft },
    { key: "buildData", label: isDe.value ? "Pakete bauen" : "Build Bags", status: stepStatus.value.buildData },
    { key: "uploadData", label: isDe.value ? "Upload 2..N" : "Upload 2..N", status: stepStatus.value.uploadData },
    { key: "verify", label: isDe.value ? "MD5 & DOIs" : "Verify MD5", status: stepStatus.value.verify },
    { key: "central", label: isDe.value ? "Paket 1 & Upload" : "Bag 1 & Upload", status: stepStatus.value.central },
  ];
});

const stepBadgeClass = (status) => {
  if (status === "running") return "bg-primary/12 border-primary text-primary";
  if (status === "done") return "bg-success/10 border-success/40 text-success";
  if (status === "error") return "bg-error/10 border-error/40 text-error";
  return "bg-base-200/50 border-base-300 text-base-content/60";
};

const currentStreamPercent = computed(() => {
  const tot = progressState.value.pkgTotalBytes;
  if (!tot) return 0;
  return Math.min(100, Math.round((progressState.value.pkgBytesProcessed / tot) * 100));
});

const overallPipelinePercent = computed(() => {
  if (!progressState.value.active) {
    if (pipelineCompleteBanner.value) return 100;
    const steps = pipelineSteps.value;
    const done = steps.filter((s) => s.status === "done").length;
    return steps.length ? Math.round((done / steps.length) * 100) : 0;
  }
  const subFrac =
    progressState.value.pkgTotalBytes > 0
      ? Math.min(1, progressState.value.pkgBytesProcessed / progressState.value.pkgTotalBytes)
      : 0.25;
  return Math.min(
    99,
    Math.round(
      progressState.value.pipelineWeightBase +
        progressState.value.pipelineWeightSpan * subFrac,
    ),
  );
});

const formattedSpeed = computed(() => {
  const bps = progressState.value.bytesPerSec;
  if (!bps || bps < 1024) return "";
  if (bps >= 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
  return `${(bps / 1024).toFixed(0)} KB/s`;
});

const formattedEta = computed(() => {
  const bps = progressState.value.bytesPerSec;
  const remaining = Math.max(
    0,
    progressState.value.pkgTotalBytes - progressState.value.pkgBytesProcessed,
  );
  if (!bps || bps < 1024 || remaining <= 0) return "";
  const secs = Math.ceil(remaining / bps);
  if (secs < 60) return `~${secs} s`;
  const mins = Math.floor(secs / 60);
  const remS = secs % 60;
  return `~${mins}m ${remS}s`;
});

const canBuildDataPackages = computed(
  () =>
    desktopMode.value &&
    Boolean(outputDir.value.trim()) &&
    activeDataPackages.value.length > 0 &&
    activeDataPackages.value.every(
      (p) =>
        p.baseName.trim() &&
        (Boolean(p.built) ||
          (Array.isArray(p.sourcePaths) && p.sourcePaths.length > 0)),
    ),
);

const allActiveDataBuilt = computed(
  () =>
    activeDataPackages.value.length > 0 &&
    activeDataPackages.value.every((p) => Boolean(p.built)),
);

const allActiveDataVerified = computed(
  () =>
    activeDataPackages.value.length > 0 &&
    activeDataPackages.value.every(
      (p) => p.verified && Boolean(p.remote?.persistentId || p.remote?.downloadUrl),
    ),
);

const canUploadDataPackages = computed(() => {
  if (!desktopMode.value || !allActiveDataBuilt.value) return false;
  if (mode.value === "zenodo") {
    return Boolean(zenodoToken.value.trim()) && Boolean(zenodoDepositionId.value.trim());
  }
  return Boolean(apiToken.value.trim()) && Boolean(normalizedDatasetPid.value);
});

const canVerifyWithActiveRepo = computed(() => {
  if (!allActiveDataBuilt.value) return false;
  if (mode.value === "zenodo") {
    return Boolean(zenodoToken.value.trim()) && Boolean(zenodoDepositionId.value.trim());
  }
  return Boolean(apiToken.value.trim()) && Boolean(normalizedDatasetPid.value);
});

const canUploadCentralPackage = computed(() => {
  if (!centralBuilt.value) return false;
  if (mode.value === "zenodo") {
    return Boolean(zenodoToken.value.trim()) && Boolean(zenodoDepositionId.value.trim());
  }
  return Boolean(apiToken.value.trim()) && Boolean(normalizedDatasetPid.value);
});

const canBuildCentralPackage = computed(() => {
  if (!desktopMode.value || !outputDir.value.trim()) return false;
  if (!groupMeta.value?.centralPackageBaseName?.trim()) return false;
  if (!allActiveDataBuilt.value) return false;
  if (isRepoMode.value) return allActiveDataVerified.value;
  return true;
});

const canRunFullPipeline = computed(() => {
  if (!canBuildDataPackages.value) return false;
  if (!groupMeta.value?.centralPackageBaseName?.trim()) return false;
  if (mode.value === "repository") {
    return Boolean(apiToken.value.trim()) && Boolean(dataverseAlias.value.trim());
  }
  if (mode.value === "zenodo") {
    return Boolean(zenodoToken.value.trim());
  }
  return true;
});

const fullPipelineDisabledReason = computed(() => {
  if (!desktopMode.value) return isDe.value ? "Desktop-App erforderlich" : "Desktop app required";
  if (mode.value === "repository" && !apiToken.value.trim()) {
    return isDe.value
      ? `Bitte zuerst ${dataverseConfig.value.shortName} API-Token eingeben`
      : `Please enter ${dataverseConfig.value.shortName} API token`;
  }
  if (mode.value === "zenodo" && !zenodoToken.value.trim()) {
    return isDe.value ? "Bitte zuerst Zenodo Personal Access Token eingeben" : "Please enter Zenodo Personal Access Token";
  }
  if (!outputDir.value.trim()) {
    return isDe.value ? "Bitte lokalen Zielordner wählen" : "Please choose local output directory";
  }
  if (!activeDataPackages.value.every((p) => p.built || p.sourcePaths.length > 0)) {
    return isDe.value
      ? "Bitte für jedes aktive Datenpaket einen Quellordner oder Dateien wählen"
      : "Please select source folder or files for every active data package";
  }
  return "";
});

const currentPreviewText = computed(() => {
  if (!groupMeta.value?.bagGroupIdentifier) return "";
  const effectiveBagMode = isRepoMode.value ? "repository" : "standalone";
  if (previewTab.value === "baginfo") {
    return buildCentralPackageBagInfo(groupMeta.value, activeDataPackages.value, {
      mode: effectiveBagMode,
      hermesVersion: HERMES_VERSION,
    });
  }
  if (previewTab.value === "fetch") {
    const txt = buildFetchTxt(activeDataPackages.value, bonnDataBaseUrl.value);
    return (
      txt ||
      (isDe.value
        ? "(Wird automatisch nach Upload & MD5-Verifikation der Datenpakete gefüllt.)"
        : "(Auto-populated after data package upload & MD5 verification.)")
    );
  }
  return buildCentralReadmeTxt(groupMeta.value, activeDataPackages.value, {
    xmlFilename: groupMeta.value.xmlFilename,
    mode: mode.value,
    hermesVersion: HERMES_VERSION,
  });
});

const emitClose = () => {
  if (!isBusy.value) emit("close");
};

const handleEscape = (e) => {
  if (e.key === "Escape" && props.isOpen) emitClose();
};

onMounted(async () => {
  window.addEventListener("keydown", handleEscape);
  if (isTauri()) {
    unlistenProgress = await listen("bagit-progress", (event) => {
      const p = event.payload || {};
      progressState.value.active = true;
      progressState.value.packageName = p.package_name || progressState.value.packageName;
      progressState.value.currentFile = p.filename || "";
      progressState.value.pkgBytesProcessed =
        p.package_bytes_processed ?? p.bytes_processed ?? 0;
      progressState.value.pkgTotalBytes =
        p.package_total_bytes ?? p.total_bytes ?? 0;
      progressState.value.bytesPerSec = p.bytes_per_sec || 0;
    });
  }
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleEscape);
  if (typeof unlistenProgress === "function") unlistenProgress();
});

const pickOutputDirectory = async () => {
  const selected = await open({ directory: true, multiple: false });
  if (typeof selected === "string" && selected) outputDir.value = selected;
};

const scanPackageSourceSize = async (pkg) => {
  if (!desktopMode.value || !pkg?.sourcePaths?.length) {
    pkg.sourceScan = null;
    return;
  }
  try {
    const plan = await invoke("plan_source_split_chunks", {
      sourcePaths: pkg.sourcePaths,
      maxChunkBytes: BONNDATA_SPLIT_CHUNK_BYTES,
    });
    pkg.sourceScan = plan;
  } catch (err) {
    console.warn("Source scan notice:", err);
    pkg.sourceScan = null;
  }
};

const pickSourceFolder = async (pkg) => {
  const selected = await open({ directory: true, multiple: false });
  if (typeof selected === "string" && selected) {
    pkg.sourcePaths = [selected];
    pkg.includeRelPaths = null;
    pkg.built = null;
    pkg.verified = false;
    pkg.verificationError = "";

    // If working on a fresh/empty HERMES form, auto-name the package & group from the picked folder!
    const folderName = selected.split(/[/\\]/).filter(Boolean).pop() || "";
    if (
      folderName &&
      (!groupMeta.value.bagGroupIdentifier ||
        groupMeta.value.bagGroupIdentifier.startsWith("OBJ_001"))
    ) {
      const safe = folderName.replace(/[^A-Za-z0-9._-]+/g, "_");
      groupMeta.value.bagGroupIdentifier = safe;
      groupMeta.value.inventoryNumber = safe;
      groupMeta.value.objectTitle = folderName;
      groupMeta.value.centralPackageBaseName = `CARARE_${safe}_BagIt`;
      groupMeta.value.xmlFilename = `${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_CARARE_${safe}_v1.xml`;
      if (pkg.id === "single_pkg" || pkg.baseName.startsWith("OBJ_001")) {
        pkg.baseName = safe;
      }
    }
    await scanPackageSourceSize(pkg);
    resetStepStatuses();
  }
};

const pickSourceFiles = async (pkg) => {
  const selected = await open({ directory: false, multiple: true });
  if (Array.isArray(selected) && selected.length > 0) {
    pkg.sourcePaths = selected;
  } else if (typeof selected === "string" && selected) {
    pkg.sourcePaths = [selected];
  } else {
    return;
  }
  pkg.includeRelPaths = null;
  pkg.built = null;
  pkg.verified = false;
  pkg.verificationError = "";
  await scanPackageSourceSize(pkg);
  resetStepStatuses();
};

const pickExistingTarGz = async (pkg) => {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: "BagIt Archive (.tar.gz)", extensions: ["gz", "tgz"] }],
  });
  if (typeof selected !== "string" || !selected) return;

  isBusy.value = true;
  errorBanner.value = "";
  progressState.value.active = true;
  progressState.value.headline = isDe.value
    ? `Lokales Archiv prüfen & hashen: ${selected.split(/[/\\]/).pop()}`
    : `Inspecting & hashing local archive: ${selected.split(/[/\\]/).pop()}`;
  try {
    const res = await invoke("inspect_existing_bag_targz", {
      archivePath: selected,
    });
    pkg.built = res;
    pkg.sourcePaths = [];
    pkg.includeRelPaths = null;
    pkg.sourceScan = null;
    pkg.verified = false;
    pkg.remote = null;
    pkg.verificationError = "";
    const stripped = res.archive_filename.replace(/\.tar\.gz$/i, "").replace(/\.tgz$/i, "");
    if (stripped) pkg.baseName = stripped;
    if (!outputDir.value.trim()) {
      const parentDir = selected.replace(/[/\\][^/\\]+$/, "");
      if (parentDir) outputDir.value = parentDir;
    }
    appendLog(
      `📦 Vorhandenes Archiv übernommen: ${res.archive_filename} (${formatBagSize(res.archive_size_bytes)}, MD5 ${res.archive_md5.slice(0, 10)}…)`,
      "success",
    );
    resetStepStatuses();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const inferRepoFolderForPackage = (pkg, drLabel = "") => {
  const blob = `${pkg?.baseName || ""} ${pkg?.packageRole || ""} ${drLabel || ""}`.toLowerCase();
  if (/photo|image|foto|bild|raw|texture/i.test(blob)) return "03_Photogrammetry_Images";
  if (/tls|e57|laser|pointcloud|punktwolke|lidar/i.test(blob)) return "02_TLS_Pointcloud";
  if (/geod|survey|passpunkt|festpunkt|gcp|dgps|gnss|reference/i.test(blob)) return "04_Geodetic_Survey";
  return "01_3D_Models";
};

const onLinkedDigitalResourceChanged = (pkg) => {
  if (!pkg) return;
  const dr = digitalResources.value.find((d) => d.id === pkg.linkedDigitalResourceId);
  if (!dr) return;
  if (!pkg.repoFolder || pkg.repoFolder === "01_3D_Models") {
    pkg.repoFolder = inferRepoFolderForPackage(pkg, dr.label);
  }
};

const splitOversizedPackage = (pkgIndex) => {
  const pkg = dataPackages.value[pkgIndex];
  if (!pkg || !pkg.sourceScan || !Array.isArray(pkg.sourceScan.chunks) || pkg.sourceScan.chunks.length < 2) {
    return;
  }
  const chunks = pkg.sourceScan.chunks;
  const labelCounts = {};
  for (const c of chunks) {
    labelCounts[c.label_hint] = (labelCounts[c.label_hint] || 0) + 1;
  }
  // Automatically place split packages into a dedicated clean dataset folder
  const drObj = digitalResources.value.find((d) => d.id === pkg.linkedDigitalResourceId);
  const inferredFolder = inferRepoFolderForPackage(pkg, drObj?.label || "");
  const safePkgDir = String(pkg.baseName || "Split_Dataset").trim().replace(/[^A-Za-z0-9._-]+/g, "_");
  const targetRepoFolder =
    !pkg.repoFolder || pkg.repoFolder === "01_3D_Models"
      ? inferredFolder !== "01_3D_Models"
        ? inferredFolder
        : `01_3D_Models/${safePkgDir}`
      : pkg.repoFolder.trim();

  const labelSeen = {};
  const replacements = chunks.map((chunk, cIdx) => {
    const safeHint = String(chunk.label_hint || `part${String(cIdx + 1).padStart(2, "0")}`)
      .replace(/[^A-Za-z0-9._-]+/g, "_");
    labelSeen[chunk.label_hint] = (labelSeen[chunk.label_hint] || 0) + 1;
    const suffix =
      labelCounts[chunk.label_hint] > 1
        ? `${safeHint}_part${String(labelSeen[chunk.label_hint]).padStart(2, "0")}`
        : safeHint;
    return {
      ...pkg,
      id: `${pkg.id}_split_${cIdx + 1}_${Date.now()}`,
      baseName: `${pkg.baseName.trim()}_${suffix}`,
      repoFolder: targetRepoFolder,
      description: `${pkg.description || pkg.packageRole} (Part ${cIdx + 1}/${chunks.length}: ${suffix}, ${chunk.file_count} files)`,
      sourcePaths: [...pkg.sourcePaths],
      includeRelPaths: [...chunk.rel_paths],
      sourceScan: {
        total_bytes: chunk.total_bytes,
        total_files: chunk.file_count,
        max_single_file_bytes: 0,
        max_single_file_rel: "",
        needs_split: false,
        single_file_exceeds_limit: false,
        chunks: [],
      },
      built: null,
      remote: null,
      verified: false,
      verificationError: "",
    };
  });

  dataPackages.value.splice(pkgIndex, 1, ...replacements);
  appendLog(
    isDe.value
      ? `✂️ "${pkg.baseName}" in ${replacements.length} RFC-8493-Teilpakete (≤ 18 GB) aufgeteilt — alle bleiben mit derselben CARARE DigitalResource verknüpft (<hasPart>).`
      : `✂️ Split "${pkg.baseName}" into ${replacements.length} RFC 8493 parts (≤ 18 GB) — all linked to the same CARARE DigitalResource (<hasPart>).`,
    "success",
  );
  resetStepStatuses();
};

const addCustomDataPackage = () => {
  const n = dataPackages.value.length + 1;
  dataPackages.value.push({
    id: `custom_${Date.now()}`,
    enabled: true,
    baseName: `${groupMeta.value.bagGroupIdentifier || "Object"}_pkg_${n}`,
    packageRole: "additional dataset",
    repoFolder: "01_3D_Models",
    derivedFrom: "",
    description: "Additional 3D / documentation data package",
    linkedDigitalResourceId: "",
    sourcePaths: [],
    built: null,
    remote: null,
    verified: false,
    verificationError: "",
  });
};

const removeDataPackage = (idx) => {
  dataPackages.value.splice(idx, 1);
  resetStepStatuses();
};

const fetchAllowedLanguages = async () => {
  const alias = dataverseAlias.value.trim();
  if (!alias) return;
  try {
    const res = await fetch(
      `${bonnDataBaseUrl.value}/api/dataverses/${encodeURIComponent(alias)}/allowedMetadataLanguages`,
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
    // keep fallback
  }
};

const verifyBonnDataConnection = async ({ silent = false } = {}) => {
  const token = apiToken.value.trim();
  if (!token) return;
  if (!silent) errorBanner.value = "";
  try {
    const meRes = await fetch(`${bonnDataBaseUrl.value}/api/users/:me`, {
      headers: { "X-Dataverse-key": token },
    });
    const meJson = await meRes.json().catch(() => ({}));
    if (!meRes.ok || meJson?.status !== "OK") {
      throw new Error(meJson?.message || `HTTP ${meRes.status}`);
    }
    const meData = meJson.data || {};
    connectedUser.value = meData.identifier || "authenticated";
    const fullName =
      meData.displayName ||
      [meData.firstName, meData.lastName].filter(Boolean).join(" ").trim() ||
      connectedUser.value;
    connectedUserProfile.value = {
      identifier: connectedUser.value,
      displayName: fullName,
      email: String(meData.email || "").trim(),
      affiliation: String(meData.affiliation || "").trim(),
    };
    if (!groupMeta.value.contactName && fullName) {
      groupMeta.value.contactName = fullName;
    }
    if (!groupMeta.value.contactEmail && connectedUserProfile.value.email) {
      groupMeta.value.contactEmail = connectedUserProfile.value.email;
    }

    const dvRes = await fetch(
      `${bonnDataBaseUrl.value}/api/search?q=*&type=dataverse&per_page=100`,
      { headers: { "X-Dataverse-key": token } },
    );
    if (dvRes.ok) {
      const dvJson = await dvRes.json();
      const parsed = (dvJson?.data?.items || [])
        .map((it) => ({
          alias: it.identifier || it.alias || "",
          name: it.name || it.identifier || "",
        }))
        .filter((d) => d.alias);
      if (parsed.length > 0) availableDataverses.value = parsed;
    }
    await fetchAllowedLanguages();
    if (!silent) {
      appendLog(
        isDe.value
          ? `Verbunden mit BonnData als ${connectedUser.value} (${availableDataverses.value.length} Collections)`
          : `Connected to BonnData as ${connectedUser.value} (${availableDataverses.value.length} collections)`,
        "success",
      );
    }
  } catch (err) {
    connectedUser.value = "";
    if (!silent) {
      errorBanner.value = `${isDe.value ? "BonnData-Verbindung fehlgeschlagen" : "BonnData connection failed"}: ${err.message || err}`;
    }
  }
};

const createBonnDataDraftInternal = async () => {
  stepStatus.value.draft = "running";
  progressState.value.headline = isDe.value
    ? "Schritt 1/5: BonnData-Entwurf anlegen..."
    : "Step 1/5: Creating BonnData draft...";
  progressState.value.pipelineWeightBase = 0;
  progressState.value.pipelineWeightSpan = 8;

  const alias = dataverseAlias.value.trim();
  const token = apiToken.value.trim();

  // Auto-fetch user profile (displayName, email, affiliation) if not yet loaded
  // so BonnData required Author & Contact Email always succeed even on a fresh/empty HERMES form!
  if (!connectedUserProfile.value.email) {
    await verifyBonnDataConnection({ silent: true });
  }

  const plannedBagPackages = [
    ...activeDataPackages.value.map((p) => ({
      folder: p.repoFolder || "01_3D_Models",
      filename: `${p.packageName || p.id}.tar.gz`,
      role: p.packageRole || p.packageName || "research data package",
    })),
    {
      folder: "05_Documentation",
      filename: `${groupMeta.value.centralPackageName || "CARARE_BagIt"}.tar.gz`,
      role: "Central RFC 8493 BagIt package (CARARE 2.0.6 XML, DAP-1..5, fetch.txt & SHA-256/SHA-512 manifests)",
    },
  ];

  const payload = buildBonnDataJson({
    ...props.exportData,
    metadataLanguage: selectedLanguage.value,
    licenseOverride: selectedLicense.value,
    selectedAuthorKeys: authorCandidates.value.length > 0 ? selectedAuthorKeys.value : null,
    subjectRefinements: selectedDfgSubject.value ? [selectedDfgSubject.value] : [],
    bagPackages: plannedBagPackages,
    hermesVersion: HERMES_VERSION,
    fallbackMeta: {
      title:
        groupMeta.value.objectTitle &&
        groupMeta.value.objectTitle !== "Heritage_Object"
          ? groupMeta.value.objectTitle
          : groupMeta.value.bagGroupIdentifier || "",
      authorName:
        connectedUserProfile.value.displayName ||
        groupMeta.value.contactName ||
        groupMeta.value.sourceOrganization ||
        "HERMES Data Provider",
      authorAffiliation:
        connectedUserProfile.value.affiliation ||
        groupMeta.value.sourceOrganization ||
        "",
      contactName:
        groupMeta.value.contactName ||
        connectedUserProfile.value.displayName ||
        groupMeta.value.sourceOrganization ||
        "HERMES Data Provider",
      contactEmail:
        groupMeta.value.contactEmail ||
        connectedUserProfile.value.email ||
        "",
    },
  });

  const res = await fetch(
    `${bonnDataBaseUrl.value}/api/dataverses/${encodeURIComponent(alias)}/datasets`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Dataverse-key": token,
      },
      body: JSON.stringify(payload),
    },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.status !== "OK" || !json?.data?.persistentId) {
    stepStatus.value.draft = "error";
    throw new Error(json?.message || `HTTP ${res.status}`);
  }

  draftNumericId.value = json.data.id ?? null;
  groupMeta.value.externalIdentifier = json.data.persistentId;
  groupMeta.value.datasetVersion = "1";
  draftRemoteSummary.value = `${json.data.persistentId} · DRAFT · 0 files`;
  stepStatus.value.draft = "done";
  appendLog(
    isDe.value
      ? `Entwurf in '${alias}' angelegt: ${json.data.persistentId}`
      : `Draft created in '${alias}': ${json.data.persistentId}`,
    "success",
  );
};

const createBonnDataDraft = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  pipelineCompleteBanner.value = "";
  progressState.value.active = true;
  try {
    await createBonnDataDraftInternal();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const inspectExistingDraft = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  try {
    const pid = normalizedDatasetPid.value;
    const res = await fetch(
      `${bonnDataBaseUrl.value}/api/datasets/:persistentId?persistentId=${encodeURIComponent(pid)}`,
      { headers: { "X-Dataverse-key": apiToken.value.trim() } },
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json?.status !== "OK") {
      throw new Error(json?.message || `HTTP ${res.status}`);
    }
    const d = json.data || {};
    draftNumericId.value = d.id ?? null;
    const state = d.latestVersion?.versionState || "UNKNOWN";
    const fileCount = (d.latestVersion?.files || []).length;
    draftRemoteSummary.value = `${pid} · ID #${d.id} · ${state} · ${fileCount} ${isDe.value ? "Datei(en)" : "file(s)"}`;
    stepStatus.value.draft = "done";
    appendLog(`BonnData Draft geprüft: ${draftRemoteSummary.value}`, "success");
  } catch (err) {
    errorBanner.value = String(err?.message || err);
  } finally {
    isBusy.value = false;
  }
};

const deleteCurrentDraft = async () => {
  const pid = normalizedDatasetPid.value;
  if (!pid) return;
  const ok = window.confirm(
    isDe.value
      ? `Unveröffentlichten Entwurf "${pid}" wirklich unwiderruflich auf BonnData löschen?`
      : `Permanently delete unpublished draft "${pid}" on BonnData?`,
  );
  if (!ok) return;

  isBusy.value = true;
  errorBanner.value = "";
  try {
    const token = apiToken.value.trim();
    let targetId = draftNumericId.value;
    if (!targetId) {
      const infoRes = await fetch(
        `${bonnDataBaseUrl.value}/api/datasets/:persistentId?persistentId=${encodeURIComponent(pid)}`,
        { headers: { "X-Dataverse-key": token } },
      );
      const infoJson = await infoRes.json().catch(() => ({}));
      targetId = infoJson?.data?.id;
    }
    if (!targetId) {
      throw new Error(isDe.value ? "Dataset-ID konnte nicht ermittelt werden." : "Could not resolve dataset ID.");
    }
    const delRes = await fetch(
      `${bonnDataBaseUrl.value}/api/datasets/${targetId}`,
      { method: "DELETE", headers: { "X-Dataverse-key": token } },
    );
    const delJson = await delRes.json().catch(() => ({}));
    if (!delRes.ok || delJson?.status !== "OK") {
      throw new Error(delJson?.message || `HTTP ${delRes.status}`);
    }
    appendLog(
      isDe.value ? `Entwurf ${pid} auf BonnData gelöscht.` : `Draft ${pid} deleted on BonnData.`,
      "info",
    );
    groupMeta.value.externalIdentifier = "";
    draftNumericId.value = null;
    draftRemoteSummary.value = "";
    centralRemoteResult.value = null;
    pipelineCompleteBanner.value = "";
    for (const p of dataPackages.value) {
      p.verified = false;
      p.remote = null;
    }
    resetStepStatuses();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
  } finally {
    isBusy.value = false;
  }
};

const buildAllDataPackagesInternal = async ({ skipAlreadyBuilt = false } = {}) => {
  stepStatus.value.buildData = "running";
  const active = activeDataPackages.value;
  const total = active.length + 1;
  const weightStart = mode.value === "repository" ? 8 : 5;
  const weightTotal = mode.value === "repository" ? 38 : 65;
  const perPkgWeight = weightTotal / Math.max(1, active.length);

  for (let i = 0; i < active.length; i++) {
    const pkg = active[i];
    if (skipAlreadyBuilt && pkg.built) continue;

    const bagIndex = i + 2;
    const bagInfoTemplate = buildDataPackageBagInfo(pkg, groupMeta.value, {
      bagIndex,
      totalBags: total,
      hermesVersion: HERMES_VERSION,
    });
    const provenance = buildProvenanceConfigForPackage(pkg, groupMeta.value);

    progressState.value.headline =
      mode.value === "repository"
        ? `${isDe.value ? "Schritt 2/5 · Packen & Hashen" : "Step 2/5 · Packing & Hashing"} (${i + 1}/${active.length}): ${pkg.baseName}.tar.gz`
        : `${isDe.value ? "Schritt 1/2 · Packen & Hashen" : "Step 1/2 · Packing & Hashing"} (${i + 1}/${active.length}): ${pkg.baseName}.tar.gz`;
    progressState.value.pipelineWeightBase = weightStart + i * perPkgWeight;
    progressState.value.pipelineWeightSpan = perPkgWeight;
    progressState.value.pkgBytesProcessed = 0;
    progressState.value.pkgTotalBytes = 0;
    progressState.value.bytesPerSec = 0;

    const result = await invoke("build_data_bag_targz", {
      request: {
        source_paths: pkg.sourcePaths,
        output_dir: outputDir.value.trim(),
        package_base_name: pkg.baseName.trim(),
        bag_info_template: bagInfoTemplate,
        provenance,
        include_rel_paths: pkg.includeRelPaths || null,
      },
    });

    pkg.built = result;
    pkg.verified = false;
    pkg.remote = null;
    pkg.verificationError = "";
    appendLog(
      `✓ ${result.archive_filename} (${formatBagSize(result.archive_size_bytes)}, Oxum ${result.payload_oxum}, MD5 ${result.archive_md5.slice(0, 10)}…)`,
      "success",
    );
  }
  stepStatus.value.buildData = "done";
};

const buildAllDataPackages = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  pipelineCompleteBanner.value = "";
  centralBuilt.value = null;
  progressState.value.active = true;
  try {
    await buildAllDataPackagesInternal({ skipAlreadyBuilt: false });
  } catch (err) {
    stepStatus.value.buildData = "error";
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const uploadDataPackagesInternal = async () => {
  stepStatus.value.uploadData = "running";
  const pid = normalizedDatasetPid.value;
  const active = activeDataPackages.value;
  const weightStart = 46;
  const weightTotal = 36;
  const perPkgWeight = weightTotal / Math.max(1, active.length);

  for (let i = 0; i < active.length; i++) {
    const pkg = active[i];
    if (!pkg.built || pkg.verified) continue;

    if (pkg.built.archive_size_bytes > BONNDATA_API_MAX_BYTES) {
      stepStatus.value.uploadData = "error";
      throw new Error(
        isDe.value
          ? `"${pkg.built.archive_filename}" ist ${formatBagSize(pkg.built.archive_size_bytes)} groß und überschreitet das offizielle 20-GB-API-Limit von BonnData. Bitte Ordner per ✂️-Button in ≤ 18 GB Teilpakete splitten oder die Datei per BonnData-SFTP (fdi-projekte.uni-bonn.de, /hrz_userupload/external_uploads/BCDH) hochladen.`
          : `"${pkg.built.archive_filename}" is ${formatBagSize(pkg.built.archive_size_bytes)} and exceeds BonnData's 20 GB API limit. Please split the folder into ≤ 18 GB parts or upload via BonnData SFTP (fdi-projekte.uni-bonn.de).`,
      );
    }

    progressState.value.headline = `${isDe.value ? "Schritt 3/5 · BonnData Streaming-Upload" : "Step 3/5 · BonnData Streaming Upload"} (${i + 1}/${active.length}): ${pkg.built.archive_filename}`;
    progressState.value.pipelineWeightBase = weightStart + i * perPkgWeight;
    progressState.value.pipelineWeightSpan = perPkgWeight;
    progressState.value.pkgBytesProcessed = 0;
    progressState.value.pkgTotalBytes = pkg.built.archive_size_bytes || 1;
    progressState.value.bytesPerSec = 0;

    const up = await invoke("upload_file_to_bonndata_stream", {
      request: {
        base_url: bonnDataBaseUrl.value,
        api_token: apiToken.value.trim(),
        persistent_id: pid,
        file_path: pkg.built.archive_path,
        directory_label: pkg.repoFolder.trim(),
        description: `${pkg.packageRole} — RFC 8493 BagIt (.tar.gz) for ${groupMeta.value.inventoryNumber} (${groupMeta.value.bagGroupIdentifier})`,
      },
    });
    appendLog(
      `⬆️ ${up.filename} → ${up.directory_label}/ (${up.persistent_id})`,
      "success",
    );
  }
  stepStatus.value.uploadData = "done";
};

const fetchAndVerifyBonnDataFilesInternal = async () => {
  stepStatus.value.verify = "running";
  progressState.value.headline = isDe.value
    ? "Schritt 4/5 · MD5, Dateigröße & Datei-DOIs gegen BonnData verifizieren..."
    : "Step 4/5 · Verifying MD5, byte size & File DOIs against BonnData...";
  progressState.value.pipelineWeightBase = 82;
  progressState.value.pipelineWeightSpan = 6;
  progressState.value.pkgTotalBytes = 0;

  const pid = normalizedDatasetPid.value;
  const token = apiToken.value.trim();

  let res = await fetch(
    `${bonnDataBaseUrl.value}/api/datasets/:persistentId/versions/:draft/files?persistentId=${encodeURIComponent(pid)}`,
    { headers: { "X-Dataverse-key": token } },
  );
  if (res.status === 404) {
    res = await fetch(
      `${bonnDataBaseUrl.value}/api/datasets/:persistentId/versions/:latest-published/files?persistentId=${encodeURIComponent(pid)}`,
      { headers: { "X-Dataverse-key": token } },
    );
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.status !== "OK") {
    stepStatus.value.verify = "error";
    throw new Error(json?.message || `BonnData API HTTP ${res.status}`);
  }

  const remoteFiles = Array.isArray(json.data) ? json.data : [];
  const check = verifyBonnDataFilesAgainstLocal(
    activeDataPackages.value,
    remoteFiles,
    bonnDataBaseUrl.value,
  );

  for (const pkg of activeDataPackages.value) {
    const r = check.resultsByPkgId[pkg.id];
    pkg.verified = Boolean(r?.verified);
    pkg.remote = r?.remote || null;
    pkg.verificationError = r?.error || "";
  }

  if (!check.allVerified) {
    stepStatus.value.verify = "error";
    throw new Error(
      `${isDe.value ? "Integritätsabgleich gestoppt (Abweichung erkannt):" : "Integrity check stopped (mismatch detected):"}\n${check.errors.join("\n")}`,
    );
  }

  stepStatus.value.verify = "done";
  appendLog(
    isDe.value
      ? `✓ Alle ${activeDataPackages.value.length} Pakete gegen BonnData MD5- & Größen-verifiziert`
      : `✓ All ${activeDataPackages.value.length} packages MD5 & size verified against BonnData`,
    "success",
  );
};

const uploadDataPackagesToBonnData = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  progressState.value.active = true;
  try {
    await uploadDataPackagesInternal();
    await fetchAndVerifyBonnDataFilesInternal();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const fetchAndVerifyBonnDataFiles = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  progressState.value.active = true;
  try {
    await fetchAndVerifyBonnDataFilesInternal();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const buildCentralPackageInternal = async () => {
  const effectiveBagMode = isRepoMode.value ? "repository" : "standalone";
  stepStatus.value.central = "running";
  progressState.value.headline = isRepoMode.value
    ? `${isDe.value ? "Schritt 5/5 · Paket 1 of " : "Step 5/5 · Building Package 1 of "}${totalBags.value} (CARARE XML, README, fetch.txt)...`
    : `${isDe.value ? "Schritt 2/2 · Standalone-Paket 1 of " : "Step 2/2 · Building Standalone Package 1 of "}${totalBags.value}...`;
  progressState.value.pipelineWeightBase = isRepoMode.value ? 88 : 70;
  progressState.value.pipelineWeightSpan = isRepoMode.value ? 6 : 28;
  progressState.value.pkgBytesProcessed = 0;
  progressState.value.pkgTotalBytes = 0;

  if (isRepoMode.value && syncFileDoisToCarare.value) {
    const updates = activeDataPackages.value
      .filter((p) => p.linkedDigitalResourceId && (p.remote?.doiUrl || p.remote?.downloadUrl))
      .map((p) => ({
        digitalResourceId: p.linkedDigitalResourceId,
        fileDoiUrl: p.remote.doiUrl || p.remote.downloadUrl,
        repoFolder: p.repoFolder?.trim() || "",
        archiveFilename: p.built?.archive_filename || `${p.baseName}.tar.gz`,
        archiveSha256: p.built?.archive_sha256 || "",
      }));
    if (updates.length > 0) {
      const datasetDoiUrl = normalizedDatasetPid.value
        ? `https://doi.org/${normalizedDatasetPid.value.replace(/^doi:/i, "")}`
        : "";
      emit("apply-file-dois", { updates, datasetDoiUrl });
      await nextTick();
    }
  }

  let xmlContent = props.getXmlString();
  if (!xmlContent || !xmlContent.trim()) {
    xmlContent = buildFallbackCarareXml(
      groupMeta.value,
      activeDataPackages.value,
    );
    appendLog(
      isDe.value
        ? "Hinweis: Kein CARARE-Formular geladen — minimale CARARE 2.0.6 XML aus Paketdaten & Datei-DOIs erzeugt."
        : "Note: No CARARE form loaded — generated minimal CARARE 2.0.6 XML from package metadata & File DOIs.",
      "info",
    );
  }

  const bagInfoTemplate = buildCentralPackageBagInfo(
    groupMeta.value,
    activeDataPackages.value,
    { mode: effectiveBagMode, hermesVersion: HERMES_VERSION },
  );
  const readmeContent = buildCentralReadmeTxt(
    groupMeta.value,
    activeDataPackages.value,
    { xmlFilename: groupMeta.value.xmlFilename, mode: effectiveBagMode, hermesVersion: HERMES_VERSION },
  );
  const fetchTxtContent = isRepoMode.value
    ? buildFetchTxt(activeDataPackages.value, bonnDataBaseUrl.value)
    : null;

  const dataPackageRefs = activeDataPackages.value.map((p) => ({
    repo_folder: p.repoFolder.trim(),
    archive_filename: p.built.archive_filename,
    local_archive_path: p.built.archive_path,
    size_bytes: p.built.archive_size_bytes,
    sha256: p.built.archive_sha256,
    sha512: p.built.archive_sha512,
  }));

  const res = await invoke("build_central_bag_targz", {
    request: {
      output_dir: outputDir.value.trim(),
      package_base_name: groupMeta.value.centralPackageBaseName.trim(),
      mode: effectiveBagMode,
      xml_filename: groupMeta.value.xmlFilename.trim(),
      xml_content: xmlContent,
      readme_content: readmeContent,
      bag_info_template: bagInfoTemplate,
      fetch_txt_content: fetchTxtContent,
      data_packages: dataPackageRefs,
    },
  });

  centralBuilt.value = res;
  appendLog(
    `📦 ${res.archive_filename} gebaut (${formatBagSize(res.archive_size_bytes)}, Oxum ${res.payload_oxum})`,
    "success",
  );
  if (mode.value === "standalone") {
    stepStatus.value.central = "done";
  }
};

const uploadCentralPackageInternal = async () => {
  if (!centralBuilt.value) return;
  progressState.value.headline = isDe.value
    ? `Schritt 5/5 · Paket 1 in BonnData (03_Documentation) hochladen...`
    : `Step 5/5 · Uploading Package 1 to BonnData (03_Documentation)...`;
  progressState.value.pipelineWeightBase = 94;
  progressState.value.pipelineWeightSpan = 6;
  progressState.value.pkgBytesProcessed = 0;
  progressState.value.pkgTotalBytes = centralBuilt.value.archive_size_bytes || 1;

  const pid = normalizedDatasetPid.value;
  const up = await invoke("upload_file_to_bonndata_stream", {
    request: {
      base_url: bonnDataBaseUrl.value,
      api_token: apiToken.value.trim(),
      persistent_id: pid,
      file_path: centralBuilt.value.archive_path,
      directory_label: "03_Documentation",
      description: `Central RFC 8493 BagIt documentation package (1 of ${totalBags.value}) with CARARE 2.0.6 XML, Digital Authenticity Profile, README.txt, fetch.txt & SHA-256/512 manifests.`,
    },
  });

  if (
    Number(up.filesize) !== Number(centralBuilt.value.archive_size_bytes) ||
    String(up.md5).toLowerCase() !==
      String(centralBuilt.value.archive_md5).toLowerCase()
  ) {
    stepStatus.value.central = "error";
    throw new Error(
      isDe.value
        ? "Upload-Verifikation für Paket 1 fehlgeschlagen (MD5/Größe weicht ab)."
        : "Upload verification failed for Package 1 (MD5/size mismatch).",
    );
  }

  centralRemoteResult.value = up;
  appendLog(
    `🚀 ${up.filename} → 03_Documentation/ (${up.persistent_id}, MD5 ✓)`,
    "success",
  );

  // Upload compulsory BonnData dataset-root README.txt (if not already present)
  try {
    const readmeText = buildCentralReadmeTxt(
      groupMeta.value,
      activeDataPackages.value,
      {
        xmlFilename: groupMeta.value.xmlFilename,
        mode: mode.value,
        hermesVersion: HERMES_VERSION,
      },
    );
    const rootReadme = await invoke("upload_text_file_to_bonndata", {
      request: {
        base_url: bonnDataBaseUrl.value,
        api_token: apiToken.value.trim(),
        persistent_id: pid,
        filename: "README.txt",
        content: readmeText,
        directory_label: "",
        description: `Compulsory dataset README for ${groupMeta.value.objectTitle || groupMeta.value.bagGroupIdentifier} (auto-generated by HERMES v${HERMES_VERSION}).`,
      },
    });
    appendLog(
      `📄 ${rootReadme.filename} → Dataset-Root (${rootReadme.persistent_id || "OK"}, BonnData-Pflicht-README ✓)`,
      "success",
    );
  } catch (readmeErr) {
    // Do not fail the completed pipeline if README.txt already existed at root
    appendLog(
      `ℹ️ Root README.txt Hinweis: ${String(readmeErr?.message || readmeErr)}`,
      "info",
    );
  }

  stepStatus.value.central = "done";
};

const buildCentralPackage = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  progressState.value.active = true;
  try {
    await buildCentralPackageInternal();
  } catch (err) {
    stepStatus.value.central = "error";
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

const uploadCentralPackageToBonnData = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  progressState.value.active = true;
  try {
    await uploadCentralPackageInternal();
    pipelineCompleteBanner.value = isDe.value
      ? `Alle ${totalBags.value} Pakete erfolgreich hochgeladen & MD5-verifiziert! Der Entwurf ist bereit für Version 1.0.`
      : `All ${totalBags.value} packages uploaded & MD5-verified! Draft is ready for Version 1.0 Publish.`;
  } catch (err) {
    stepStatus.value.central = "error";
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};

// ──────────────────────────────────────────────────────────────────────────
// ZENODO PLUGIN PIPELINE (Deposition API v1 + Bucket Streaming PUT)
// ──────────────────────────────────────────────────────────────────────────
const ZENODO_MAX_FILE_BYTES = 50 * 1024 * 1024 * 1024; // 50 GB Zenodo quota

const zenodoApiBase = computed(() => `${zenodoConfig.value.baseUrl}/api`);

const createZenodoDraftInternal = async () => {
  stepStatus.value.draft = "running";
  progressState.value.headline = isDe.value
    ? `Schritt 1/5 · ${zenodoConfig.value.shortName}-Entwurf anlegen & DOI vorab reservieren...`
    : `Step 1/5 · Creating ${zenodoConfig.value.shortName} draft & pre-reserving DOI...`;
  progressState.value.pipelineWeightBase = 0;
  progressState.value.pipelineWeightSpan = 8;

  const token = zenodoToken.value.trim();
  const res = await fetch(`${zenodoApiBase.value}/deposit/depositions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.id) {
    stepStatus.value.draft = "error";
    throw new Error(json?.message || `Zenodo Create Draft HTTP ${res.status}`);
  }

  zenodoDepositionId.value = String(json.id);
  zenodoBucketUrl.value = String(json?.links?.bucket || "");
  zenodoDraftHtmlUrl.value =
    String(json?.links?.html || "") ||
    `${zenodoConfig.value.baseUrl}/uploads/${json.id}`;
  const prereservedDoi = String(json?.metadata?.prereserve_doi?.doi || "").trim();
  if (prereservedDoi) {
    groupMeta.value.externalIdentifier = prereservedDoi.startsWith("doi:")
      ? prereservedDoi
      : `doi:${prereservedDoi}`;
  }

  // Push complete CARARE-mapped metadata immediately into the draft
  const plannedBagPackages = [
    ...activeDataPackages.value.map((p) => ({
      filename: `${p.baseName || p.id}.tar.gz`,
      role: p.packageRole || p.baseName || "research data package",
    })),
    {
      filename: `${groupMeta.value.centralPackageBaseName || "CARARE_BagIt"}.tar.gz`,
      role: "Central RFC 8493 BagIt package (CARARE 2.0.6 XML, DAP-1..5, fetch.txt & SHA-256/SHA-512 manifests)",
    },
  ];
  const metaPayload = buildZenodoMetadataPayload({
    ...props.exportData,
    metadataLanguage: selectedLanguage.value,
    licenseOverride: selectedLicense.value,
    selectedAuthorKeys: authorCandidates.value.length > 0 ? selectedAuthorKeys.value : null,
    bagPackages: plannedBagPackages,
    communitySlug: zenodoCommunity.value.trim(),
    hermesVersion: HERMES_VERSION,
    fallbackMeta: {
      title: groupMeta.value.objectTitle || groupMeta.value.bagGroupIdentifier || "",
      authorName: groupMeta.value.contactName || groupMeta.value.sourceOrganization || "",
      authorAffiliation: groupMeta.value.sourceOrganization || "",
    },
  });

  const putRes = await fetch(
    `${zenodoApiBase.value}/deposit/depositions/${encodeURIComponent(zenodoDepositionId.value)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(metaPayload),
    },
  );
  const putJson = await putRes.json().catch(() => ({}));
  if (!putRes.ok) {
    stepStatus.value.draft = "error";
    const detail = putJson?.errors
      ? ` (${putJson.errors.map((e) => `${e.field}: ${e.messages?.join(", ")}`).join("; ")})`
      : "";
    throw new Error(`${putJson?.message || `Zenodo Metadata PUT HTTP ${putRes.status}`}${detail}`);
  }

  zenodoDraftSummary.value = `ID #${zenodoDepositionId.value} · ${groupMeta.value.externalIdentifier || "DRAFT"} · ${zenodoConfig.value.shortName}`;
  stepStatus.value.draft = "done";
  appendLog(
    isDe.value
      ? `Zenodo-Entwurf angelegt: #${zenodoDepositionId.value} (${groupMeta.value.externalIdentifier || "DOI reserviert"})`
      : `Zenodo draft created: #${zenodoDepositionId.value} (${groupMeta.value.externalIdentifier || "DOI reserved"})`,
    "success",
  );
};

const createZenodoDraft = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  try {
    await createZenodoDraftInternal();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    isBusy.value = false;
  }
};

const inspectZenodoDraftInternal = async () => {
  const id = zenodoDepositionId.value.trim();
  const token = zenodoToken.value.trim();
  if (!id || !token) throw new Error("Zenodo Deposition ID & Token required.");
  const res = await fetch(
    `${zenodoApiBase.value}/deposit/depositions/${encodeURIComponent(id)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.id) {
    throw new Error(json?.message || `Zenodo Inspect HTTP ${res.status}`);
  }
  zenodoBucketUrl.value = String(json?.links?.bucket || "");
  zenodoDraftHtmlUrl.value =
    String(json?.links?.html || "") ||
    `${zenodoConfig.value.baseUrl}/uploads/${json.id}`;
  const prereservedDoi = String(json?.metadata?.prereserve_doi?.doi || json?.doi || "").trim();
  if (prereservedDoi) {
    groupMeta.value.externalIdentifier = prereservedDoi.startsWith("doi:")
      ? prereservedDoi
      : `doi:${prereservedDoi}`;
  }
  const fileCount = Array.isArray(json.files) ? json.files.length : 0;
  zenodoDraftSummary.value = `ID #${json.id} · ${json.state || "unsubmitted"} · ${groupMeta.value.externalIdentifier || ""} · ${fileCount} ${isDe.value ? "Datei(en)" : "file(s)"}`;
  stepStatus.value.draft = "done";
  return json;
};

const inspectZenodoDraft = async () => {
  isBusy.value = true;
  errorBanner.value = "";
  try {
    await inspectZenodoDraftInternal();
    appendLog(`Zenodo Draft geprüft: ${zenodoDraftSummary.value}`, "success");
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    isBusy.value = false;
  }
};

const deleteZenodoDraft = async () => {
  const id = zenodoDepositionId.value.trim();
  if (!id || !zenodoToken.value.trim()) return;
  isBusy.value = true;
  errorBanner.value = "";
  try {
    const res = await fetch(
      `${zenodoApiBase.value}/deposit/depositions/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${zenodoToken.value.trim()}` },
      },
    );
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Zenodo Delete HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
    appendLog(`🗑️ Zenodo-Entwurf #${id} gelöscht`, "info");
    zenodoDepositionId.value = "";
    zenodoBucketUrl.value = "";
    zenodoDraftHtmlUrl.value = "";
    zenodoDraftSummary.value = "";
    groupMeta.value.externalIdentifier = "";
    resetStepStatuses();
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
  } finally {
    isBusy.value = false;
  }
};

const uploadDataPackagesToZenodoInternal = async () => {
  stepStatus.value.uploadData = "running";
  if (!zenodoBucketUrl.value) {
    await inspectZenodoDraftInternal();
  }
  const active = activeDataPackages.value;
  const weightStart = 46;
  const weightTotal = 36;
  const perPkgWeight = weightTotal / Math.max(1, active.length);

  for (let i = 0; i < active.length; i++) {
    const pkg = active[i];
    if (!pkg.built || pkg.verified) continue;
    if (pkg.built.archive_size_bytes > ZENODO_MAX_FILE_BYTES) {
      stepStatus.value.uploadData = "error";
      throw new Error(
        `"${pkg.built.archive_filename}" (${formatBagSize(pkg.built.archive_size_bytes)}) exceeds Zenodo's 50 GB limit.`,
      );
    }
    progressState.value.headline = `${isDe.value ? "Schritt 3/5 · Zenodo Bucket-Streaming" : "Step 3/5 · Zenodo Bucket Streaming"} (${i + 1}/${active.length}): ${pkg.built.archive_filename}`;
    progressState.value.pipelineWeightBase = weightStart + i * perPkgWeight;
    progressState.value.pipelineWeightSpan = perPkgWeight;
    progressState.value.pkgBytesProcessed = 0;
    progressState.value.pkgTotalBytes = pkg.built.archive_size_bytes || 1;
    progressState.value.bytesPerSec = 0;

    const up = await invoke("upload_file_to_zenodo_stream", {
      request: {
        bucket_url: zenodoBucketUrl.value,
        api_token: zenodoToken.value.trim(),
        file_path: pkg.built.archive_path,
        filename: pkg.built.archive_filename,
      },
    });
    appendLog(`⬆️ Zenodo: ${up.key} (${formatBagSize(up.filesize)}, MD5 ${up.md5.slice(0, 10)}…)`, "success");
  }
  stepStatus.value.uploadData = "done";
};

const fetchAndVerifyZenodoFilesInternal = async () => {
  stepStatus.value.verify = "running";
  progressState.value.headline = isDe.value
    ? "Schritt 4/5 · MD5 & Dateigröße gegen Zenodo verifizieren..."
    : "Step 4/5 · Verifying MD5 & file size against Zenodo...";
  progressState.value.pipelineWeightBase = 82;
  progressState.value.pipelineWeightSpan = 6;
  progressState.value.pkgTotalBytes = 0;

  const id = zenodoDepositionId.value.trim();
  const res = await fetch(
    `${zenodoApiBase.value}/deposit/depositions/${encodeURIComponent(id)}/files`,
    { headers: { Authorization: `Bearer ${zenodoToken.value.trim()}` } },
  );
  const remoteFiles = await res.json().catch(() => []);
  if (!res.ok || !Array.isArray(remoteFiles)) {
    stepStatus.value.verify = "error";
    throw new Error(`Zenodo files verification failed (HTTP ${res.status})`);
  }

  const localBuilt = activeDataPackages.value.map((p) => p.built).filter(Boolean);
  const check = verifyZenodoFilesAgainstLocal(localBuilt, remoteFiles);
  const resByFile = new Map(check.results.map((r) => [r.filename, r]));
  const datasetDoi = normalizedDatasetPid.value;

  for (const pkg of activeDataPackages.value) {
    const fname = pkg.built?.archive_filename || "";
    const r = resByFile.get(fname);
    pkg.verified = Boolean(r?.ok);
    pkg.verificationError = r?.ok ? "" : r?.reason || "Missing on Zenodo";
    if (r?.ok) {
      const dlUrl = buildZenodoFileDownloadUrl(zenodoConfig.value.baseUrl, id, fname);
      pkg.remote = {
        persistentId: datasetDoi || `zenodo:${id}/${fname}`,
        doiUrl: dlUrl,
        downloadUrl: dlUrl,
        md5: r.remoteMd5,
        filesize: r.remoteSize,
      };
    }
  }

  if (!check.allMatched) {
    stepStatus.value.verify = "error";
    const errs = check.results.filter((r) => !r.ok).map((r) => `${r.filename}: ${r.reason}`);
    throw new Error(`Zenodo integrity verification failed:\n${errs.join("\n")}`);
  }
  stepStatus.value.verify = "done";
  appendLog(
    isDe.value
      ? `✓ Alle ${activeDataPackages.value.length} Pakete gegen Zenodo MD5- & Größen-verifiziert`
      : `✓ All ${activeDataPackages.value.length} packages MD5 & size verified against Zenodo`,
    "success",
  );
};

const uploadCentralPackageToZenodoInternal = async () => {
  if (!centralBuilt.value) return;
  if (!zenodoBucketUrl.value) await inspectZenodoDraftInternal();
  progressState.value.headline = isDe.value
    ? "Schritt 5/5 · Paket 1 & README.txt in Zenodo hochladen..."
    : "Step 5/5 · Uploading Package 1 & README.txt to Zenodo...";
  progressState.value.pipelineWeightBase = 94;
  progressState.value.pipelineWeightSpan = 6;
  progressState.value.pkgBytesProcessed = 0;
  progressState.value.pkgTotalBytes = centralBuilt.value.archive_size_bytes || 1;

  const up = await invoke("upload_file_to_zenodo_stream", {
    request: {
      bucket_url: zenodoBucketUrl.value,
      api_token: zenodoToken.value.trim(),
      file_path: centralBuilt.value.archive_path,
      filename: centralBuilt.value.archive_filename,
    },
  });

  if (
    Number(up.filesize) !== Number(centralBuilt.value.archive_size_bytes) ||
    String(up.md5).toLowerCase() !== String(centralBuilt.value.archive_md5).toLowerCase()
  ) {
    stepStatus.value.central = "error";
    throw new Error("Zenodo upload verification failed for Package 1 (MD5/size mismatch).");
  }
  centralRemoteResult.value = up;
  appendLog(`🚀 Zenodo: ${up.key} (MD5 ✓)`, "success");

  try {
    const readmeText = buildCentralReadmeTxt(groupMeta.value, activeDataPackages.value, {
      xmlFilename: groupMeta.value.xmlFilename,
      mode: "repository",
      hermesVersion: HERMES_VERSION,
    });
    await invoke("upload_text_file_to_zenodo", {
      request: {
        bucket_url: zenodoBucketUrl.value,
        api_token: zenodoToken.value.trim(),
        filename: "README.txt",
        content: readmeText,
      },
    });
    appendLog("📄 Zenodo: README.txt hochgeladen ✓", "success");
  } catch (readmeErr) {
    appendLog(`ℹ️ README.txt Hinweis: ${String(readmeErr?.message || readmeErr)}`, "info");
  }

  stepStatus.value.central = "done";
};

const uploadDataPackagesToActiveRepo = async () => {
  if (mode.value === "zenodo") {
    isBusy.value = true;
    errorBanner.value = "";
    progressState.value.active = true;
    try {
      await uploadDataPackagesToZenodoInternal();
      await fetchAndVerifyZenodoFilesInternal();
    } catch (err) {
      errorBanner.value = String(err?.message || err);
      appendLog(errorBanner.value, "error");
    } finally {
      progressState.value.active = false;
      isBusy.value = false;
    }
    return;
  }
  return uploadDataPackagesToBonnData();
};

const verifyFilesWithActiveRepo = async () => {
  if (mode.value === "zenodo") {
    isBusy.value = true;
    errorBanner.value = "";
    progressState.value.active = true;
    try {
      await fetchAndVerifyZenodoFilesInternal();
    } catch (err) {
      errorBanner.value = String(err?.message || err);
      appendLog(errorBanner.value, "error");
    } finally {
      progressState.value.active = false;
      isBusy.value = false;
    }
    return;
  }
  return fetchAndVerifyBonnDataFiles();
};

const uploadCentralPackageToActiveRepo = async () => {
  if (mode.value === "zenodo") {
    isBusy.value = true;
    errorBanner.value = "";
    progressState.value.active = true;
    try {
      await uploadCentralPackageToZenodoInternal();
      pipelineCompleteBanner.value = isDe.value
        ? `Alle ${totalBags.value} Pakete erfolgreich nach ${zenodoConfig.value.shortName} hochgeladen & MD5-verifiziert!`
        : `All ${totalBags.value} packages uploaded to ${zenodoConfig.value.shortName} & MD5-verified!`;
    } catch (err) {
      errorBanner.value = String(err?.message || err);
      appendLog(errorBanner.value, "error");
    } finally {
      progressState.value.active = false;
      isBusy.value = false;
    }
    return;
  }
  return uploadCentralPackageToBonnData();
};

/**
 * 1-Click Guided End-to-End Pipeline (resumable: skips steps already completed!)
 */
const runFullGuidedPipeline = async () => {
  if (!canRunFullPipeline.value) return;
  isBusy.value = true;
  errorBanner.value = "";
  pipelineCompleteBanner.value = "";
  progressState.value.active = true;

  try {
    if (mode.value === "repository") {
      if (!normalizedDatasetPid.value) {
        await createBonnDataDraftInternal();
      } else {
        stepStatus.value.draft = "done";
        appendLog(
          isDe.value
            ? `Verwende vorhandenen Entwurf: ${normalizedDatasetPid.value}`
            : `Using existing draft: ${normalizedDatasetPid.value}`,
          "info",
        );
      }
      await buildAllDataPackagesInternal({ skipAlreadyBuilt: true });
      await uploadDataPackagesInternal();
      await fetchAndVerifyBonnDataFilesInternal();
      await buildCentralPackageInternal();
      await uploadCentralPackageInternal();

      progressState.value.headline = isDe.value
        ? `Fertig — alle ${totalBags.value} Pakete im ${dataverseConfig.value.shortName}-Entwurf MD5-verifiziert!`
        : `Done — all ${totalBags.value} packages MD5-verified in ${dataverseConfig.value.shortName} draft!`;
      pipelineCompleteBanner.value = isDe.value
        ? `${dataverseConfig.value.shortName}-Entwurf komplett (${totalBags.value} BagIt .tar.gz-Pakete, MD5 & Datei-DOIs verifiziert) — bereit für Publish v1.0!`
        : `${dataverseConfig.value.shortName} draft complete (${totalBags.value} BagIt .tar.gz packages, MD5 & File DOIs verified) — ready for Publish v1.0!`;
    } else if (mode.value === "zenodo") {
      if (!zenodoDepositionId.value.trim()) {
        await createZenodoDraftInternal();
      } else {
        await inspectZenodoDraftInternal();
        appendLog(
          isDe.value
            ? `Verwende vorhandenen Zenodo-Entwurf: #${zenodoDepositionId.value}`
            : `Using existing Zenodo draft: #${zenodoDepositionId.value}`,
          "info",
        );
      }
      await buildAllDataPackagesInternal({ skipAlreadyBuilt: true });
      await uploadDataPackagesToZenodoInternal();
      await fetchAndVerifyZenodoFilesInternal();
      await buildCentralPackageInternal();
      await uploadCentralPackageToZenodoInternal();

      progressState.value.headline = isDe.value
        ? `Fertig — alle ${totalBags.value} Pakete im ${zenodoConfig.value.shortName}-Entwurf MD5-verifiziert!`
        : `Done — all ${totalBags.value} packages MD5-verified in ${zenodoConfig.value.shortName} draft!`;
      pipelineCompleteBanner.value = isDe.value
        ? `${zenodoConfig.value.shortName}-Entwurf #${zenodoDepositionId.value} komplett (${totalBags.value} BagIt .tar.gz-Pakete, MD5 & fetch.txt verifiziert) — bereit zur Veröffentlichung!`
        : `${zenodoConfig.value.shortName} draft #${zenodoDepositionId.value} complete (${totalBags.value} BagIt .tar.gz packages, MD5 & fetch.txt verified) — ready to publish!`;
    } else {
      await buildAllDataPackagesInternal({ skipAlreadyBuilt: true });
      await buildCentralPackageInternal();
      progressState.value.headline = isDe.value
        ? `Fertig — Standalone BagIt-Archiv erstellt!`
        : `Done — Standalone BagIt archive created!`;
      pipelineCompleteBanner.value = isDe.value
        ? `Standalone-Archiv ${centralBuilt.value.archive_filename} (${formatBagSize(centralBuilt.value.archive_size_bytes)}) erfolgreich erstellt!`
        : `Standalone archive ${centralBuilt.value.archive_filename} (${formatBagSize(centralBuilt.value.archive_size_bytes)}) created successfully!`;
    }
  } catch (err) {
    errorBanner.value = String(err?.message || err);
    appendLog(errorBanner.value, "error");
    progressState.value.headline = isDe.value
      ? "Workflow mit Fehler pausiert (kann nach Korrektur fortgesetzt werden)"
      : "Workflow paused on error (resumable after fixing)";
  } finally {
    progressState.value.active = false;
    isBusy.value = false;
  }
};
</script>
