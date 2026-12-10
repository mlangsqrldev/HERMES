import { ref } from "vue";

const MAX_RECENT_TERMS = 20;

const defaultSeeds = {
  materials: [
    { label: "Marmor", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_8c577840" },
    { label: "Bronze", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ed90a8b2" },
    { label: "Kalkstein", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_7372d7af" },
    { label: "Ton", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_f578fdcc" },
    { label: "Gold", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_34a5ac42" },
    { label: "Silber", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_57b4fb04" },
    { label: "Holz", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_734554e4" },
    { label: "Elfenbein", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_70672a05" },
    { label: "Alabaster", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_7edf4b2d" },
    { label: "Granit", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_da2041c4" },
    { label: "Glas", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_55f972de" },
    { label: "Eisen", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_0c2e2cf7" },
    { label: "Sandstein", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_98fef4ec" },
    { label: "Kupfer", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_d9bafa92" },
    { label: "Porphyr", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_d6c1c4c2" },
    { label: "Basalt", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_1801518d" },
    { label: "Blei", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_6900286a" },
    { label: "Bein", uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_de03068e" },
  ],
  monument_type: [
    {
      label: "Grab",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_d33a8f22",
      facet: "Architekturtyp",
    },
    {
      label: "Grabrelief",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9b922858",
      facet: "Plastik",
    },
    {
      label: "Grabbau",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_c97ec1e6",
      facet: "Architekturtyp",
    },
    {
      label: "Grabpfeiler",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_fd246759",
      facet: "Architekturtyp",
    },
    {
      label: "Statue",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_40fa8b34",
      facet: "Plastik",
    },
    {
      label: "Statuengruppe",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_a83004fb",
      facet: "Plastik",
    },
    {
      label: "Relief",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_3081a4fd",
      facet: "Plastik",
    },
    {
      label: "Sarkophag",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_d5445979",
      facet: "Behälter",
    },
    {
      label: "Tempel",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_3ce7e57c",
      facet: "Architekturtyp",
    },
    {
      label: "Tempelgrab",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_7fffdd00",
      facet: "Architekturtyp",
    },
    {
      label: "Altar",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9863d832",
      facet: "Architekturtyp",
    },
    {
      label: "Altargrab",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_568f16c9",
      facet: "Architekturtyp",
    },
    {
      label: "Porträt",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_2677f8ad",
      facet: "Plastik",
    },
    {
      label: "Bauplastik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ec5847fa",
      facet: "Plastik",
    },
    {
      label: "Gefäß",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_43d07f2a",
      facet: "Behälter",
    },
    {
      label: "Steleon",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_8f9c358b",
      facet: "Architekturtyp",
    },
    {
      label: "Synagoge",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_afff848b",
      facet: "Architekturtyp",
    },
    {
      label: "Heiligtum",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ede4a1b9",
      facet: "Architekturtyp",
    },
    {
      label: "Kandelaber",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_0014d071",
      facet: "Beleuchtungsgerät",
    },
  ],
  epochs: [
    {
      label: "Spätklassik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_9c4fae85",
    },
    {
      label: "Klassische Periode",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_4a572b1e",
    },
    {
      label: "Frühklassik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_08466b04",
    },
    {
      label: "Hellenismus",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_b3634024",
    },
    {
      label: "Archaik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_c0199182",
    },
    {
      label: "Römische Kaiserzeit",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_8b1d9bf5",
    },
    {
      label: "Spätantike",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_703080c9",
    },
    {
      label: "Geometrische Periode",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_651a2eb3",
    },
    {
      label: "Orientalisierende Periode",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_5fe19b67",
    },
    {
      label: "Bronzezeit",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_5f4e0c4b",
    },
  ],
  keywords: [
    {
      label: "Grabrelief",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9b922858",
      source: "HECTOR",
    },
    {
      label: "Grabmonument",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_c97ec1e6",
      source: "HECTOR",
    },
    {
      label: "Statue",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_40fa8b34",
      source: "HECTOR",
    },
    {
      label: "Statuengruppe",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_a83004fb",
      source: "HECTOR",
    },
    {
      label: "Relief",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_3081a4fd",
      source: "HECTOR",
    },
    {
      label: "Sarkophag",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_d5445979",
      source: "HECTOR",
    },
    {
      label: "Steleon",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_8f9c358b",
      source: "HECTOR",
    },
    {
      label: "Heiligtum",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ede4a1b9",
      source: "HECTOR",
    },
    {
      label: "Tempel",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_3ce7e57c",
      source: "HECTOR",
    },
    {
      label: "Altar",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9863d832",
      source: "HECTOR",
    },
    {
      label: "Marmor",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_8c577840",
      source: "HECTOR",
    },
    {
      label: "Bronze",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ed90a8b2",
      source: "HECTOR",
    },
    {
      label: "Kalkstein",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_7372d7af",
      source: "HECTOR",
    },
    {
      label: "Spätklassik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_9c4fae85",
      source: "HECTOR",
    },
    {
      label: "Hellenismus",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_b3634024",
      source: "HECTOR",
    },
    {
      label: "Archaik",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_c0199182",
      source: "HECTOR",
    },
    {
      label: "Klassische Periode",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_4a572b1e",
      source: "HECTOR",
    },
    {
      label: "Römische Kaiserzeit",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_8b1d9bf5",
      source: "HECTOR",
    },
  ],
  dap_dap_1: [
    {
      label: "Bestoßungen & Absplitterungen",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/chippings",
      source: "HECTOR",
    },
    {
      label: "Rissbildung",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/cracks",
      source: "HECTOR",
    },
    {
      label: "Antike Drehspuren",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/turning_marks",
      source: "HECTOR",
    },
    {
      label: "Brandspuren / Ruß",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/fire_traces",
      source: "HECTOR",
    },
    {
      label: "Historische Restaurierungskittung",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/restoration_fill",
      source: "HECTOR",
    },
  ],
  dap_dap_2: [
    {
      label: "360°-Rundumerfassung",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/360_capture",
      source: "HECTOR",
    },
    {
      label: "Standfläche ausgespart",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/base_omitted",
      source: "HECTOR",
    },
    {
      label: "Hohlraum abgeschattet",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/cavity_omitted",
      source: "HECTOR",
    },
    {
      label: "Berührungslos (markerless)",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/markerless",
      source: "HECTOR",
    },
    {
      label: "scale bar alignment",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/scale_bar_alignment",
      source: "HECTOR",
    },
  ],
  dap_dap_3: [
    {
      label: "holes filled",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/holes_filled",
      source: "HECTOR",
    },
    {
      label: "icp registration",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/icp_registration",
      source: "HECTOR",
    },
    {
      label: "decimation",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/decimation",
      source: "HECTOR",
    },
    {
      label: "noise removal",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/noise_removal",
      source: "HECTOR",
    },
    {
      label: "point cloud alignment",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/point_cloud_alignment",
      source: "HECTOR",
    },
  ],
  dap_dap_4: [
    {
      label: "delighting",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/delighting",
      source: "HECTOR",
    },
    {
      label: "uv unwrapping",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/uv_unwrapping",
      source: "HECTOR",
    },
    {
      label: "texture baking",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/texture_baking",
      source: "HECTOR",
    },
    {
      label: "color checker calibration",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/color_calibration",
      source: "HECTOR",
    },
    {
      label: "pbr roughness mapping",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/pbr_mapping",
      source: "HECTOR",
    },
  ],
  dap_dap_5: [
    {
      label: "London Charter Principle 4",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/london_charter_4",
      source: "HECTOR",
    },
    {
      label: "Seville Principles",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/seville_principles",
      source: "HECTOR",
    },
    {
      label: "Keine spekulative Ergänzung",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/no_speculation",
      source: "HECTOR",
    },
    {
      label: "Konservatorische Auflagen",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/conservation_rules",
      source: "HECTOR",
    },
    {
      label: "Objektsicherheit (Standsicherheit)",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/object_safety",
      source: "HECTOR",
    },
  ],
  dap_dap_6: [
    {
      label: "Materielle Spuren erhalten",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/traces_preserved",
      source: "HECTOR",
    },
    {
      label: "Beschädigungen dokumentiert",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/damage_documented",
      source: "HECTOR",
    },
    {
      label: "Hohlraum unvollständig",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/cavity_unrecorded",
      source: "HECTOR",
    },
    {
      label: "Standfläche plan geschlossen",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/base_closed",
      source: "HECTOR",
    },
    {
      label: "Originalgeometrie intakt",
      uri: "http://vocabs.bcdh.uni-bonn.de/hector/geometry_intact",
      source: "HECTOR",
    },
  ],
};

const vocabRefs = {};

export function getRecentVocabList(vocabKey) {
  const key = String(vocabKey || "general")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  if (!vocabRefs[key]) {
    const storageKey = `hermes_recent_vocab_${key}`;
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = parsed.filter(
            (item) =>
              item &&
              item.source !== "Getty AAT" &&
              !/hector\.bcdh\.uni-bonn\.de/i.test(item.uri || ""),
          );
          if (filtered.length > 0) {
            if (filtered.length !== parsed.length) {
              // Auto-migrate stale localStorage caches that contained dead hector.bcdh.uni-bonn.de URIs
              const seedFallback = defaultSeeds[key] ? [...defaultSeeds[key]] : [];
              const merged = [...filtered];
              const seen = new Set(merged.map((m) => (m.label || "").toLowerCase()));
              for (const s of seedFallback) {
                if (!seen.has((s.label || "").toLowerCase())) {
                  seen.add((s.label || "").toLowerCase());
                  merged.push(s);
                }
              }
              vocabRefs[key] = ref(merged.slice(0, MAX_RECENT_TERMS));
              try {
                localStorage.setItem(storageKey, JSON.stringify(vocabRefs[key].value));
              } catch {
                // ignore
              }
              return vocabRefs[key];
            }
            vocabRefs[key] = ref(filtered.slice(0, MAX_RECENT_TERMS));
            return vocabRefs[key];
          }
        }
      }
    } catch (e) {
      console.warn("Failed reading recent vocab from localStorage:", e);
    }

    const initial = defaultSeeds[key] ? [...defaultSeeds[key]] : [];
    vocabRefs[key] = ref(initial.slice(0, MAX_RECENT_TERMS));
    try {
      localStorage.setItem(storageKey, JSON.stringify(vocabRefs[key].value));
    } catch (e) {
      // ignore
    }
  }
  return vocabRefs[key];
}

export function recordRecentVocabTerm(vocabKey, termItem) {
  if (!termItem) return;
  const key = String(vocabKey || "general")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  const listRef = getRecentVocabList(key);

  let label = "";
  let uri = "";
  let facet = "";

  if (typeof termItem === "string") {
    const trimmed = termItem.trim();
    if (!trimmed) return;
    const match = trimmed.match(/^(.*?)\s*<([^>]+)>$/);
    if (match) {
      label = match[1].trim();
      uri = match[2].trim();
    } else {
      label = trimmed;
    }
  } else if (typeof termItem === "object") {
    label =
      termItem.label ||
      termItem.prefLabel ||
      termItem._value ||
      termItem.name ||
      "";
    uri = termItem.uri || termItem["#termUID"] || termItem.id || "";
    facet = termItem.facet || "";
  }

  label = String(label).trim();
  if (!label) return;
  if (/hector\.bcdh\.uni-bonn\.de/i.test(uri)) {
    uri = "";
  }

  const current = listRef.value || [];
  const lowerLabel = label.toLowerCase();

  // Remove existing duplicate (by label or URI)
  const filtered = current.filter((item) => {
    const itemLabel =
      typeof item === "object"
        ? (item.label || item.prefLabel || "").toLowerCase()
        : String(item).toLowerCase();
    const itemUri = typeof item === "object" ? item.uri || "" : "";
    if (uri && itemUri && uri === itemUri) return false;
    return itemLabel !== lowerLabel;
  });

  const entry = {
    label,
    uri: uri || "",
    ...(facet ? { facet } : {}),
  };

  filtered.unshift(entry);
  const updated = filtered.slice(0, MAX_RECENT_TERMS);
  listRef.value = updated;

  try {
    localStorage.setItem(`hermes_recent_vocab_${key}`, JSON.stringify(updated));
  } catch (e) {
    console.error("Failed saving recent vocab terms:", e);
  }
}
