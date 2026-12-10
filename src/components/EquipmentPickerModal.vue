<template>
  <dialog class="modal z-[9999]" :class="{ 'modal-open': isOpen }">
    <div
      class="modal-box max-w-4xl p-0 overflow-hidden flex flex-col max-h-[90vh] bg-base-100 shadow-2xl border border-base-300"
    >
      <!-- Header -->
      <div
        class="p-5 bg-base-200/80 border-b border-base-300 flex items-center justify-between"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center font-bold text-lg shadow-sm"
          >
            📷
          </div>
          <div>
            <h3 class="font-bold text-lg leading-tight text-base-content">
              {{
                mode === "manage"
                  ? locale === "de"
                    ? "Geräte- & Hardware-Pool verwalten"
                    : "Manage Equipment & Hardware Pool"
                  : locale === "de"
                    ? "Gerät / Hardware auswählen"
                    : "Select Equipment / Device"
              }}
            </h3>
            <p class="text-xs text-base-content/60 mt-0.5">
              {{
                mode === "manage"
                  ? locale === "de"
                    ? "Zentraler Datenpool für 3D-Scanner, Kameras, Objektive, Geodäsie und Kalibriertargets. Steht allen Aktivitäten zur Verfügung."
                    : "Central pool for 3D scanners, cameras, lenses, geodetic gear and calibration targets. Available across all activities."
                  : locale === "de"
                    ? "Wählen Sie ein oder mehrere Geräte per Checkbox aus dem Pool zur Übernahme."
                    : "Select one or more devices via checkboxes from the pool."
              }}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="btn btn-sm btn-circle btn-ghost"
          @click="emitClose"
        >
          ✕
        </button>
      </div>

      <!-- Search & Controls Bar -->
      <div
        class="p-4 border-b border-base-200 bg-base-100 flex flex-col gap-2.5"
      >
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex-1 min-w-[220px] relative">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="size-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              v-model="searchQuery"
              :placeholder="
                locale === 'de'
                  ? 'Nach Modell, Hersteller, Typ oder Spezifikation suchen...'
                  : 'Search by model, maker, type or specs...'
              "
              class="input input-sm input-bordered w-full pl-9 focus:border-accent text-xs"
            />
            <button
              v-if="searchQuery"
              type="button"
              @click="searchQuery = ''"
              class="btn btn-xs btn-ghost btn-circle absolute right-2 top-1/2 -translate-y-1/2"
            >
              ✕
            </button>
          </div>

          <!-- Manufacturer Filter Dropdown -->
          <select
            v-model="filterManufacturer"
            class="select select-sm select-bordered text-xs min-w-[165px] max-w-[220px]"
            :aria-label="locale === 'de' ? 'Hersteller filtern' : 'Filter by manufacturer'"
          >
            <option value="all">
              {{
                locale === "de"
                  ? `Alle Hersteller (${availableManufacturers.length})`
                  : `All Manufacturers (${availableManufacturers.length})`
              }}
            </option>
            <option
              v-for="maker in availableManufacturers"
              :key="maker"
              :value="maker"
            >
              {{ maker }}
            </option>
          </select>

          <!-- Toggle Add Form Button -->
          <button
            type="button"
            class="btn btn-sm btn-outline btn-accent gap-1"
            @click="showAddForm = !showAddForm"
          >
            <span class="text-base font-bold">{{ showAddForm ? "−" : "+" }}</span>
            {{ locale === "de" ? "Neues Gerät anlegen" : "Add Equipment" }}
          </button>
        </div>

        <!-- Category Filter Chips + Filter Reset -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 flex-wrap">
            <button
              v-for="cat in categoryChips"
              :key="cat.id"
              type="button"
              class="btn btn-xs"
              :class="
                filterCategory === cat.id
                  ? 'btn-neutral'
                  : 'btn-ghost border border-base-300'
              "
              @click="filterCategory = cat.id"
            >
              {{ cat.icon }} {{ locale === "de" ? cat.labelDe : cat.labelEn }}
              <span class="opacity-70 text-[10px]">({{ categoryCounts[cat.id] || 0 }})</span>
            </button>
          </div>

          <button
            v-if="hasActiveFilters"
            type="button"
            class="btn btn-xs btn-ghost text-accent"
            @click="resetFilters"
          >
            ↺ {{ locale === "de" ? "Filter zurücksetzen" : "Reset filters" }}
          </button>
        </div>
      </div>

      <!-- Add/Edit Form Collapsible -->
      <div
        v-if="showAddForm"
        class="p-4 bg-accent/5 border-b border-accent/20 animate-fadeIn"
      >
        <h4
          class="font-bold text-xs uppercase text-accent mb-3 flex items-center gap-1.5"
        >
          <span>{{ editingIndex !== null ? "✏️" : "✨" }}</span>
          <span>{{
            editingIndex !== null
              ? locale === "de"
                ? "Gerät bearbeiten"
                : "Edit Equipment"
              : locale === "de"
                ? "Neues Gerät zur festen Liste hinzufügen"
                : "Add New Equipment to Master Pool"
          }}</span>
        </h4>
        <form
          @submit.prevent="saveEquipmentForm"
          class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div>
            <label class="label py-0.5"
              ><span class="label-text text-[11px] font-bold"
                >Modell / Gerätebezeichnung *</span
              ></label
            >
            <input
              type="text"
              v-model="formState.name"
              required
              placeholder="z.B. Nikon D850 oder GOM ATOS Q"
              class="input input-sm input-bordered w-full text-xs"
            />
          </div>
          <div>
            <label class="label py-0.5"
              ><span class="label-text text-[11px] font-bold"
                >Hersteller / Fabrikat</span
              ></label
            >
            <input
              type="text"
              v-model="formState.manufacturer"
              placeholder="z.B. Nikon, Sony, Carl Zeiss"
              class="input input-sm input-bordered w-full text-xs"
            />
          </div>
          <div>
            <label class="label py-0.5"
              ><span class="label-text text-[11px] font-bold"
                >Gerätetyp / Kategorie</span
              ></label
            >
            <input
              type="text"
              v-model="formState.type"
              placeholder="z.B. Vollformat-DSLR, 3D-Scanner (SLS)"
              class="input input-sm input-bordered w-full text-xs"
            />
          </div>
          <div>
            <label class="label py-0.5"
              ><span class="label-text text-[11px] font-bold"
                >Spezifikationen / Details</span
              ></label
            >
            <input
              type="text"
              v-model="formState.specs"
              placeholder="z.B. 45.7 MP BSI-Sensor, Blaulicht-Streifenmuster"
              class="input input-sm input-bordered w-full text-xs"
            />
          </div>
          <div
            class="md:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-2"
          >
            <button
              type="button"
              class="btn btn-xs btn-ghost"
              @click="cancelEdit"
            >
              {{ locale === "de" ? "Abbrechen" : "Cancel" }}
            </button>
            <button type="submit" class="btn btn-xs btn-accent font-bold">
              {{
                editingIndex !== null
                  ? locale === "de"
                    ? "Änderungen speichern"
                    : "Save Changes"
                  : locale === "de"
                    ? "Hinzufügen"
                    : "Add to Pool"
              }}
            </button>
          </div>
        </form>
      </div>

      <!-- Main Equipment Table / List -->
      <div class="flex-1 overflow-y-auto p-4">
        <div
          class="border border-base-200 rounded-xl overflow-hidden shadow-2xs bg-base-100"
        >
          <table class="table table-sm w-full">
            <thead
              class="bg-base-200/60 text-xs font-bold uppercase text-base-content/70"
            >
              <tr>
                <th v-if="mode === 'select'" class="w-10 text-center">
                  <input
                    type="checkbox"
                    class="checkbox checkbox-xs checkbox-accent"
                    :checked="allFilteredSelected"
                    :indeterminate="someFilteredSelected && !allFilteredSelected"
                    @change="toggleSelectAllFiltered"
                    :title="
                      locale === 'de'
                        ? 'Alle gefilterten Geräte auswählen / abwählen'
                        : 'Select / deselect all filtered devices'
                    "
                  />
                </th>
                <th>{{ locale === "de" ? "Gerätebezeichnung" : "Device" }}</th>
                <th class="w-28">{{ locale === "de" ? "Hersteller" : "Manufacturer" }}</th>
                <th class="w-36">{{ locale === "de" ? "Gerätetyp" : "Type" }}</th>
                <th>{{ locale === "de" ? "Spezifikationen" : "Specs" }}</th>
                <th class="w-36 text-right">{{ locale === "de" ? "Aktionen" : "Actions" }}</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(eq, idx) in filteredEquipment"
                :key="getEqKey(eq) || idx"
                class="hover cursor-pointer transition-colors"
                :class="
                  mode === 'select' && isSelected(eq)
                    ? 'bg-accent/10'
                    : ''
                "
                @click="mode === 'select' ? toggleSelect(eq) : null"
              >
                <td v-if="mode === 'select'" class="text-center" @click.stop>
                  <input
                    type="checkbox"
                    class="checkbox checkbox-xs checkbox-accent"
                    :checked="isSelected(eq)"
                    @change="toggleSelect(eq)"
                  />
                </td>
                <td>
                  <div class="flex items-center gap-2">
                    <span class="text-base">{{
                      getEquipmentIcon(eq.type, eq.name)
                    }}</span>
                    <div>
                      <div class="font-bold text-xs text-base-content">
                        {{ eq.name }}
                      </div>
                    </div>
                  </div>
                </td>
                <td class="text-xs text-base-content/75 font-medium">
                  {{ eq.manufacturer || "—" }}
                </td>
                <td>
                  <span class="badge badge-ghost badge-xs text-[10px]">{{
                    eq.type || "Allgemein"
                  }}</span>
                </td>
                <td
                  class="text-xs text-base-content/65 max-w-xs truncate"
                  :title="eq.specs"
                >
                  {{ eq.specs || "—" }}
                </td>
                <td class="text-right" @click.stop>
                  <div class="flex items-center justify-end gap-1">
                    <button
                      v-if="mode === 'select'"
                      type="button"
                      class="btn btn-xs btn-ghost border border-accent/40 text-accent hover:btn-accent gap-1 font-bold"
                      @click="selectSingleEquipment(eq)"
                      :title="
                        locale === 'de'
                          ? 'Nur dieses eine Gerät direkt übernehmen'
                          : 'Pick only this single device immediately'
                      "
                    >
                      ✓ {{ locale === "de" ? "Direkt" : "Pick" }}
                    </button>
                    <button
                      type="button"
                      class="btn btn-xs btn-ghost btn-circle text-base-content/60 hover:text-base-content"
                      @click="startEdit(eq)"
                      :title="locale === 'de' ? 'Bearbeiten' : 'Edit'"
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      class="btn btn-xs btn-ghost btn-circle text-error/60 hover:text-error"
                      @click="deleteEquipment(eq)"
                      :title="locale === 'de' ? 'Löschen' : 'Delete'"
                    >
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="filteredEquipment.length === 0">
                <td
                  :colspan="mode === 'select' ? 6 : 5"
                  class="text-center py-8 text-base-content/40 italic text-xs"
                >
                  {{
                    locale === "de"
                      ? "Kein Gerät im Pool gefunden."
                      : "No equipment found matching query."
                  }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Footer -->
      <div
        class="p-3 bg-base-200/60 border-t border-base-200 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div class="flex items-center gap-2 text-base-content/60 flex-wrap">
          <span>
            {{ filteredEquipment.length }} / {{ savedEquipment.length }}
            {{ locale === "de" ? "Geräte angezeigt" : "devices shown" }}
          </span>
          <template v-if="mode === 'select' && selectedKeys.length > 0">
            <span>•</span>
            <span class="badge badge-accent badge-sm font-bold">
              {{ selectedKeys.length }}
              {{ locale === "de" ? "ausgewählt" : "selected" }}
            </span>
            <button
              type="button"
              class="link link-hover text-[11px] opacity-75"
              @click="clearSelection"
            >
              {{ locale === "de" ? "Auswahl leeren" : "Clear selection" }}
            </button>
          </template>
          <span>•</span>
          <button
            type="button"
            class="link link-hover text-accent font-semibold text-[11px]"
            @click="resetEquipmentToDefaults"
            :title="
              locale === 'de'
                ? 'Setzt die Geräteliste auf die kuratierte Standardauswahl zurück'
                : 'Reset to default curated equipment'
            "
          >
            ↺
            {{
              locale === "de"
                ? "Auf Standard-Pool zurücksetzen"
                : "Reset to Defaults"
            }}
          </button>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn btn-sm btn-ghost" @click="emitClose">
            {{ locale === "de" ? "Schließen" : "Close" }}
          </button>
          <button
            v-if="mode === 'select'"
            type="button"
            class="btn btn-sm btn-accent font-bold gap-1"
            :disabled="selectedKeys.length === 0"
            @click="confirmMultiSelect"
          >
            ✓
            {{
              locale === "de"
                ? `Ausgewählte übernehmen (${selectedKeys.length})`
                : `Add Selected (${selectedKeys.length})`
            }}
          </button>
        </div>
      </div>
    </div>
    <form
      method="dialog"
      class="modal-backdrop bg-black/50 backdrop-blur-sm"
      @click="emitClose"
    >
      <button>close</button>
    </form>
  </dialog>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from "vue";
import {
  savedEquipment,
  addOrUpdateEquipment,
  removeSavedEquipment,
  updateSavedEquipment,
  resetEquipmentToDefaults,
} from "../utils/sharedState.js";

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  mode: {
    type: String,
    default: "manage", // 'manage' | 'select'
  },
  locale: {
    type: String,
    default: "de",
  },
});

const emit = defineEmits(["close", "select", "select-multiple"]);

const searchQuery = ref("");
const filterCategory = ref("all");
const filterManufacturer = ref("all");
const showAddForm = ref(false);
const editingIndex = ref(null);
const selectedKeys = ref([]);

const formState = reactive({
  id: "",
  name: "",
  manufacturer: "",
  type: "",
  specs: "",
});

const categoryChips = [
  { id: "all", icon: "📦", labelDe: "Alle", labelEn: "All" },
  { id: "camera", icon: "📸", labelDe: "Kameras", labelEn: "Cameras" },
  { id: "scanner", icon: "💡", labelDe: "3D-Scanner / TLS", labelEn: "3D Scanners / TLS" },
  { id: "optics", icon: "🔍", labelDe: "Objektive", labelEn: "Lenses" },
  { id: "geodesy", icon: "📐", labelDe: "Geodäsie / UAV", labelEn: "Geodesy / UAV" },
  { id: "lighting", icon: "⚡", labelDe: "Licht / Zubehör", labelEn: "Lighting / Gear" },
  { id: "calibration", icon: "🎯", labelDe: "Targets / Maßstab", labelEn: "Targets / Scale" },
];

const getEqKey = (eq) => {
  if (!eq) return "";
  return String(eq.id || `${eq.name || ""}::${eq.manufacturer || ""}`);
};

const matchesCategory = (eq, cat) => {
  if (cat === "all") return true;
  const t = `${eq.type || ""} ${eq.name || ""} ${eq.specs || ""}`.toLowerCase();
  if (cat === "camera") {
    return (
      t.includes("kamera") ||
      t.includes("camera") ||
      t.includes("dslr") ||
      t.includes("dslm") ||
      t.includes("mittelformat")
    );
  }
  if (cat === "scanner") {
    return (
      t.includes("scanner") ||
      t.includes("sls") ||
      t.includes("tls") ||
      t.includes("laser") ||
      t.includes("lidar")
    );
  }
  if (cat === "optics") {
    return (
      t.includes("objektiv") ||
      t.includes("optik") ||
      t.includes("lens") ||
      t.includes("nikkor")
    );
  }
  if (cat === "geodesy") {
    return (
      t.includes("tachymeter") ||
      t.includes("totalstation") ||
      t.includes("total station") ||
      t.includes("gnss") ||
      t.includes("dgps") ||
      t.includes("rtk") ||
      t.includes("gps") ||
      t.includes("drohne") ||
      t.includes("drone") ||
      t.includes("uav") ||
      t.includes("mavic") ||
      t.includes("phantom")
    );
  }
  if (cat === "lighting") {
    return (
      t.includes("blitz") ||
      t.includes("speedlite") ||
      t.includes("licht") ||
      t.includes("beleuchtung") ||
      t.includes("drehteller") ||
      t.includes("turntable") ||
      t.includes("polarisation")
    );
  }
  if (cat === "calibration") {
    return (
      t.includes("target") ||
      t.includes("kalibrier") ||
      t.includes("colorchecker") ||
      t.includes("maßstab") ||
      t.includes("scale")
    );
  }
  return true;
};

const getEquipmentIcon = (type = "", name = "") => {
  const t = `${type} ${name}`.toLowerCase();
  if (
    t.includes("scanner") ||
    t.includes("sls") ||
    t.includes("tls") ||
    t.includes("laser")
  )
    return "💡";
  if (t.includes("objektiv") || t.includes("optik") || t.includes("lens"))
    return "🔍";
  if (
    t.includes("tachymeter") ||
    t.includes("totalstation") ||
    t.includes("gnss") ||
    t.includes("dgps") ||
    t.includes("rtk")
  )
    return "📐";
  if (t.includes("drohne") || t.includes("drone") || t.includes("uav") || t.includes("mavic"))
    return "🚁";
  if (
    t.includes("target") ||
    t.includes("colorchecker") ||
    t.includes("maßstab") ||
    t.includes("scale")
  )
    return "🎯";
  if (t.includes("blitz") || t.includes("licht") || t.includes("beleuchtung"))
    return "⚡";
  if (t.includes("drehteller") || t.includes("turntable")) return "🔄";
  return "📷";
};

const availableManufacturers = computed(() => {
  const set = new Set();
  for (const eq of savedEquipment.value) {
    const m = String(eq.manufacturer || "").trim();
    if (m) set.add(m);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
});

const categoryCounts = computed(() => {
  const counts = {};
  for (const cat of categoryChips) {
    counts[cat.id] = savedEquipment.value.filter((eq) =>
      matchesCategory(eq, cat.id),
    ).length;
  }
  return counts;
});

const hasActiveFilters = computed(
  () =>
    filterCategory.value !== "all" ||
    filterManufacturer.value !== "all" ||
    Boolean(searchQuery.value.trim()),
);

const resetFilters = () => {
  filterCategory.value = "all";
  filterManufacturer.value = "all";
  searchQuery.value = "";
};

const filteredEquipment = computed(() => {
  return savedEquipment.value.filter((eq) => {
    if (!matchesCategory(eq, filterCategory.value)) return false;

    if (
      filterManufacturer.value !== "all" &&
      String(eq.manufacturer || "").trim() !== filterManufacturer.value
    ) {
      return false;
    }

    if (!searchQuery.value) return true;
    const q = searchQuery.value.toLowerCase().trim();
    return (
      (eq.name && eq.name.toLowerCase().includes(q)) ||
      (eq.manufacturer && eq.manufacturer.toLowerCase().includes(q)) ||
      (eq.type && eq.type.toLowerCase().includes(q)) ||
      (eq.specs && eq.specs.toLowerCase().includes(q))
    );
  });
});

const isSelected = (eq) => selectedKeys.value.includes(getEqKey(eq));

const toggleSelect = (eq) => {
  const key = getEqKey(eq);
  if (!key) return;
  const idx = selectedKeys.value.indexOf(key);
  if (idx >= 0) {
    selectedKeys.value.splice(idx, 1);
  } else {
    selectedKeys.value.push(key);
  }
};

const allFilteredSelected = computed(() => {
  if (filteredEquipment.value.length === 0) return false;
  return filteredEquipment.value.every((eq) => isSelected(eq));
});

const someFilteredSelected = computed(() =>
  filteredEquipment.value.some((eq) => isSelected(eq)),
);

const toggleSelectAllFiltered = () => {
  if (allFilteredSelected.value) {
    const filteredSet = new Set(filteredEquipment.value.map(getEqKey));
    selectedKeys.value = selectedKeys.value.filter((k) => !filteredSet.has(k));
  } else {
    const next = new Set(selectedKeys.value);
    filteredEquipment.value.forEach((eq) => {
      const k = getEqKey(eq);
      if (k) next.add(k);
    });
    selectedKeys.value = Array.from(next);
  }
};

const clearSelection = () => {
  selectedKeys.value = [];
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      selectedKeys.value = [];
    }
  },
);

const emitClose = () => {
  cancelEdit();
  selectedKeys.value = [];
  emit("close");
};

const handleModalEscape = (e) => {
  if (e.key === "Escape" && props.isOpen) {
    e.preventDefault();
    emitClose();
  }
};
onMounted(() => window.addEventListener("keydown", handleModalEscape));
onBeforeUnmount(() => window.removeEventListener("keydown", handleModalEscape));

const selectSingleEquipment = (eq) => {
  emit("select", { ...eq });
  emit("select-multiple", [{ ...eq }]);
  emitClose();
};

const confirmMultiSelect = () => {
  const keySet = new Set(selectedKeys.value);
  const picked = savedEquipment.value
    .filter((eq) => keySet.has(getEqKey(eq)))
    .map((eq) => ({ ...eq }));
  if (picked.length === 0) return;
  emit("select-multiple", picked);
  emit("select", picked.length === 1 ? picked[0] : picked);
  emitClose();
};

const startEdit = (eq) => {
  const idx = savedEquipment.value.findIndex(
    (e) =>
      e.id === eq.id ||
      (e.name === eq.name && e.manufacturer === eq.manufacturer),
  );
  editingIndex.value = idx >= 0 ? idx : null;
  formState.id = eq.id || `eq_${Date.now()}`;
  formState.name = eq.name || "";
  formState.manufacturer = eq.manufacturer || "";
  formState.type = eq.type || "";
  formState.specs = eq.specs || "";
  showAddForm.value = true;
};

const cancelEdit = () => {
  editingIndex.value = null;
  formState.id = "";
  formState.name = "";
  formState.manufacturer = "";
  formState.type = "";
  formState.specs = "";
  showAddForm.value = false;
};

const saveEquipmentForm = () => {
  if (!formState.name.trim()) return;

  if (editingIndex.value !== null && editingIndex.value >= 0) {
    updateSavedEquipment(editingIndex.value, { ...formState });
  } else {
    addOrUpdateEquipment({ ...formState });
  }

  cancelEdit();
};

const deleteEquipment = (eq) => {
  const idx = savedEquipment.value.findIndex(
    (e) =>
      e.id === eq.id ||
      (e.name === eq.name && e.manufacturer === eq.manufacturer),
  );
  if (idx >= 0) {
    removeSavedEquipment(idx);
  }
};
</script>

<style scoped>
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.animate-fadeIn {
  animation: fadeIn 0.15s ease-out forwards;
}
</style>
