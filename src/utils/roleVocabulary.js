/**
 * Authoritative Controlled Vocabulary for Person / Organization Roles
 * Combines MARC Relators (Library of Congress / Europeana / CARARE standard),
 * CRediT Contributor Roles Taxonomy (NISO / Dataverse / BonnData),
 * and Getty AAT for historical cultural heritage creators.
 */

export const ROLE_VOCABULARY = [
  // ── Activity / 3D Digitisation Roles (MARC Relators & CRediT) ──
  {
    id: "srv",
    labelDe: "Vermessung",
    labelEn: "Surveyor",
    uri: "http://id.loc.gov/vocabulary/relators/srv",
    scheme: "MARC",
    modes: ["activity"],
  },
  {
    id: "tch",
    labelDe: "Scan-Operator",
    labelEn: "Scan Operator",
    uri: "http://id.loc.gov/vocabulary/relators/tch",
    scheme: "MARC",
    modes: ["activity"],
  },
  {
    id: "cre",
    labelDe: "3D-Modelleur",
    labelEn: "3D Modeller",
    uri: "http://id.loc.gov/vocabulary/relators/cre",
    scheme: "MARC",
    modes: ["activity"],
  },
  {
    id: "edt",
    labelDe: "Postprocessing",
    labelEn: "Postprocessing",
    uri: "http://id.loc.gov/vocabulary/relators/edt",
    scheme: "MARC",
    modes: ["activity"],
  },
  {
    id: "pht",
    labelDe: "Fotograf",
    labelEn: "Photographer",
    uri: "http://id.loc.gov/vocabulary/relators/pht",
    scheme: "MARC",
    modes: ["activity"],
  },
  {
    id: "rev",
    labelDe: "Qualitätssicherung",
    labelEn: "Quality Assurance",
    uri: "https://credit.niso.org/contributor-roles/validation/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "pdr",
    labelDe: "Projektleitung",
    labelEn: "Project Lead",
    uri: "http://id.loc.gov/vocabulary/relators/pdr",
    scheme: "MARC",
    modes: ["activity", "contact"],
  },
  {
    id: "cur",
    labelDe: "Kurator",
    labelEn: "Curator",
    uri: "http://id.loc.gov/vocabulary/relators/cur",
    scheme: "MARC",
    modes: ["activity", "contact"],
  },
  {
    id: "credit_investigation",
    labelDe: "Datenerfassung & Untersuchung",
    labelEn: "Investigation",
    uri: "https://credit.niso.org/contributor-roles/investigation/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "credit_methodology",
    labelDe: "Methodik",
    labelEn: "Methodology",
    uri: "https://credit.niso.org/contributor-roles/methodology/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "credit_visualization",
    labelDe: "3D-Visualisierung",
    labelEn: "Visualization",
    uri: "https://credit.niso.org/contributor-roles/visualization/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "credit_software",
    labelDe: "Software & Skripting",
    labelEn: "Software",
    uri: "https://credit.niso.org/contributor-roles/software/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "credit_supervision",
    labelDe: "Fachliche Leitung",
    labelEn: "Supervision",
    uri: "https://credit.niso.org/contributor-roles/supervision/",
    scheme: "CRediT",
    modes: ["activity"],
  },
  {
    id: "res",
    labelDe: "Wissenschaftliche Bearbeitung",
    labelEn: "Researcher",
    uri: "http://id.loc.gov/vocabulary/relators/res",
    scheme: "MARC",
    modes: ["activity", "contact"],
  },

  // ── Contact / Metadata / Repository Roles ──
  {
    id: "dtc",
    labelDe: "Datenlieferant",
    labelEn: "Data Provider",
    uri: "http://id.loc.gov/vocabulary/relators/dtc",
    scheme: "MARC",
    modes: ["contact"],
  },
  {
    id: "dtm",
    labelDe: "Katalogisierer",
    labelEn: "Cataloguer",
    uri: "http://id.loc.gov/vocabulary/relators/dtm",
    scheme: "MARC",
    modes: ["contact"],
  },
  {
    id: "credit_data_curation",
    labelDe: "Digitalisierungsbeauftragter",
    labelEn: "Digitisation Officer",
    uri: "https://credit.niso.org/contributor-roles/data-curation/",
    scheme: "CRediT",
    modes: ["contact", "activity"],
  },
  {
    id: "ctb",
    labelDe: "Ansprechpartner",
    labelEn: "Contact Person",
    uri: "http://id.loc.gov/vocabulary/relators/ctb",
    scheme: "MARC",
    modes: ["contact"],
  },
  {
    id: "cph",
    labelDe: "Rechteinhaber",
    labelEn: "Rights Holder",
    uri: "http://id.loc.gov/vocabulary/relators/cph",
    scheme: "MARC",
    modes: ["contact"],
  },
  {
    id: "credit_project_admin",
    labelDe: "Projektadministration",
    labelEn: "Project Administration",
    uri: "https://credit.niso.org/contributor-roles/project-administration/",
    scheme: "CRediT",
    modes: ["contact", "activity"],
  },

  // ── Historical Creator Roles (MARC Relators & Getty AAT) ──
  {
    id: "scl",
    labelDe: "Bildhauer",
    labelEn: "Sculptor",
    uri: "http://id.loc.gov/vocabulary/relators/scl",
    scheme: "MARC",
    modes: ["historical"],
  },
  {
    id: "arc",
    labelDe: "Architekt",
    labelEn: "Architect",
    uri: "http://id.loc.gov/vocabulary/relators/arc",
    scheme: "MARC",
    modes: ["historical"],
  },
  {
    id: "art",
    labelDe: "Maler",
    labelEn: "Painter",
    uri: "http://id.loc.gov/vocabulary/relators/art",
    scheme: "MARC",
    modes: ["historical"],
  },
  {
    id: "aat_potter",
    labelDe: "Töpfer",
    labelEn: "Potter",
    uri: "http://vocab.getty.edu/aat/300025394",
    scheme: "AAT",
    modes: ["historical"],
  },
  {
    id: "aat_mintmaster",
    labelDe: "Münzmeister",
    labelEn: "Mintmaster",
    uri: "http://vocab.getty.edu/aat/300025465",
    scheme: "AAT",
    modes: ["historical"],
  },
  {
    id: "aat_goldsmith",
    labelDe: "Goldschmied",
    labelEn: "Goldsmith",
    uri: "http://vocab.getty.edu/aat/300025314",
    scheme: "AAT",
    modes: ["historical"],
  },
  {
    id: "aat_workshop",
    labelDe: "Werkstatt",
    labelEn: "Workshop",
    uri: "http://vocab.getty.edu/aat/300005092",
    scheme: "AAT",
    modes: ["historical"],
  },
  {
    id: "dnr",
    labelDe: "Stifter",
    labelEn: "Donor",
    uri: "http://id.loc.gov/vocabulary/relators/dnr",
    scheme: "MARC",
    modes: ["historical"],
  },
  {
    id: "pat",
    labelDe: "Auftraggeber",
    labelEn: "Patron",
    uri: "http://id.loc.gov/vocabulary/relators/pat",
    scheme: "MARC",
    modes: ["historical"],
  },
];

export function formatRoleEntry(entry, locale = "de") {
  if (!entry) return "";
  const label = locale === "en" ? entry.labelEn || entry.labelDe : entry.labelDe || entry.labelEn;
  return entry.uri ? `${label} (${entry.uri})` : label;
}

export function getRolesForMode(mode = "activity") {
  return ROLE_VOCABULARY.filter((r) => r.modes.includes(mode));
}

export function resolveRoleToVocabulary(rawRole, locale = "de") {
  const clean = String(rawRole || "").trim();
  if (!clean) return "";
  if (/https?:\/\/\S+/i.test(clean)) return clean;
  const lower = clean.toLowerCase();
  const match = ROLE_VOCABULARY.find(
    (r) =>
      r.labelDe.toLowerCase() === lower ||
      r.labelEn.toLowerCase() === lower ||
      r.id.toLowerCase() === lower,
  );
  if (match) return formatRoleEntry(match, locale);
  return clean;
}

export function parseRoleDisplay(rawRole) {
  const str = String(rawRole || "").trim();
  const m = str.match(/^(.+?)\s*\((https?:\/\/[^)]+)\)\s*$/);
  if (m) {
    const label = m[1].trim();
    const uri = m[2].trim();
    let scheme = "URI";
    if (uri.includes("id.loc.gov/vocabulary/relators")) scheme = "MARC";
    else if (uri.includes("credit.niso.org")) scheme = "CRediT";
    else if (uri.includes("vocab.getty.edu/aat")) scheme = "AAT";
    else if (uri.includes("vocabs.bcdh.uni-bonn.de")) scheme = "HECTOR";
    else if (uri.includes("d-nb.info/gnd")) scheme = "GND";
    return { label, uri, scheme, raw: str };
  }
  return { label: str, uri: "", scheme: "", raw: str };
}

export function searchRoleVocabularyLocal(query, mode = "all") {
  const q = String(query || "").trim().toLowerCase();
  const pool =
    mode === "all"
      ? ROLE_VOCABULARY
      : ROLE_VOCABULARY.filter((r) => r.modes.includes(mode));
  if (!q) return pool;
  return ROLE_VOCABULARY.filter(
    (r) =>
      r.labelDe.toLowerCase().includes(q) ||
      r.labelEn.toLowerCase().includes(q) ||
      r.scheme.toLowerCase().includes(q) ||
      r.uri.toLowerCase().includes(q),
  );
}
