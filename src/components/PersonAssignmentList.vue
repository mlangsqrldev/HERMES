<template>
  <div class="space-y-3">
    <!-- Header Bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="font-bold text-sm text-base-content">{{
          resolvedTitle
        }}</span>
        <span class="badge badge-sm badge-ghost font-mono">
          {{ items.length }}
        </span>
      </div>
    </div>

    <!-- Helpful context hint + GND & HECTOR search + Recent 5 for historical creators -->
    <div v-if="mode === 'historical'" class="space-y-2.5">
      <div
        class="text-xs text-base-content/70 bg-base-200/50 border border-base-300/70 rounded-lg px-3 py-2"
      >
        {{
          currentLocale === "de"
            ? "Hinweis: Hier werden ausschließlich historische Urheber:innen / Schöpfer:innen des Kulturguts eingetragen (z. B. Bildhauer, Architekt, Werkstatt). Falls unbekannt, bleibt dieses Feld leer."
            : "Note: Enter only historical creators/authors of the heritage asset here (e.g. sculptor, architect, workshop). Leave empty if unknown."
        }}
      </div>

      <!-- GND & HECTOR Live Search -->
      <div class="relative">
        <div class="flex flex-wrap items-center gap-1.5">
          <div class="join flex-1 min-w-[220px]">
            <input
              type="text"
              v-model="histSearchQuery"
              @input="onHistSearchInput"
              @focus="histDropdownOpen = histSearchResults.length > 0"
              class="input input-sm input-bordered join-item w-full bg-base-100"
              :placeholder="
                currentLocale === 'de'
                  ? 'GND & HECTOR durchsuchen (z. B. Polyklet, Phidias, Werkstatt...)'
                  : 'Search GND & HECTOR (e.g. Polykleitos, Phidias, Workshop...)'
              "
            />
            <button
              v-if="histSearchQuery"
              type="button"
              class="btn btn-sm btn-ghost join-item border border-base-300"
              @click="
                histSearchQuery = '';
                histSearchResults = [];
                histDropdownOpen = false;
              "
            >
              ✕
            </button>
          </div>
          <div class="join">
            <button
              type="button"
              class="btn btn-xs join-item"
              :class="histSearchSource === 'all' ? 'btn-primary' : 'btn-outline border-base-300'"
              @click="
                histSearchSource = 'all';
                if (histSearchQuery.trim().length >= 2) runHistSearch();
              "
            >
              GND + HECTOR
            </button>
            <button
              type="button"
              class="btn btn-xs join-item"
              :class="histSearchSource === 'gnd' ? 'btn-primary' : 'btn-outline border-base-300'"
              @click="
                histSearchSource = 'gnd';
                if (histSearchQuery.trim().length >= 2) runHistSearch();
              "
            >
              GND
            </button>
            <button
              type="button"
              class="btn btn-xs join-item"
              :class="histSearchSource === 'hector' ? 'btn-primary' : 'btn-outline border-base-300'"
              @click="
                histSearchSource = 'hector';
                if (histSearchQuery.trim().length >= 2) runHistSearch();
              "
            >
              HECTOR
            </button>
          </div>
        </div>

        <div
          v-if="histSearchLoading"
          class="text-[11px] text-primary mt-1 flex items-center gap-1.5"
        >
          <span class="loading loading-spinner loading-xs"></span>
          {{
            currentLocale === "de"
              ? "Durchsuche GND & HECTOR..."
              : "Searching GND & HECTOR..."
          }}
        </div>

        <!-- Dropdown Results -->
        <div
          v-if="histDropdownOpen && histSearchResults.length > 0"
          class="absolute z-40 left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl bg-base-100 border border-base-300 shadow-xl divide-y divide-base-200"
        >
          <button
            v-for="(res, rIdx) in histSearchResults"
            :key="res.uri || rIdx"
            type="button"
            class="w-full text-left px-3 py-2 hover:bg-primary/10 flex items-center justify-between gap-2 transition-colors"
            @click="selectHistResult(res)"
          >
            <div class="min-w-0">
              <div class="font-semibold text-xs text-base-content truncate">
                {{ res.name }}
              </div>
              <div
                v-if="res.subtitle"
                class="text-[11px] text-base-content/60 truncate"
              >
                {{ res.subtitle }}
              </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span
                class="badge badge-xs font-mono"
                :class="
                  res.source === 'GND'
                    ? 'badge-info badge-outline'
                    : 'badge-primary badge-outline'
                "
              >
                {{ res.source }}
              </span>
              <span class="text-[11px] text-primary font-bold">+</span>
            </div>
          </button>
        </div>
      </div>

    </div>

    <!-- Inline Add / Edit Form -->
    <div
      v-if="showForm"
      class="p-4 rounded-xl bg-base-200/40 border border-base-300 space-y-3"
    >
      <div class="flex items-center justify-between">
        <h5 class="font-bold text-xs uppercase tracking-wide text-primary">
          {{
            editingIndex !== null
              ? currentLocale === "de"
                ? "Eintrag bearbeiten"
                : "Edit Entry"
              : currentLocale === "de"
                ? "Person / Organisation zuweisen"
                : "Assign Person / Organisation"
          }}
        </h5>
        <button
          type="button"
          class="btn btn-xs btn-ghost btn-circle"
          @click="closeForm"
        >
          ✕
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <!-- ORCID Online Lookup for modern persons/contacts -->
        <div
          v-if="mode !== 'historical'"
          class="sm:col-span-2 p-2.5 bg-primary/5 rounded-xl border border-primary/20 space-y-1.5"
        >
          <label class="label py-0">
            <span class="label-text text-xs font-bold text-primary flex items-center gap-1.5">
              <span>🔍</span>
              <span>{{
                currentLocale === "de"
                  ? "ORCID-Online-Suche (übernimmt Name, ORCID, Organisation & E-Mail direkt):"
                  : "ORCID Online Search (auto-fills name, ORCID, organization & email):"
              }}</span>
            </span>
          </label>
          <div class="flex gap-1.5">
            <input
              type="text"
              v-model="inlineOrcidQuery"
              @input="onInlineOrcidInput"
              @keydown.enter.prevent="runInlineOrcidSearch"
              class="input input-sm input-bordered w-full bg-base-100 text-xs"
              :placeholder="
                currentLocale === 'de'
                  ? 'Name oder ORCID-ID eintippen (z. B. Matthias Lang Bonn)...'
                  : 'Type name or ORCID ID...'
              "
            />
            <button
              type="button"
              class="btn btn-sm btn-primary shrink-0"
              :disabled="inlineOrcidLoading || inlineOrcidQuery.trim().length < 2"
              @click="runInlineOrcidSearch"
            >
              <span v-if="inlineOrcidLoading" class="loading loading-spinner loading-xs"></span>
              <span v-else>{{ currentLocale === "de" ? "Suchen" : "Search" }}</span>
            </button>
          </div>
          <div
            v-if="inlineOrcidOpen && inlineOrcidResults.length > 0"
            class="mt-1 max-h-48 overflow-y-auto rounded-xl border border-base-300 bg-base-100 shadow-lg divide-y divide-base-200"
          >
            <button
              v-for="hit in inlineOrcidResults"
              :key="hit.orcid"
              type="button"
              class="w-full text-left px-3 py-2 hover:bg-primary/10 transition-colors flex flex-col gap-0.5"
              @click="selectInlineOrcid(hit)"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-xs text-base-content">{{ hit.name }}</span>
                <span class="badge badge-xs badge-success badge-outline font-mono">{{ hit.orcid }}</span>
              </div>
              <div class="flex flex-wrap gap-x-3 text-[11px] text-base-content/65">
                <span v-if="hit.organization">🏛️ {{ hit.organization }}</span>
                <span v-if="hit.email" class="text-primary font-medium">✉️ {{ hit.email }}</span>
              </div>
            </button>
          </div>
        </div>

        <!-- Name -->
        <div>
          <label class="label py-1">
            <span class="label-text font-semibold">
              {{ currentLocale === "de" ? "Name / Bezeichnung" : "Name" }} *
            </span>
          </label>
          <input
            type="text"
            v-model="draft.name"
            class="input input-sm input-bordered w-full bg-base-100"
            :placeholder="
              mode === 'historical'
                ? currentLocale === 'de'
                  ? 'z. B. Polyklet oder Unbekannte Werkstatt'
                  : 'e.g. Polykleitos or Unknown Workshop'
                : currentLocale === 'de'
                  ? 'z. B. Dr. Max Mustermann'
                  : 'e.g. Dr. Jane Doe'
            "
          />
        </div>

        <!-- Type -->
        <div>
          <label class="label py-1">
            <span class="label-text font-semibold">
              {{ currentLocale === "de" ? "Typ" : "Type" }}
            </span>
          </label>
          <select
            v-model="draft.type"
            class="select select-sm select-bordered w-full bg-base-100"
          >
            <option value="person">
              {{ currentLocale === "de" ? "Einzelperson" : "Person" }}
            </option>
            <option value="organization">
              {{
                currentLocale === "de"
                  ? "Organisation / Institution"
                  : "Organization / Institution"
              }}
            </option>
            <option v-if="mode === 'historical'" value="workshop">
              {{
                currentLocale === "de"
                  ? "Werkstatt / Kollektiv"
                  : "Workshop / Collective"
              }}
            </option>
          </select>
        </div>

        <!-- Identifier (for historical & activity) OR Organization (for contact) -->
        <div v-if="mode === 'contact'">
          <label class="label py-1">
            <span class="label-text font-semibold">
              {{ currentLocale === "de" ? "Organisation" : "Organization" }}
            </span>
          </label>
          <input
            type="text"
            v-model="draft.organization"
            class="input input-sm input-bordered w-full bg-base-100"
            :placeholder="
              currentLocale === 'de'
                ? 'z. B. Universität Bonn'
                : 'e.g. University of Bonn'
            "
          />
        </div>
        <div v-else>
          <label class="label py-1">
            <span class="label-text font-semibold">
              {{
                currentLocale === "de"
                  ? "Identifikator (GND / ORCID / URI)"
                  : "Identifier (GND / ORCID / URI)"
              }}
            </span>
          </label>
          <input
            type="text"
            v-model="draft.id"
            class="input input-sm input-bordered w-full bg-base-100"
            :placeholder="
              currentLocale === 'de'
                ? 'https://d-nb.info/gnd/... oder https://orcid.org/...'
                : 'https://d-nb.info/gnd/... or https://orcid.org/...'
            "
          />
        </div>

        <!-- Email for contacts -->
        <div v-if="mode === 'contact'">
          <label class="label py-1">
            <span class="label-text font-semibold">E-Mail</span>
          </label>
          <input
            type="email"
            v-model="draft.email"
            class="input input-sm input-bordered w-full bg-base-100"
            placeholder="name@institution.de"
          />
        </div>

        <!-- Single Role select (Controlled Vocabulary: MARC / CRediT / AAT / HECTOR / GND) -->
        <div
          v-if="!isMultiRole"
          class="sm:col-span-2 space-y-1.5"
        >
          <label class="label py-1">
            <span class="label-text font-semibold flex items-center gap-1.5">
              <span>{{ currentLocale === "de" ? "Rolle (Vokabular)" : "Role (Vocabulary)" }}</span>
              <span class="badge badge-xs badge-outline badge-info font-mono">MARC · CRediT · HECTOR · GND</span>
            </span>
          </label>
          <div class="flex flex-col sm:flex-row gap-2">
            <select
              v-model="selectedSingleRoleOption"
              @change="onSingleRoleSelectChange"
              class="select select-sm select-bordered w-full bg-base-100"
            >
              <option value="">
                {{
                  currentLocale === "de"
                    ? "— Rolle aus Vokabular wählen —"
                    : "— Select role from vocabulary —"
                }}
              </option>
              <option
                v-for="r in suggestedRoleEntries"
                :key="r.id"
                :value="formatRoleEntry(r, currentLocale)"
              >
                {{ currentLocale === "en" ? r.labelEn : r.labelDe }} [{{ r.scheme }}]
              </option>
              <option value="__custom__">
                {{
                  currentLocale === "de"
                    ? "Weitere Rolle suchen / eingeben…"
                    : "Search / enter other role…"
                }}
              </option>
            </select>
            <div v-if="selectedSingleRoleOption === '__custom__'" class="relative w-full">
              <input
                type="text"
                v-model="draft.singleRole"
                @input="onRoleVocabSearch(draft.singleRole, 'single')"
                @focus="onRoleVocabSearch(draft.singleRole, 'single')"
                @blur="hideRoleVocabDelayed"
                class="input input-sm input-bordered w-full bg-base-100 pr-7"
                :placeholder="
                  currentLocale === 'de'
                    ? 'Rolle suchen (MARC, CRediT, HECTOR, GND)...'
                    : 'Search role (MARC, CRediT, HECTOR, GND)...'
                "
              />
              <span
                v-if="roleVocabLoading"
                class="loading loading-spinner loading-xs absolute right-2 top-1/2 -translate-y-1/2 text-primary"
              ></span>
              <div
                v-if="roleVocabOpen && roleVocabTarget === 'single' && roleVocabResults.length > 0"
                class="absolute left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-base-100 border border-base-300 rounded-xl shadow-xl z-50 divide-y divide-base-200"
              >
                <button
                  v-for="(hit, hIdx) in roleVocabResults"
                  :key="(hit.uri || hit.label) + hIdx"
                  type="button"
                  class="w-full text-left px-3 py-2 hover:bg-primary/10 flex items-center justify-between gap-2 transition-colors"
                  @mousedown.prevent="selectRoleVocabHit(hit, 'single')"
                >
                  <div class="min-w-0">
                    <div class="font-semibold text-xs text-base-content truncate">{{ hit.label }}</div>
                    <div v-if="hit.uri" class="text-[10px] font-mono text-base-content/55 truncate">{{ hit.uri }}</div>
                  </div>
                  <span class="badge badge-xs badge-outline badge-info font-mono shrink-0">{{ hit.scheme }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Multi-Role Controlled Vocabulary Chips + Vocab Search for Activity / Historical -->
        <div v-else class="sm:col-span-2 space-y-2">
          <label class="label py-1">
            <span class="label-text font-semibold flex items-center gap-1.5 flex-wrap">
              <span>{{
                mode === "historical"
                  ? currentLocale === "de"
                    ? "Rollen am Kulturgut (Vokabular, Mehrfachauswahl)"
                    : "Roles for this heritage asset (Vocabulary, multi-select)"
                  : currentLocale === "de"
                    ? "Rollen in dieser Aktivität (Vokabular, Mehrfachauswahl)"
                    : "Roles in this Activity (Vocabulary, multi-select)"
              }}</span>
              <span class="badge badge-xs badge-outline badge-info font-mono">MARC · CRediT · AAT · HECTOR · GND</span>
            </span>
          </label>

          <!-- Quick controlled vocabulary role toggle pills -->
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="roleEntry in suggestedRoleEntries"
              :key="roleEntry.id"
              type="button"
              class="btn btn-xs transition-all gap-1"
              :class="
                isDraftRoleActive(roleEntry)
                  ? 'btn-primary'
                  : 'btn-ghost border border-base-300 bg-base-100'
              "
              :title="`${currentLocale === 'en' ? roleEntry.labelEn : roleEntry.labelDe} — ${roleEntry.uri}`"
              @click="toggleDraftRoleEntry(roleEntry)"
            >
              <span>{{ isDraftRoleActive(roleEntry) ? "✓" : "+" }}</span>
              <span>{{ currentLocale === "en" ? roleEntry.labelEn : roleEntry.labelDe }}</span>
              <span class="opacity-60 text-[9px] font-mono">{{ roleEntry.scheme }}</span>
            </button>
          </div>

          <!-- Controlled Vocabulary Live Search + Custom Role Input -->
          <div class="relative flex items-center gap-2">
            <div class="relative flex-1">
              <input
                type="text"
                v-model="customRoleInput"
                @input="onRoleVocabSearch(customRoleInput, 'multi')"
                @focus="onRoleVocabSearch(customRoleInput, 'multi')"
                @blur="hideRoleVocabDelayed"
                @keydown.enter.prevent="addCustomRole"
                class="input input-sm input-bordered w-full bg-base-100 pr-7"
                :placeholder="
                  currentLocale === 'de'
                    ? 'Rolle im Vokabular suchen (MARC, CRediT, HECTOR, GND) oder eigene eingeben...'
                    : 'Search role in vocabulary (MARC, CRediT, HECTOR, GND) or type custom...'
                "
              />
              <span
                v-if="roleVocabLoading"
                class="loading loading-spinner loading-xs absolute right-2 top-1/2 -translate-y-1/2 text-primary"
              ></span>
              <div
                v-if="roleVocabOpen && roleVocabTarget === 'multi' && roleVocabResults.length > 0"
                class="absolute left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-base-100 border border-base-300 rounded-xl shadow-xl z-50 divide-y divide-base-200"
              >
                <button
                  v-for="(hit, hIdx) in roleVocabResults"
                  :key="(hit.uri || hit.label) + hIdx"
                  type="button"
                  class="w-full text-left px-3 py-2 hover:bg-primary/10 flex items-center justify-between gap-2 transition-colors"
                  @mousedown.prevent="selectRoleVocabHit(hit, 'multi')"
                >
                  <div class="min-w-0">
                    <div class="font-semibold text-xs text-base-content truncate">{{ hit.label }}</div>
                    <div v-if="hit.uri" class="text-[10px] font-mono text-base-content/55 truncate">{{ hit.uri }}</div>
                  </div>
                  <span class="badge badge-xs badge-outline badge-info font-mono shrink-0">{{ hit.scheme }}</span>
                </button>
              </div>
            </div>
            <button
              type="button"
              class="btn btn-sm btn-outline"
              :disabled="!customRoleInput.trim()"
              @click="addCustomRole"
            >
              + {{ currentLocale === "de" ? "Rolle hinzufügen" : "Add Role" }}
            </button>
          </div>

          <!-- Selected role badges -->
          <div
            v-if="draft.rolesList.length > 0"
            class="flex flex-wrap gap-1.5 pt-1"
          >
            <span
              v-for="(r, rIdx) in draft.rolesList"
              :key="r + rIdx"
              class="badge badge-primary gap-1 py-2.5 text-xs font-medium"
              :title="parseRoleDisplay(r).uri || r"
            >
              <span>{{ parseRoleDisplay(r).label }}</span>
              <span
                v-if="parseRoleDisplay(r).scheme"
                class="opacity-75 text-[9px] font-mono border border-primary-content/30 rounded px-1"
              >
                {{ parseRoleDisplay(r).scheme }}
              </span>
              <button
                type="button"
                class="hover:text-error font-bold ml-0.5"
                @click="removeDraftRole(rIdx)"
              >
                ✕
              </button>
            </span>
          </div>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2 border-t border-base-300/70">
        <button type="button" class="btn btn-xs btn-ghost" @click="closeForm">
          {{ currentLocale === "de" ? "Abbrechen" : "Cancel" }}
        </button>
        <button
          type="button"
          class="btn btn-xs btn-primary"
          :disabled="!draft.name.trim()"
          @click="saveDraft"
        >
          {{
            editingIndex !== null
              ? currentLocale === "de"
                ? "Änderungen speichern"
                : "Save Changes"
              : currentLocale === "de"
                ? "Übernehmen"
                : "Apply"
          }}
        </button>
      </div>
    </div>

    <!-- Assigned Items Table -->
    <div
      v-if="items.length > 0"
      class="overflow-x-auto rounded-lg border border-base-300 bg-base-100"
    >
      <table class="table table-xs w-full">
        <thead class="bg-base-200/70">
          <tr>
            <th>{{ currentLocale === "de" ? "Name" : "Name" }}</th>
            <th>{{ currentLocale === "de" ? "Typ" : "Type" }}</th>
            <th v-if="mode === 'contact'">
              {{
                currentLocale === "de" ? "Organisation / E-Mail" : "Org / Email"
              }}
            </th>
            <th v-else>
              {{ currentLocale === "de" ? "Identifikator" : "Identifier" }}
            </th>
            <th>{{ currentLocale === "de" ? "Rolle(n)" : "Role(s)" }}</th>
            <th class="text-right w-20">
              {{ currentLocale === "de" ? "Aktionen" : "Actions" }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(item, idx) in items"
            :key="idx"
            class="hover:bg-base-200/40"
          >
            <td class="font-semibold text-base-content">
              {{ item.name }}
            </td>
            <td>
              <span class="badge badge-xs badge-ghost">
                {{ formatType(item.type || item.actorType) }}
              </span>
            </td>
            <td v-if="mode === 'contact'" class="text-xs text-base-content/75">
              <div v-if="item.organization">{{ item.organization }}</div>
              <div v-if="item.email" class="text-[11px] opacity-75">
                {{ item.email }}
              </div>
              <span v-if="!item.organization && !item.email" class="opacity-40"
                >—</span
              >
            </td>
            <td
              v-else
              class="text-xs font-mono text-base-content/75 max-w-[180px] truncate"
            >
              {{ item.id || "—" }}
            </td>
            <td>
              <div class="flex flex-wrap gap-1">
                <span
                  v-for="(role, rIdx) in extractRoles(item)"
                  :key="rIdx"
                  class="badge badge-xs badge-outline badge-primary font-medium whitespace-nowrap h-5 px-2 gap-1"
                  :title="parseRoleDisplay(role).uri || role"
                >
                  <span>{{ parseRoleDisplay(role).label }}</span>
                  <span
                    v-if="parseRoleDisplay(role).scheme"
                    class="opacity-65 text-[9px] font-mono"
                  >
                    {{ parseRoleDisplay(role).scheme }}
                  </span>
                </span>
                <span
                  v-if="extractRoles(item).length === 0"
                  class="text-xs opacity-40"
                >
                  —
                </span>
              </div>
            </td>
            <td class="text-right">
              <div class="inline-flex items-center gap-1">
                <button
                  type="button"
                  class="btn btn-xs btn-ghost text-info"
                  :title="currentLocale === 'de' ? 'Bearbeiten' : 'Edit'"
                  @click="openEditForm(idx)"
                >
                  ✏️
                </button>
                <button
                  type="button"
                  class="btn btn-xs btn-ghost text-error"
                  :title="currentLocale === 'de' ? 'Entfernen' : 'Remove'"
                  @click="removeItem(idx)"
                >
                  ✕
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!showForm"
      class="text-xs text-base-content/50 italic py-3 px-4 rounded-lg border border-dashed border-base-300 text-center"
    >
      {{
        currentLocale === "de"
          ? "Noch keine Einträge zugewiesen."
          : "No entries assigned yet."
      }}
    </div>

    <!-- Bottom Action Buttons (aligned with Collection Title layout) -->
    <div class="flex flex-wrap items-center gap-1.5 pt-1">
      <button
        type="button"
        class="btn btn-xs btn-primary gap-1"
        @click="openAddForm()"
      >
        <span>+</span>
        {{ currentLocale === "de" ? "Neu hinzufügen" : "Add New" }}
      </button>
      <button
        v-if="mode !== 'historical'"
        type="button"
        class="btn btn-xs btn-outline gap-1"
        @click="showOrgPicker = true"
      >
        🏛️
        {{
          currentLocale === "de" ? "Organisation wählen" : "Pick Organization"
        }}
      </button>
      <button
        v-if="mode !== 'historical'"
        type="button"
        class="btn btn-xs btn-outline btn-primary gap-1"
        @click="showPersonPicker = true"
      >
        👤
        {{
          currentLocale === "de"
            ? "Person wählen"
            : "Pick Person"
        }}
      </button>
    </div>

    <!-- Person Pool Picker Modal (hidden for historical mode) -->
    <PersonPickerModal
      v-if="mode !== 'historical'"
      :is-open="showPersonPicker"
      :current-locale="currentLocale"
      :mode="mode === 'contact' ? 'contacts' : 'actors'"
      :current-items="items"
      @close="showPersonPicker = false"
      @select="handlePickedPersons"
    />

    <!-- Organization Pool Picker Modal (hidden for historical mode) -->
    <OrganizationPickerModal
      v-if="mode !== 'historical'"
      :is-open="showOrgPicker"
      :current-locale="currentLocale"
      @close="showOrgPicker = false"
      @select="handlePickedOrg"
    />
  </div>
</template>

<script setup>
import { computed, reactive, ref } from "vue";
import PersonPickerModal from "./PersonPickerModal.vue";
import OrganizationPickerModal from "./OrganizationPickerModal.vue";
import { addOrUpdatePerson } from "../utils/sharedState.js";
import {
  searchOrcidPersons,
  fetchOrcidPersonDetails,
} from "../utils/orcidSearch.js";
import {
  getRolesForMode,
  formatRoleEntry,
  resolveRoleToVocabulary,
  parseRoleDisplay,
  searchRoleVocabularyLocal,
} from "../utils/roleVocabulary.js";

const props = defineProps({
  modelValue: {
    type: Array,
    default: () => [],
  },
  mode: {
    type: String,
    default: "activity", // 'historical' | 'contact' | 'activity'
  },
  currentLocale: {
    type: String,
    default: "de",
  },
  title: {
    type: String,
    default: "",
  },
  allowMultiRoles: {
    type: Boolean,
    default: null,
  },
});

const emit = defineEmits(["update:modelValue"]);

const items = computed(() =>
  Array.isArray(props.modelValue) ? props.modelValue : [],
);

const isMultiRole = computed(() =>
  props.allowMultiRoles !== null
    ? props.allowMultiRoles
    : props.mode !== "contact",
);

const resolvedTitle = computed(() => {
  if (props.title) return props.title;
  if (props.mode === "historical") {
    return props.currentLocale === "de"
      ? "Urheber:innen / Schöpfer:innen (Historisch)"
      : "Historical Creators / Authors";
  }
  if (props.mode === "contact") {
    return props.currentLocale === "de"
      ? "Kontaktpersonen"
      : "Contacts";
  }
  return props.currentLocale === "de"
    ? "Beteiligte Personen & Organisationen"
    : "Involved Persons & Organizations";
});

const datalistId = `person-roles-${Math.random().toString(36).slice(2, 9)}`;

const suggestedRoleEntries = computed(() =>
  getRolesForMode(props.mode === "historical" ? "historical" : props.mode === "contact" ? "contact" : "activity"),
);

const suggestedRoles = computed(() =>
  suggestedRoleEntries.value.map((r) => formatRoleEntry(r, props.currentLocale)),
);

const showForm = ref(false);
const editingIndex = ref(null);
const customRoleInput = ref("");
const selectedSingleRoleOption = ref("");
const showPersonPicker = ref(false);
const showOrgPicker = ref(false);

const roleVocabResults = ref([]);
const roleVocabLoading = ref(false);
const roleVocabOpen = ref(false);
const roleVocabTarget = ref("multi");
let roleVocabTimer = null;

const onRoleVocabSearch = (rawQuery, target = "multi") => {
  roleVocabTarget.value = target;
  const q = String(rawQuery || "").trim();
  const localHits = searchRoleVocabularyLocal(
    q,
    props.mode === "historical" ? "historical" : props.mode === "contact" ? "contact" : "all",
  ).map((r) => ({
    label: props.currentLocale === "en" ? r.labelEn : r.labelDe,
    uri: r.uri,
    scheme: r.scheme,
    formatted: formatRoleEntry(r, props.currentLocale),
  }));

  roleVocabResults.value = localHits.slice(0, 12);
  roleVocabOpen.value = roleVocabResults.value.length > 0;

  if (roleVocabTimer) clearTimeout(roleVocabTimer);
  if (q.length < 2) return;

  roleVocabTimer = setTimeout(async () => {
    roleVocabLoading.value = true;
    const lang = props.currentLocale === "de" ? "de" : "en";
    const remoteHits = [];
    const seen = new Set(localHits.map((h) => h.uri || h.label.toLowerCase()));
    const pushHit = (label, uri, scheme) => {
      if (!label) return;
      if (uri && /hector\.bcdh\.uni-bonn\.de/i.test(uri)) return;
      const key = uri || label.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      remoteHits.push({
        label,
        uri: uri || "",
        scheme,
        formatted: uri ? `${label} (${uri})` : label,
      });
    };

    try {
      const [h3dRes, hhaRes, gndRes] = await Promise.allSettled([
        fetch(
          `https://vocabs.bcdh.uni-bonn.de/rest/v1/hector_3d_documentation/search?query=${encodeURIComponent(q)}*&lang=${lang}&maxhits=5`,
        ).then((r) => (r.ok ? r.json() : null)),
        fetch(
          `https://vocabs.bcdh.uni-bonn.de/rest/v1/hector_heritage_assets/search?query=${encodeURIComponent(q)}*&lang=${lang}&maxhits=5`,
        ).then((r) => (r.ok ? r.json() : null)),
        fetch(
          `https://lobid.org/gnd/search?q=${encodeURIComponent(q)}&filter=type:ProfessionOrOccupation&format=json&size=6`,
        ).then((r) => (r.ok ? r.json() : null)),
      ]);

      if (h3dRes.status === "fulfilled" && h3dRes.value?.results) {
        for (const r of h3dRes.value.results) {
          pushHit(r.prefLabel || r.altLabel, r.uri, "HECTOR");
        }
      }
      if (hhaRes.status === "fulfilled" && hhaRes.value?.results) {
        for (const r of hhaRes.value.results) {
          pushHit(r.prefLabel || r.altLabel, r.uri, "HECTOR");
        }
      }
      if (gndRes.status === "fulfilled" && Array.isArray(gndRes.value?.member)) {
        for (const m of gndRes.value.member) {
          pushHit(m.preferredName, m.id, "GND");
        }
      }
    } catch {
      // keep local controlled vocabulary hits
    } finally {
      roleVocabResults.value = [...localHits, ...remoteHits].slice(0, 14);
      roleVocabOpen.value = roleVocabResults.value.length > 0;
      roleVocabLoading.value = false;
    }
  }, 220);
};

const selectRoleVocabHit = (hit, target = "multi") => {
  if (!hit) return;
  const formatted = hit.formatted || (hit.uri ? `${hit.label} (${hit.uri})` : hit.label);
  if (target === "single") {
    draft.singleRole = formatted;
  } else {
    if (!draft.rolesList.includes(formatted)) {
      draft.rolesList.push(formatted);
    }
    customRoleInput.value = "";
  }
  roleVocabOpen.value = false;
};

const hideRoleVocabDelayed = () => {
  setTimeout(() => {
    roleVocabOpen.value = false;
  }, 160);
};

const isDraftRoleActive = (roleEntry) => {
  const formatted = formatRoleEntry(roleEntry, props.currentLocale);
  return draft.rolesList.some((r) => {
    const parsed = parseRoleDisplay(r);
    return (
      r === formatted ||
      (parsed.uri && parsed.uri === roleEntry.uri) ||
      parsed.label.toLowerCase() === roleEntry.labelDe.toLowerCase() ||
      parsed.label.toLowerCase() === roleEntry.labelEn.toLowerCase()
    );
  });
};

const toggleDraftRoleEntry = (roleEntry) => {
  const formatted = formatRoleEntry(roleEntry, props.currentLocale);
  const idx = draft.rolesList.findIndex((r) => {
    const parsed = parseRoleDisplay(r);
    return (
      r === formatted ||
      (parsed.uri && parsed.uri === roleEntry.uri) ||
      parsed.label.toLowerCase() === roleEntry.labelDe.toLowerCase() ||
      parsed.label.toLowerCase() === roleEntry.labelEn.toLowerCase()
    );
  });
  if (idx >= 0) {
    draft.rolesList.splice(idx, 1);
  } else {
    draft.rolesList.push(formatted);
  }
};

const onSingleRoleSelectChange = () => {
  if (selectedSingleRoleOption.value === "__custom__") {
    if (suggestedRoles.value.includes(draft.singleRole)) {
      draft.singleRole = "";
    }
  } else {
    draft.singleRole = selectedSingleRoleOption.value;
  }
};

const draft = reactive({
  name: "",
  type: "person",
  id: "",
  organization: "",
  email: "",
  singleRole: "",
  rolesList: [],
});

const extractRoles = (item) => {
  if (!item) return [];
  if (Array.isArray(item.roles)) {
    return item.roles.map((r) => String(r).trim()).filter(Boolean);
  }
  const raw = item.roles || item.role || "";
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
};

const formatType = (t) => {
  const val = (t || "person").toLowerCase();
  if (val === "organization" || val === "organisation") {
    return props.currentLocale === "de" ? "Organisation" : "Organisation";
  }
  if (val === "workshop") {
    return props.currentLocale === "de" ? "Werkstatt" : "Workshop";
  }
  return props.currentLocale === "de" ? "Person" : "Person";
};

const resetDraft = () => {
  draft.name = "";
  draft.type = "person";
  draft.id = "";
  draft.organization = "";
  draft.email = "";
  draft.singleRole = "";
  draft.rolesList = [];
  customRoleInput.value = "";
  selectedSingleRoleOption.value = "";
  inlineOrcidQuery.value = "";
  inlineOrcidResults.value = [];
  inlineOrcidOpen.value = false;
};

const inlineOrcidQuery = ref("");
const inlineOrcidResults = ref([]);
const inlineOrcidLoading = ref(false);
const inlineOrcidOpen = ref(false);
let inlineOrcidTimer = null;

const runInlineOrcidSearch = async () => {
  const q = inlineOrcidQuery.value.trim();
  if (q.length < 2) {
    inlineOrcidResults.value = [];
    inlineOrcidOpen.value = false;
    return;
  }
  inlineOrcidLoading.value = true;
  try {
    const hits = await searchOrcidPersons(q, { rows: 6 });
    inlineOrcidResults.value = hits;
    inlineOrcidOpen.value = hits.length > 0;
  } catch {
    inlineOrcidResults.value = [];
    inlineOrcidOpen.value = false;
  } finally {
    inlineOrcidLoading.value = false;
  }
};

const onInlineOrcidInput = () => {
  clearTimeout(inlineOrcidTimer);
  if (inlineOrcidQuery.value.trim().length < 2) {
    inlineOrcidResults.value = [];
    inlineOrcidOpen.value = false;
    return;
  }
  inlineOrcidTimer = setTimeout(runInlineOrcidSearch, 300);
};

const selectInlineOrcid = async (hit) => {
  if (!hit) return;
  draft.name = hit.name || draft.name;
  draft.id = hit.id || draft.id;
  if (hit.organization) draft.organization = hit.organization;
  if (hit.email) draft.email = hit.email;
  draft.type = "person";
  inlineOrcidOpen.value = false;
  inlineOrcidQuery.value = hit.name || hit.orcid;

  if (!draft.email || !draft.organization) {
    try {
      const details = await fetchOrcidPersonDetails(hit.orcid);
      if (details) {
        if (!draft.email && details.email) draft.email = details.email;
        if (!draft.organization && details.organization) {
          draft.organization = details.organization;
        }
      }
    } catch {
      // keep expanded-search fields
    }
  }
};

const openAddForm = () => {
  editingIndex.value = null;
  resetDraft();
  showForm.value = true;
};

const openEditForm = (idx) => {
  const item = items.value[idx];
  if (!item) return;
  editingIndex.value = idx;
  draft.name = item.name || "";
  draft.type = item.type || item.actorType || "person";
  draft.id = item.id || "";
  draft.organization = item.organization || "";
  draft.email = item.email || "";
  const roles = extractRoles(item);
  const resolvedFirst = resolveRoleToVocabulary(roles[0] || "", props.currentLocale);
  draft.singleRole = resolvedFirst;
  selectedSingleRoleOption.value = !draft.singleRole
    ? ""
    : suggestedRoles.value.includes(draft.singleRole)
      ? draft.singleRole
      : "__custom__";
  draft.rolesList = roles.map((r) => resolveRoleToVocabulary(r, props.currentLocale));
  customRoleInput.value = "";
  showForm.value = true;
};

const closeForm = () => {
  showForm.value = false;
  editingIndex.value = null;
  resetDraft();
};

const toggleDraftRole = (role) => {
  const resolved = resolveRoleToVocabulary(role, props.currentLocale);
  const idx = draft.rolesList.indexOf(resolved);
  if (idx >= 0) {
    draft.rolesList.splice(idx, 1);
  } else {
    draft.rolesList.push(resolved);
  }
};

const addCustomRole = () => {
  const val = customRoleInput.value.trim();
  if (!val) return;
  const resolved = resolveRoleToVocabulary(val, props.currentLocale);
  if (!draft.rolesList.includes(resolved)) {
    draft.rolesList.push(resolved);
  }
  customRoleInput.value = "";
  roleVocabOpen.value = false;
};

const removeDraftRole = (idx) => {
  draft.rolesList.splice(idx, 1);
};

const buildEntryFromDraft = () => {
  const normalizedType =
    draft.type === "organisation" ? "organization" : draft.type || "person";
  if (props.mode === "contact") {
    // CARARE 2.0.6 XSD <contacts> does NOT allow a <type> child element
    return {
      name: draft.name.trim(),
      role: draft.singleRole.trim(),
      organization: draft.organization.trim(),
      email: draft.email.trim(),
    };
  }
  const rolesOut = isMultiRole.value
    ? [...draft.rolesList]
    : draft.singleRole.trim()
      ? [draft.singleRole.trim()]
      : [];
  return {
    name: draft.name.trim(),
    id: draft.id.trim(),
    type: normalizedType,
    roles: rolesOut,
  };
};

const saveDraft = () => {
  if (!draft.name.trim()) return;
  const entry = buildEntryFromDraft();
  const next = [...items.value];
  if (editingIndex.value !== null && editingIndex.value >= 0) {
    next[editingIndex.value] = entry;
  } else {
    next.push(entry);
    if (props.mode === "historical") {
      recordRecentHistoricalCreator(entry);
    } else {
      // Persist person identity in pool without roles
      addOrUpdatePerson({
        name: entry.name,
        id: entry.id || "",
        organization: entry.organization || "",
        email: entry.email || "",
        type: entry.type || "person",
      });
    }
  }
  emit("update:modelValue", next);
  closeForm();
};

// --- Historical Creators: GND & HECTOR Search + Last 5 Recently Used ---
const RECENT_HIST_KEY = "hermes_recent_historical_creators_v1";
const loadRecentHistorical = () => {
  try {
    const raw = localStorage.getItem(RECENT_HIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
};
const recentHistoricalCreators = ref(loadRecentHistorical());
const recordRecentHistoricalCreator = (entry) => {
  if (!entry || !entry.name) return;
  const clean = {
    name: String(entry.name).trim(),
    id: String(entry.id || "").trim(),
    type: entry.type || "person",
    roles: Array.isArray(entry.roles) ? entry.roles : [],
  };
  const next = [
    clean,
    ...recentHistoricalCreators.value.filter(
      (r) => r.name.toLowerCase() !== clean.name.toLowerCase(),
    ),
  ].slice(0, 5);
  recentHistoricalCreators.value = next;
  try {
    localStorage.setItem(RECENT_HIST_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
};

const histSearchQuery = ref("");
const histSearchSource = ref("all"); // 'all' | 'gnd' | 'hector'
const histSearchResults = ref([]);
const histSearchLoading = ref(false);
const histDropdownOpen = ref(false);
let histSearchTimer = null;

const onHistSearchInput = () => {
  clearTimeout(histSearchTimer);
  const q = histSearchQuery.value.trim();
  if (q.length < 2) {
    histSearchResults.value = [];
    histDropdownOpen.value = false;
    return;
  }
  histSearchTimer = setTimeout(runHistSearch, 280);
};

const runHistSearch = async () => {
  const q = histSearchQuery.value.trim();
  if (q.length < 2) return;
  histSearchLoading.value = true;
  const results = [];
  const tasks = [];

  if (histSearchSource.value === "all" || histSearchSource.value === "gnd") {
    tasks.push(
      fetch(
        `https://lobid.org/gnd/search?q=${encodeURIComponent(q)}&filter=type:Person%20OR%20type:CorporateBody&format=json&size=8`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const members = Array.isArray(data?.member) ? data.member : [];
          for (const m of members) {
            const name = m.preferredName || "";
            if (!name) continue;
            const types = Array.isArray(m.type) ? m.type : [];
            const mappedType = types.includes("CorporateBody")
              ? "organization"
              : "person";
            const sub =
              (Array.isArray(m.professionOrOccupation) &&
                m.professionOrOccupation[0]?.label) ||
              (Array.isArray(m.biographicalOrHistoricalInformation) &&
                m.biographicalOrHistoricalInformation[0]) ||
              m.gndIdentifier ||
              "";
            results.push({
              name,
              id: m.id || (m.gndIdentifier ? `https://d-nb.info/gnd/${m.gndIdentifier}` : ""),
              type: mappedType,
              subtitle: sub,
              source: "GND",
            });
          }
        })
        .catch(() => {}),
    );
  }

  if (histSearchSource.value === "all" || histSearchSource.value === "hector") {
    const lang = props.currentLocale === "de" ? "de" : "en";
    tasks.push(
      fetch(
        `https://vocabs.bcdh.uni-bonn.de/rest/v1/hector_heritage_assets/search?query=${encodeURIComponent(q)}*&lang=${lang}`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const list = Array.isArray(data?.results) ? data.results : [];
          for (const item of list.slice(0, 8)) {
            const name = item.prefLabel || "";
            const uri = String(item.uri || "");
            if (!name || /hector\.bcdh\.uni-bonn\.de/i.test(uri)) continue;
            results.push({
              name,
              id: uri,
              type: /werkstatt|workshop|atelier/i.test(name)
                ? "workshop"
                : "person",
              subtitle: uri || "HECTOR",
              source: "HECTOR",
            });
          }
        })
        .catch(() => {}),
    );
  }

  await Promise.all(tasks);
  histSearchResults.value = results;
  histDropdownOpen.value = results.length > 0;
  histSearchLoading.value = false;
};

const addHistoricalQuickItem = (entry) => {
  if (!entry || !entry.name) return;
  const cleanName = entry.name.trim();
  const next = [...items.value];
  const exists = next.some(
    (item) => (item.name || "").trim().toLowerCase() === cleanName.toLowerCase(),
  );
  if (!exists) {
    const itemToAdd = {
      name: cleanName,
      id: entry.id || "",
      type: entry.type || "person",
      roles: Array.isArray(entry.roles) ? [...entry.roles] : [],
    };
    next.push(itemToAdd);
    emit("update:modelValue", next);
    recordRecentHistoricalCreator(itemToAdd);
  }
};

const selectHistResult = (res) => {
  addHistoricalQuickItem({
    name: res.name,
    id: res.id || "",
    type: res.type || "person",
    roles: [],
  });
  histSearchQuery.value = "";
  histSearchResults.value = [];
  histDropdownOpen.value = false;
};

const removeItem = (idx) => {
  const next = [...items.value];
  next.splice(idx, 1);
  emit("update:modelValue", next);
};

const handlePickedPersons = (selectedList) => {
  if (!Array.isArray(selectedList) || selectedList.length === 0) return;
  const next = [...items.value];
  selectedList.forEach((p) => {
    const pName = (p.name || "").trim();
    if (!pName) return;
    const exists = next.some(
      (item) => (item.name || "").trim().toLowerCase() === pName.toLowerCase(),
    );
    if (!exists) {
      if (props.mode === "contact") {
        next.push({
          name: pName,
          role: p.role || "",
          organization: p.organization || "",
          email: p.email || "",
        });
      } else {
        next.push({
          name: pName,
          id: p.id || "",
          type: p.type || "person",
          roles: Array.isArray(p.roles) ? p.roles : [],
        });
      }
    }
  });
  emit("update:modelValue", next);
};

const handlePickedOrg = (org) => {
  if (!org || !org.name) return;
  const orgName = org.name.trim();
  const next = [...items.value];
  const exists = next.some(
    (item) => (item.name || "").trim().toLowerCase() === orgName.toLowerCase(),
  );
  if (!exists) {
    if (props.mode === "contact") {
      next.push({
        name: orgName,
        role: "",
        organization: orgName,
        email: org.email || "",
      });
    } else {
      next.push({
        name: orgName,
        id: org.id || org.uri || "",
        type: "organization",
        roles: [],
      });
    }
    emit("update:modelValue", next);
  }
};
</script>
