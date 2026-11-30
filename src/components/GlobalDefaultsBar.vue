<template>
  <div class="flex flex-wrap items-center justify-center gap-2 min-w-0">
    <!-- 1. Global Metadata Language Selector -->
    <div
      class="flex flex-wrap items-center gap-1.5 px-2 py-1 rounded-xl bg-base-200/60 border border-base-300/70"
    >
      <span
        class="text-[11px] font-bold uppercase tracking-wider opacity-75 flex items-center gap-1"
        :title="
          currentLocale === 'de'
            ? 'Standard-Metadatensprache (lang) für neue Einträge'
            : 'Default Metadata Language (lang) for new entries'
        "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="size-3.5 text-primary shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
          />
        </svg>
        <span class="hidden 2xl:inline">{{
          currentLocale === "de" ? "Metadaten-Sprache:" : "Metadata Language:"
        }}</span>
        <span class="2xl:hidden">lang</span>
      </span>

      <div
        class="flex items-center border border-base-300 rounded-lg overflow-hidden bg-base-100"
      >
        <button
          v-for="lang in availableLanguages"
          :key="lang.code"
          type="button"
          class="btn btn-xs border-0 rounded-none px-1.5 min-w-0"
          :class="
            defaultMetadataLanguage === lang.code
              ? 'btn-primary'
              : 'btn-ghost opacity-60 hover:opacity-100'
          "
          @click="setLanguage(lang.code)"
          :title="lang.name"
        >
          <FlagIcon :code="lang.code" size="md" />
        </button>
      </div>

      <button
        type="button"
        class="btn btn-xs btn-outline btn-primary gap-1"
        @click="emitApplyLanguage"
        :title="
          currentLocale === 'de'
            ? 'Aktualisiert die Sprache in allen Feldern und Datensätzen'
            : 'Applies this language to all fields and records'
        "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="size-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          />
        </svg>
        <span class="hidden xl:inline">{{
          currentLocale === "de" ? "Auf alle" : "Apply to all"
        }}</span>
      </button>
    </div>

    <!-- 2. Pools, Settings & Global Rights -->
    <div class="flex items-center gap-1.5 flex-wrap">
        <!-- Person Pool -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-primary hover:bg-primary/10 shadow-xs"
          @click="isPersonModalOpen = true"
          :title="
            currentLocale === 'de'
              ? 'Zentralen Personen- und Akteurs-Pool öffnen und verwalten'
              : 'Open and manage central persons & actors pool'
          "
        >
          <span class="text-sm">👥</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "Personen" : "Persons"
          }}</span>
          <span class="badge badge-xs badge-neutral font-semibold">{{
            savedPersons.length
          }}</span>
        </button>

        <!-- Organization Pool -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-primary hover:bg-primary/10 shadow-xs"
          @click="isOrgModalOpen = true"
          :title="
            currentLocale === 'de'
              ? 'Zentralen Organisations- und Institutionen-Pool öffnen und verwalten'
              : 'Open and manage central organizations & institutions pool'
          "
        >
          <span class="text-sm">🏛️</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "Organisationen" : "Organizations"
          }}</span>
          <span
            class="badge badge-xs badge-primary font-semibold text-primary-content"
            >{{ savedOrganizations.length }}</span
          >
        </button>

        <!-- Software Pool -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-info hover:bg-info/10 shadow-xs"
          @click="isSoftwareModalOpen = true"
          :title="
            currentLocale === 'de'
              ? 'Zentralen Software- & Pipeline-Pool öffnen und verwalten'
              : 'Open and manage central software & pipeline pool'
          "
        >
          <span class="text-sm">💻</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "Software" : "Software"
          }}</span>
          <span class="badge badge-xs badge-info font-semibold">{{
            savedSoftware.length
          }}</span>
        </button>

        <!-- Equipment / Devices Pool -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-accent hover:bg-accent/10 shadow-xs"
          @click="isEquipmentModalOpen = true"
          :title="
            currentLocale === 'de'
              ? 'Zentralen Geräte- und Hardware-Pool (3D-Scanner, Kameras, Targets) verwalten'
              : 'Open and manage central equipment & hardware pool'
          "
        >
          <span class="text-sm">📷</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "Geräte" : "Equipment"
          }}</span>
          <span class="badge badge-xs badge-accent font-semibold">{{
            savedEquipment.length
          }}</span>
        </button>

        <!-- API Settings -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-secondary hover:bg-secondary/10 shadow-xs"
          @click="isApiSettingsOpen = true"
          :title="
            currentLocale === 'de'
              ? 'GeoNames-Zugangsdaten & optionale Repository-Erweiterungen (z. B. BonnData) konfigurieren'
              : 'Configure GeoNames credentials & optional repository extensions (e.g. BonnData)'
          "
        >
          <span class="text-sm">🔑</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "APIs" : "APIs"
          }}</span>
        </button>

        <!-- Rights Modal Trigger -->
        <button
          type="button"
          class="btn btn-xs gap-1.5 btn-outline border-base-300 hover:border-primary hover:bg-primary/10 shadow-xs"
          @click="isRightsModalOpen = true"
          :title="
            currentLocale === 'de'
              ? 'Globale Rechte & Bereichs-Abweichungen verwalten'
              : 'Manage global rights & per-section overrides'
          "
        >
          <span class="text-sm">⚖️</span>
          <span class="font-bold text-xs">{{
            currentLocale === "de" ? "Rechte" : "Rights"
          }}</span>
          <span
            class="badge badge-xs font-mono truncate max-w-[110px]"
            :class="globalRights.licence ? 'badge-primary' : 'badge-warning'"
            :title="
              globalRights.licence ||
              (currentLocale === 'de'
                ? 'Noch keine Lizenz gewählt'
                : 'No licence selected yet')
            "
          >
            {{
              getLicenceShortCode(globalRights.licence) ||
              (currentLocale === "de" ? "Nicht gesetzt" : "Unset")
            }}
          </span>
        </button>
    </div>

    <!-- Feedback Toast -->
    <div
      v-if="appliedToast"
      class="toast toast-bottom toast-end z-[9999]"
      role="status"
      aria-live="polite"
    >
      <div class="alert alert-success text-xs font-semibold shadow-lg py-2 px-3">
        <span>✓ {{ appliedToast }}</span>
      </div>
    </div>

    <!-- Modals teleported to body so header backdrop-filter/sticky stacking context never clips them -->
    <Teleport to="body">
      <!-- Person Pool Modal -->
      <PersonPickerModal
        :isOpen="isPersonModalOpen"
        mode="manage"
        @close="isPersonModalOpen = false"
      />

      <!-- Organization Pool Modal -->
      <OrganizationPickerModal
        :isOpen="isOrgModalOpen"
        mode="manage"
        :currentLocale="currentLocale"
        @close="isOrgModalOpen = false"
      />

      <!-- Software Pool Modal -->
      <SoftwarePickerModal
        :isOpen="isSoftwareModalOpen"
        mode="manage"
        :locale="currentLocale"
        @close="isSoftwareModalOpen = false"
      />

      <!-- Equipment Pool Modal -->
      <EquipmentPickerModal
        :isOpen="isEquipmentModalOpen"
        mode="manage"
        :locale="currentLocale"
        @close="isEquipmentModalOpen = false"
      />

      <!-- API Settings Modal -->
      <ApiSettingsModal
        :isOpen="isApiSettingsOpen"
        :currentLocale="currentLocale"
        @close="isApiSettingsOpen = false"
      />

      <!-- Rights & Licenses Modal -->
      <RightsSettingsModal
        :isOpen="isRightsModalOpen"
        :locale="currentLocale"
        :collectionForm="collectionForm"
        :heritageItems="heritageItems"
        :digitalItems="digitalItems"
        @close="isRightsModalOpen = false"
        @apply-rights="onApplyRightsFromModal"
      />
    </Teleport>
  </div>
</template>

<script setup>
import { ref } from "vue";
import {
  defaultMetadataLanguage,
  globalRights,
  savedPersons,
  savedOrganizations,
  savedSoftware,
  savedEquipment,
  getLicenceShortCode,
} from "../utils/sharedState.js";
import PersonPickerModal from "./PersonPickerModal.vue";
import OrganizationPickerModal from "./OrganizationPickerModal.vue";
import SoftwarePickerModal from "./SoftwarePickerModal.vue";
import EquipmentPickerModal from "./EquipmentPickerModal.vue";
import ApiSettingsModal from "./ApiSettingsModal.vue";
import RightsSettingsModal from "./RightsSettingsModal.vue";
import FlagIcon from "./FlagIcon.vue";

const props = defineProps({
  currentLocale: {
    type: String,
    default: "de",
  },
  collectionForm: {
    type: Object,
    default: null,
  },
  heritageItems: {
    type: Array,
    default: () => [],
  },
  digitalItems: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits([
  "apply-rights",
  "apply-language",
  "apply-collection",
]);

const isRightsModalOpen = ref(false);
const isPersonModalOpen = ref(false);
const isOrgModalOpen = ref(false);
const isSoftwareModalOpen = ref(false);
const isEquipmentModalOpen = ref(false);
const isApiSettingsOpen = ref(false);
const appliedToast = ref("");

const availableLanguages = [
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "el", name: "Ελληνικά", flag: "🇬🇷" },
];

const setLanguage = (langCode) => {
  defaultMetadataLanguage.value = langCode;
  showToast(
    props.currentLocale === "de"
      ? `Standard-Sprache für neue Einträge: "${langCode.toUpperCase()}"`
      : `Default language for new entries: "${langCode.toUpperCase()}"`,
  );
};

const emitApplyLanguage = () => {
  const msg =
    props.currentLocale === "de"
      ? `Möchten Sie die Sprache "${defaultMetadataLanguage.value.toUpperCase()}" auf alle vorhandenen Felder und Datensätze anwenden?`
      : `Apply language "${defaultMetadataLanguage.value.toUpperCase()}" to all existing fields and records?`;
  if (typeof window !== "undefined" && !window.confirm(msg)) return;
  emit("apply-language", defaultMetadataLanguage.value);
  showToast(
    props.currentLocale === "de"
      ? `Sprache "${defaultMetadataLanguage.value.toUpperCase()}" auf alle Datensätze angewendet!`
      : `Language "${defaultMetadataLanguage.value.toUpperCase()}" applied to all records!`,
  );
};

const onApplyRightsFromModal = (rights) => {
  emit("apply-rights", rights);
  showToast(
    props.currentLocale === "de"
      ? "Rechte & Lizenzen für alle Abschnitte übernommen!"
      : "Rights & licenses applied to all sections!",
  );
};

const showToast = (msg) => {
  appliedToast.value = msg;
  setTimeout(() => {
    appliedToast.value = "";
  }, 3500);
};
</script>
