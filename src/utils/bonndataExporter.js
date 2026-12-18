/**
 * Optional Repository Extension: BonnData / Dataverse Exporter
 *
 * Maps HERMES / CARARE 2.0.6 project metadata to a Dataverse / BonnData
 * Native API Dataset JSON payload (`POST /api/dataverses/:alias/datasets`
 * or `PUT /api/datasets/:persistentId/versions/:draft`).
 *
 * Designed as a clean, self-contained reference template that institutions
 * can copy and adapt for other Dataverse instances or repositories
 * (e.g. Zenodo, RADAR, ARCHE, IANUS, DaSCH).
 */

/**
 * Central repository template configuration.
 * Adapt these values when porting this extension to another Dataverse instance.
 */
export const BONNDATA_TEMPLATE_CONFIG = {
  baseUrl: "https://bonndata.uni-bonn.de",
  defaultDataverseAlias: "",
  fallbackDataverses: [
    { alias: "3D", name: "3D" },
    { alias: "bcdh", name: "BCDH" },
  ],
};

const LANG_MAP = {
  de: "German",
  en: "English",
  fr: "French",
  it: "Italian",
  es: "Spanish",
  el: "Greek",
  la: "Latin",
};

const LICENCE_MAP = [
  {
    match: /\bcc0\b|creativecommons\.org\/publicdomain\/zero|public\s*domain/i,
    name: "CC0 1.0",
    uri: "http://creativecommons.org/publicdomain/zero/1.0",
    restrictiveness: 0,
  },
  {
    match: /\bby-nc-nd\b|creativecommons\.org\/licenses\/by-nc-nd\b/i,
    name: "CC BY-NC-ND 4.0",
    uri: "http://creativecommons.org/licenses/by-nc-nd/4.0",
    restrictiveness: 4,
  },
  {
    match: /\bby-nc-sa\b|creativecommons\.org\/licenses\/by-nc-sa\b/i,
    name: "CC BY-NC-SA 4.0",
    uri: "http://creativecommons.org/licenses/by-nc-sa/4.0",
    restrictiveness: 3,
  },
  {
    match: /\bby-nc\b|creativecommons\.org\/licenses\/by-nc\b/i,
    name: "CC BY-NC 4.0",
    uri: "http://creativecommons.org/licenses/by-nc/4.0",
    restrictiveness: 2,
  },
  {
    match: /\bby-nd\b|creativecommons\.org\/licenses\/by-nd\b/i,
    name: "CC BY-ND 4.0",
    uri: "http://creativecommons.org/licenses/by-nd/4.0",
    restrictiveness: 3,
  },
  {
    match: /\bby-sa\b|creativecommons\.org\/licenses\/by-sa\b/i,
    name: "CC BY-SA 4.0",
    uri: "http://creativecommons.org/licenses/by-sa/4.0",
    restrictiveness: 2,
  },
  {
    match: /\bcc[\s-]*by(?:\s*4\.0)?\b|creativecommons\.org\/licenses\/by\/|\bnamensnennung\b|\battribution\s*\(by\)/i,
    name: "CC BY 4.0",
    uri: "http://creativecommons.org/licenses/by/4.0",
    restrictiveness: 1,
  },
];

const COUNTRY_DATAVERSE_MAP = {
  de: "Germany", deutschland: "Germany", germany: "Germany",
  at: "Austria", österreich: "Austria", austria: "Austria",
  ch: "Switzerland", schweiz: "Switzerland", switzerland: "Switzerland",
  eg: "Egypt", ägypten: "Egypt", egypt: "Egypt",
  gr: "Greece", griechenland: "Greece", greece: "Greece",
  it: "Italy", italien: "Italy", italy: "Italy",
  fr: "France", frankreich: "France", france: "France",
  es: "Spain", spanien: "Spain", spain: "Spain",
  tr: "Turkey", türkei: "Turkey", turkey: "Turkey", türkiye: "Turkey",
  gb: "United Kingdom", uk: "United Kingdom", großbritannien: "United Kingdom", "united kingdom": "United Kingdom",
  us: "United States", usa: "United States", "united states": "United States",
  jp: "Japan", japan: "Japan",
  cy: "Cyprus", zypern: "Cyprus", cyprus: "Cyprus",
  sy: "Syrian Arab Republic", syrien: "Syrian Arab Republic", syria: "Syrian Arab Republic",
  iq: "Iraq", irak: "Iraq", iraq: "Iraq",
  ir: "Iran, Islamic Republic of", iran: "Iran, Islamic Republic of",
  jo: "Jordan", jordanien: "Jordan", jordan: "Jordan",
  lb: "Lebanon", libanon: "Lebanon", lebanon: "Lebanon",
  il: "Israel", israel: "Israel",
  ps: "Palestine, State of", palästina: "Palestine, State of", palestine: "Palestine, State of",
  tn: "Tunisia", tunesien: "Tunisia", tunisia: "Tunisia",
  ly: "Libya", libyen: "Libya", libya: "Libya",
  sd: "Sudan", sudan: "Sudan",
  ma: "Morocco", marokko: "Morocco", morocco: "Morocco",
  dz: "Algeria", algerien: "Algeria", algeria: "Algeria",
  bg: "Bulgaria", bulgarien: "Bulgaria", bulgaria: "Bulgaria",
  hr: "Croatia", kroatien: "Croatia", croatia: "Croatia",
  ro: "Romania", rumänien: "Romania", romania: "Romania",
  hu: "Hungary", ungarn: "Hungary", hungary: "Hungary",
  pl: "Poland", polen: "Poland", poland: "Poland",
  cz: "Czech Republic", tschechien: "Czech Republic", czechia: "Czech Republic",
  nl: "Netherlands", niederlande: "Netherlands", netherlands: "Netherlands",
  be: "Belgium", belgien: "Belgium", belgium: "Belgium",
  dk: "Denmark", dänemark: "Denmark", denmark: "Denmark",
  se: "Sweden", schweden: "Sweden", sweden: "Sweden",
  no: "Norway", norwegen: "Norway", norway: "Norway",
  pt: "Portugal", portugal: "Portugal",
  ie: "Ireland", irland: "Ireland", ireland: "Ireland",
  al: "Albania", albanien: "Albania", albania: "Albania",
  mk: "North Macedonia", nordmazedonien: "North Macedonia",
  rs: "Serbia", serbien: "Serbia", serbia: "Serbia",
  am: "Armenia", armenien: "Armenia", armenia: "Armenia",
  ge: "Georgia", georgien: "Georgia", georgia: "Georgia",
  cn: "China", china: "China",
  in: "India", indien: "India", india: "India",
  mx: "Mexico", mexiko: "Mexico", mexico: "Mexico",
  pe: "Peru", peru: "Peru",
};

const normalizeDataverseCountry = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return "";
  const lower = s.toLowerCase();
  if (COUNTRY_DATAVERSE_MAP[lower]) return COUNTRY_DATAVERSE_MAP[lower];
  // Never pass raw 2-letter ISO codes that aren't mapped (Dataverse rejects them with HTTP 400)
  if (/^[a-z]{2,3}$/i.test(s)) return "";
  return s;
};

const primitive = (typeName, value) => ({
  typeName,
  typeClass: "primitive",
  multiple: false,
  value: String(value),
});

const vocab = (typeName, values) => ({
  typeName,
  typeClass: "controlledVocabulary",
  multiple: true,
  value: values,
});

const compound = (typeName, items) => ({
  typeName,
  typeClass: "compound",
  multiple: true,
  value: items,
});

const getLangCodeOfItem = (obj) => {
  if (!obj || typeof obj !== "object") return "";
  if (obj.lang) return String(obj.lang).trim().toLowerCase().slice(0, 2);
  for (const k of Object.keys(obj)) {
    if (k.endsWith("#lang") && obj[k]) {
      return String(obj[k]).trim().toLowerCase().slice(0, 2);
    }
  }
  return "";
};

const isPreferredItem = (v) =>
  Boolean(
    v &&
      typeof v === "object" &&
      (v["appellation.name#preferred"] ||
        v["title#preferred"] ||
        v["statement#preferred"] ||
        v.preferred),
  );

const extractLocalizedText = (val, targetLang = "") => {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const lang = String(targetLang || "").trim().toLowerCase().slice(0, 2);
    if (lang) {
      const langMatches = val.filter((v) => getLangCodeOfItem(v) === lang);
      if (langMatches.length > 0) {
        const prefLang = langMatches.find(isPreferredItem);
        return extractLocalizedText(prefLang || langMatches[0], lang);
      }
    }
    const preferred = val.find(isPreferredItem);
    const first = preferred || val[0];
    return extractLocalizedText(first, lang);
  }
  if (typeof val === "object") {
    return String(val._value || val.name || val.label || val.value || "").trim();
  }
  return "";
};

const extractAllTexts = (val, targetLang = "") => {
  if (!val) return [];
  if (typeof val === "string") return val.trim() ? [val.trim()] : [];
  if (Array.isArray(val)) {
    const lang = String(targetLang || "").trim().toLowerCase().slice(0, 2);
    if (lang) {
      const langMatches = val.filter((v) => getLangCodeOfItem(v) === lang);
      if (langMatches.length > 0) {
        return langMatches.map((v) => extractLocalizedText(v, lang)).filter(Boolean);
      }
    }
    return val.map((v) => extractLocalizedText(v, lang)).filter(Boolean);
  }
  const single = extractLocalizedText(val, targetLang);
  return single ? [single] : [];
};

const normalizeDate = (d) => {
  if (!d) return "";
  // Strip ISO time component if present (e.g. 2026-11-26T10:00:00Z -> 2026-11-26)
  const s = String(d).trim().replace(/T.*$/, "");
  // Dataverse does not support negative (BCE) dates in date fields
  if (s.startsWith("-")) return "";
  // Pad 3-digit CE years (e.g. "320" -> "0320")
  if (/^\d{3}$/.test(s)) return `0${s}`;
  // Dataverse accepts YYYY, YYYY-MM, or YYYY-MM-DD with valid calendar ranges
  const m = s.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
  if (!m) return "";
  const month = m[2] ? parseInt(m[2], 10) : 1;
  const day = m[3] ? parseInt(m[3], 10) : 1;
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  return s;
};

const inferIdScheme = (idStr) => {
  if (!idStr) return "";
  if (/orcid\.org|\b\d{4}-\d{4}-\d{4}-\d{3}[\dX]\b/i.test(idStr)) return "ORCID";
  if (/d-nb\.info\/gnd\/|\bgnd[:\s]+\d/i.test(idStr)) return "GND";
  if (/ror\.org\//i.test(idStr)) return "ROR";
  return "";
};

export const BONNDATA_LICENSES = [
  { name: "CC BY 4.0", uri: "http://creativecommons.org/licenses/by/4.0", restrictiveness: 1 },
  { name: "CC BY-SA 4.0", uri: "http://creativecommons.org/licenses/by-sa/4.0", restrictiveness: 2 },
  { name: "CC BY-NC 4.0", uri: "http://creativecommons.org/licenses/by-nc/4.0", restrictiveness: 2 },
  { name: "CC BY-NC-SA 4.0", uri: "http://creativecommons.org/licenses/by-nc-sa/4.0", restrictiveness: 3 },
  { name: "CC BY-ND 4.0", uri: "http://creativecommons.org/licenses/by-nd/4.0", restrictiveness: 3 },
  { name: "CC BY-NC-ND 4.0", uri: "http://creativecommons.org/licenses/by-nc-nd/4.0", restrictiveness: 4 },
  { name: "CC0 1.0", uri: "http://creativecommons.org/publicdomain/zero/1.0", restrictiveness: 0 },
];

export const DFG_SUBJECT_REFINEMENTS = [
  {
    code: "111-04",
    value: "Classical, Roman, Christian and Islamic Archaeology [111-04]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/111-04",
  },
  {
    code: "111-01",
    value: "Prehistory [111-01]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/111-01",
  },
  {
    code: "111-03",
    value: "Ancient History [111-03]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/111-03",
  },
  {
    code: "111-05",
    value: "Egyptology and Ancient Near Eastern Studies [111-05]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/111-05",
  },
  {
    code: "103-01",
    value: "Art History [103-01]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/103-01",
  },
  {
    code: "102-01",
    value: "Medieval History [102-01]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/102-01",
  },
  {
    code: "102-02",
    value: "Early Modern History [102-02]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/102-02",
  },
  {
    code: "107-01",
    value: "Protestant Theology [107-01]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/107-01",
  },
  {
    code: "107-02",
    value: "Catholic Theology [107-02]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/107-02",
  },
  {
    code: "315-02",
    value: "Geodesy, Photogrammetry, Remote Sensing, Geoinformatics, Cartography [315-02]",
    vocabulary: "dfgfo2024",
    uri: "https://w3id.org/dfgfo/2024/315-02",
  },
];

export const mapLicence = (licenceStr, { strict = true } = {}) => {
  const s = String(licenceStr || "").trim();
  if (!s) {
    return strict
      ? null
      : { name: "CC BY 4.0", uri: "http://creativecommons.org/licenses/by/4.0" };
  }
  for (const entry of LICENCE_MAP) {
    if (entry.match.test(s)) {
      return { name: entry.name, uri: entry.uri, restrictiveness: entry.restrictiveness };
    }
  }
  if (strict) return null;
  return {
    name: "CC BY 4.0",
    uri: "http://creativecommons.org/licenses/by/4.0",
  };
};

/**
 * Resolves the single-source dataset license from project/template rights without silent CC fallbacks.
 * Template/project license (`collectionForm` / `globalRights` / `digitalItems`) is primary;
 * an explicit `licenseOverride` only applies if provided and emits a mismatch warning if it differs.
 */
export const resolveSingleSourceDataLicence = ({
  collectionForm = {},
  digitalItems = [],
  globalRights = {},
  licenseOverride = "",
} = {}) => {
  const templateRaw = String(
    collectionForm?.["rights.licence"] ||
      globalRights?.licence ||
      digitalItems?.[0]?.["rights.licence"] ||
      "",
  ).trim();
  const templateMapped = mapLicence(templateRaw, { strict: true });
  const overrideMapped = mapLicence(licenseOverride, { strict: true });

  const overrideDiffersFromTemplate = Boolean(
    templateMapped && overrideMapped && templateMapped.name !== overrideMapped.name,
  );
  // Single source: prefer template license when set unless an explicit override is passed
  const effective = overrideMapped || templateMapped || null;
  const missingLicence = !effective;
  let warning = "";
  if (missingLicence) {
    warning =
      "No dataset license configured in template/project rights. Please set a license explicitly (no silent CC default is injected).";
  } else if (overrideDiffersFromTemplate) {
    warning = `Export license (${overrideMapped.name}) differs from template/project license (${templateMapped.name}). Synchronize Rights & Licenses so XML, README, bag-info, and dataset match.`;
  }
  return {
    licenseObj: effective,
    templateLicenseObj: templateMapped,
    missingLicence,
    overrideDiffersFromTemplate,
    warning,
  };
};

export const isLicenceDowngrade = (selectedLicenseName, resourceLicenseNames = []) => {
  const sel = BONNDATA_LICENSES.find((l) => l.name === selectedLicenseName);
  if (!sel) return false;
  return resourceLicenseNames.some((rn) => {
    const found = BONNDATA_LICENSES.find((l) => l.name === rn);
    // Unrecognized / proprietary licenses are treated as strictly more restrictive than any CC license
    if (!found) return true;
    return found.restrictiveness > sel.restrictiveness;
  });
};

const normalizePersonKey = (rawName) =>
  String(rawName || "")
    .replace(/\b(prof\.?|dr\.?|m\.?\s*eng\.?|m\.?\s*a\.?|b\.?\s*a\.?|dipl\.?[-\s]*ing\.?|mag\.?)\b/gi, "")
    .replace(/[,.;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const isInstitutionalActor = (a, name, scheme = "", { isContact = false } = {}) => {
  if (!isContact && scheme === "ROR") return false;
  const t = String(a?.actorType || a?.type || "").toLowerCase();
  if (t === "organization" || t === "organisation" || t === "workshop") return true;
  return /museum|universit|institut|sammlung|center|zentrum|stiftung|bcdh|parco|archeologic|studierend|gruppe|group|faculty|fakultät|department|abteilung/i.test(
    String(name || ""),
  );
};

const NON_AUTHOR_ROLE_RE =
  /\b(ansprechpartner|contact|projektleitung|project\s*leader|project\s*manager|sponsor|förderer|kooperation|cooperation|beratung|advisor|supervision|betreuung|rights\s*holder|rechteinhaber|owner|eigentümer)\b/i;

const AUTHOR_ROLE_RE =
  /\b(autor|author|creator|urheber|vermessung|survey|scan|photogrammetr|3d|modell|datenverarbeitung|data\s*process|data\s*curat|qualitätssicherung|quality|recording|aufnahme|editor|herausgeber|researcher|wissenschaftl)\b/i;

const extractRolesList = (actorObj) => {
  if (!actorObj || typeof actorObj !== "object") return [];
  const raw = [];
  if (Array.isArray(actorObj.roles)) raw.push(...actorObj.roles);
  else if (typeof actorObj.roles === "string") raw.push(actorObj.roles);
  if (Array.isArray(actorObj.role)) raw.push(...actorObj.role);
  else if (typeof actorObj.role === "string") raw.push(actorObj.role);
  return raw
    .map((r) => (typeof r === "string" ? r.trim() : extractLocalizedText(r)))
    .filter(Boolean);
};

const inferDataverseContributorType = (roles = [], fallback = "Project Member") => {
  const joined = roles.join(" | ").toLowerCase();
  if (/projektleitung|project\s*leader/.test(joined)) return "Project Leader";
  if (/project\s*manager|projektmanagement/.test(joined)) return "Project Manager";
  if (/sponsor|förder/.test(joined)) return "Sponsor";
  if (/supervis|betreuung/.test(joined)) return "Supervisor";
  if (/data\s*curat|kurat/.test(joined)) return "Data Curator";
  if (/data\s*collect|vermessung|aufnahme|erfassung/.test(joined)) return "Data Collector";
  if (/researcher|wissenschaft/.test(joined)) return "Researcher";
  return fallback;
};

/**
 * Extracts deduplicated person/ROR-author candidates across Collection Contacts,
 * Activities, and Digital Resources so the user can explicitly confirm who should
 * appear as a BonnData Dataset Author vs. Contributor before draft creation.
 */
export function extractBonnDataAuthorCandidates({
  collectionForm = {},
  digitalItems = [],
  activityItems = [],
} = {}) {
  const candidates = [];
  const idxByKey = new Map();

  const collectionContacts = [
    ...(Array.isArray(collectionForm.contacts) ? collectionForm.contacts : []),
    ...(Array.isArray(collectionForm["recordInformation.creation.contacts"])
      ? collectionForm["recordInformation.creation.contacts"]
      : []),
  ];

  const absorb = (list, { isContact = false } = {}) => {
    if (!Array.isArray(list)) return;
    for (const a of list) {
      const rawName = typeof a === "string" ? a.trim() : String(a?.name || "").trim();
      const idVal = String(a?.id || a?.uri || a?.orcid || a?.gnd || "").trim();
      const scheme = inferIdScheme(idVal);
      if (!rawName || isInstitutionalActor(a, rawName, scheme, { isContact })) continue;
      const key = normalizePersonKey(rawName);
      if (!key) continue;

      const aff = String(a?.organization || a?.affiliation || "").trim();
      const cleanId = idVal
        .replace(/^https?:\/\/d-nb\.info\/gnd\//i, "")
        .replace(/^https?:\/\/orcid\.org\//i, "")
        .replace(/^https?:\/\/ror\.org\//i, "");
      const roles = extractRolesList(a);

      if (idxByKey.has(key)) {
        const existing = candidates[idxByKey.get(key)];
        if (!existing.affiliation && aff) existing.affiliation = aff;
        if (!existing.identifier && cleanId && scheme) {
          existing.identifier = cleanId;
          existing.identifierScheme = scheme;
        }
        for (const r of roles) {
          if (!existing.roles.some((x) => x.toLowerCase() === r.toLowerCase())) {
            existing.roles.push(r);
          }
        }
        if (!isContact) existing.fromActivityOrDigital = true;
      } else {
        idxByKey.set(key, candidates.length);
        candidates.push({
          key,
          name: rawName,
          affiliation: aff,
          identifier: cleanId && scheme ? cleanId : "",
          identifierScheme: cleanId && scheme ? scheme : "",
          roles: [...roles],
          fromActivityOrDigital: !isContact,
        });
      }
    }
  };

  absorb(collectionContacts, { isContact: true });
  for (const a of activityItems) absorb(a?.actors);
  for (const d of digitalItems) absorb(d?.actors);

  return candidates.map((c) => {
    const hasAuthorRole = c.roles.some((r) => AUTHOR_ROLE_RE.test(r));
    const allRolesNonAuthor =
      c.roles.length > 0 && c.roles.every((r) => NON_AUTHOR_ROLE_RE.test(r));
    const recommendedAsAuthor = hasAuthorRole || !allRolesNonAuthor;
    return {
      ...c,
      recommendedAsAuthor,
      suggestedContributorType: inferDataverseContributorType(c.roles, "Project Member"),
    };
  });
}

export function buildBonnDataJson({
  collectionForm = {},
  heritageItems = [],
  digitalItems = [],
  activityItems = [],
  globalRights = {},
  defaultMetadataLanguage = "de",
  metadataLanguage = "",
  licenseOverride = "",
  selectedAuthorKeys = null,
  subjectRefinements = [],
  bagPackages = [],
  hermesVersion = "",
  fallbackMeta = {},
}) {
  const citationFields = [];
  const { licenseObj, warning: licenceWarning } = resolveSingleSourceDataLicence({
    collectionForm,
    digitalItems,
    globalRights,
    licenseOverride,
  });
  if (licenceWarning && typeof console !== "undefined") {
    console.warn("[HERMES BonnData Export]", licenceWarning);
  }
  // Explicit metadata language (e.g. "en" or "de-DE") drives strict localized selection across all fields
  const preferredLang = String(metadataLanguage || "").trim().toLowerCase().slice(0, 2);
  const isGermanExport = preferredLang === "de";

  const collectionSource = String(
    collectionForm["recordInformation.source"] || collectionForm.source || "",
  ).trim();
  const collectionCreationDate = normalizeDate(
    collectionForm["creation.createdOn"] ||
      collectionForm["recordInformation.creation.date"] ||
      collectionForm.createdOn ||
      "",
  );
  const collectionContacts = [
    ...(Array.isArray(collectionForm.contacts) ? collectionForm.contacts : []),
    ...(Array.isArray(collectionForm["recordInformation.creation.contacts"])
      ? collectionForm["recordInformation.creation.contacts"]
      : []),
  ];

  // 1. Title & Alternative Titles (strictly respect chosen metadataLanguage)
  const collectionTitle = extractLocalizedText(collectionForm.title, preferredLang);
  const firstDigitalTitle = extractLocalizedText(
    digitalItems[0]?.["appellation.name"],
    preferredLang,
  );
  const firstHeritageTitle = extractLocalizedText(
    heritageItems[0]?.["appellation.name"],
    preferredLang,
  );
  const mainTitle =
    collectionTitle ||
    firstDigitalTitle ||
    firstHeritageTitle ||
    String(fallbackMeta?.title || "").trim() ||
    "HERMES 3D Cultural Heritage Dataset";

  citationFields.push(primitive("title", mainTitle));

  const altTitles = new Set([
    ...extractAllTexts(collectionForm.title, preferredLang),
    ...heritageItems.flatMap((h) => extractAllTexts(h["appellation.name"], preferredLang)),
  ]);
  altTitles.delete(mainTitle);
  const subtitleText = String(collectionForm.subtitle || "").trim();
  if (subtitleText) {
    citationFields.push(primitive("subtitle", subtitleText));
  }
  if (altTitles.size > 0) {
    citationFields.push({
      typeName: "alternativeTitle",
      typeClass: "primitive",
      multiple: true,
      value: [...altTitles],
    });
  }

  // 1b. Alternative URL (from Digital Resource isShownAt / link)
  const firstAltUrl = digitalItems
    .map((d) => String(d?.isShownAt || d?.link || "").trim())
    .find((u) => /^https?:\/\//i.test(u));
  if (firstAltUrl) {
    citationFields.push(primitive("alternativeURL", firstAltUrl));
  }

  // 2. Other IDs (External / archival object identifiers; skip internal record IDs)
  const otherIds = [];
  const seenIds = new Set();
  const pushOtherId = (agency, value) => {
    const val = String(value || "").trim();
    if (!val || seenIds.has(val.toLowerCase())) return;
    seenIds.add(val.toLowerCase());
    const obj = {
      otherIdValue: primitive("otherIdValue", val),
    };
    if (agency) {
      obj.otherIdAgency = primitive("otherIdAgency", agency);
    }
    otherIds.push(obj);
  };

  for (const h of heritageItems) {
    pushOtherId("Heritage Asset ID", h["appellation.id"]);
    pushOtherId(
      "Inventory Number",
      h["repositoryLocation.inventoryNumber"],
    );
    const dcRels = Array.isArray(h.dcRelation)
      ? h.dcRelation
      : h.dcRelation
        ? [h.dcRelation]
        : [];
    for (const rel of dcRels) {
      const relStr = extractLocalizedText(rel);
      if (!relStr) continue;
      if (/arachne\.dainst\.org/i.test(relStr)) {
        const url = /^https?:\/\//i.test(relStr) ? relStr : `https://${relStr}`;
        pushOtherId("iDAI.objects Arachne", url);
      } else if (/^https?:\/\//i.test(relStr)) {
        pushOtherId("Related URI", relStr);
      }
    }
  }
  if (otherIds.length > 0) {
    citationFields.push(compound("otherId", otherIds));
  }

  // 3. Authors (Persons from Collection, Activities, Digital Resources — merged by normalized name, respecting explicit user author selection & non-author roles)
  const authors = [];
  const seenAuthors = new Set();
  const excludedPersonContributors = [];
  const authorCandidates = extractBonnDataAuthorCandidates({
    collectionForm,
    digitalItems,
    activityItems,
  });
  const allowedKeySet = Array.isArray(selectedAuthorKeys)
    ? new Set(selectedAuthorKeys.map((k) => normalizePersonKey(k)))
    : null;

  for (const cand of authorCandidates) {
    const includeAsAuthor = allowedKeySet
      ? allowedKeySet.has(cand.key)
      : cand.recommendedAsAuthor;

    if (!includeAsAuthor) {
      excludedPersonContributors.push({
        name: cand.affiliation ? `${cand.name} (${cand.affiliation})` : cand.name,
        rawName: cand.name,
        key: cand.key,
        type: cand.suggestedContributorType || "Project Member",
      });
      continue;
    }

    seenAuthors.add(cand.name.toLowerCase());
    seenAuthors.add(cand.key);
    const entry = {
      authorName: primitive("authorName", cand.name),
    };
    if (cand.affiliation) {
      entry.authorAffiliation = primitive("authorAffiliation", cand.affiliation);
    }
    if (cand.identifier && cand.identifierScheme) {
      entry.authorIdentifierScheme = {
        typeName: "authorIdentifierScheme",
        typeClass: "controlledVocabulary",
        multiple: false,
        value: cand.identifierScheme,
      };
      entry.authorIdentifier = primitive("authorIdentifier", cand.identifier);
    }
    authors.push(entry);
  }
  // Note: Do NOT include heritageItems[].actors (historical ancient creators/workshops) as modern dataset authors!

  if (authors.length === 0) {
    const fbAuthor =
      collectionSource ||
      String(fallbackMeta?.authorName || "").trim() ||
      "HERMES Data Provider";
    const entry = {
      authorName: primitive("authorName", fbAuthor),
    };
    const fbAff = String(fallbackMeta?.authorAffiliation || "").trim();
    if (fbAff && fbAff.toLowerCase() !== fbAuthor.toLowerCase()) {
      entry.authorAffiliation = primitive("authorAffiliation", fbAff);
    }
    authors.push(entry);
  }
  citationFields.push(compound("author", authors));

  // 4. Dataset Contact (Dataverse requires at least one contact; email is required on bonndata)
  const contacts = [];
  const seenContacts = new Set();
  const collectContacts = (list) => {
    if (!Array.isArray(list)) return;
    for (const c of list) {
      const name = typeof c === "string" ? c.trim() : String(c?.name || "").trim();
      const email = String(c?.email || "").trim();
      if (!name && !email) continue;
      const key = `${name.toLowerCase()}|${email.toLowerCase()}`;
      if (seenContacts.has(key)) continue;
      seenContacts.add(key);
      const entry = {};
      if (name) entry.datasetContactName = primitive("datasetContactName", name);
      const contactAff = String(c?.organization || c?.affiliation || "").trim();
      if (contactAff) {
        entry.datasetContactAffiliation = primitive(
          "datasetContactAffiliation",
          contactAff,
        );
      }
      if (email) {
        entry.datasetContactEmail = primitive("datasetContactEmail", email);
      }
      contacts.push(entry);
    }
  };

  collectContacts(collectionContacts);
  for (const d of digitalItems) collectContacts(d["recordInformation.creation.contacts"]);
  for (const h of heritageItems) collectContacts(h["recordInformation.creation.contacts"]);
  if (contacts.length === 0) {
    const fbName =
      String(fallbackMeta?.contactName || "").trim() ||
      collectionSource ||
      "HERMES Data Provider";
    const fbEmail = String(fallbackMeta?.contactEmail || "").trim();
    const entry = {
      datasetContactName: primitive("datasetContactName", fbName),
    };
    if (fbEmail) {
      entry.datasetContactEmail = primitive("datasetContactEmail", fbEmail);
    }
    contacts.push(entry);
  } else if (
    !contacts.some((c) => c.datasetContactEmail?.value) &&
    String(fallbackMeta?.contactEmail || "").trim()
  ) {
    contacts[0].datasetContactEmail = primitive(
      "datasetContactEmail",
      String(fallbackMeta.contactEmail).trim(),
    );
  }
  citationFields.push(compound("datasetContact", contacts));

  // 5. Descriptions (Collection statement + Heritage Asset overview + DAP & Copyright attribution)
  // 5. Descriptions — single cleanly formatted HTML block (Dataverse Jsoup Safelist.basic(): <p>, <br>, <b>, <i>, <ul>, <li>, <code>)
  const escapeHtml = (s) =>
    String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const descHtmlBlocks = [];
  const seenDescs = new Set();
  const pushDescSection = (heading, bodyText, { italicBody = false } = {}) => {
    const clean = String(bodyText || "").trim();
    if (!clean || seenDescs.has(clean.toLowerCase())) return;
    seenDescs.add(clean.toLowerCase());
    const escapedBody = escapeHtml(clean);
    const formattedBody = italicBody ? `<i>${escapedBody}</i>` : escapedBody;
    if (heading) {
      descHtmlBlocks.push(`<p><b>${escapeHtml(heading)}</b><br>${formattedBody}</p>`);
    } else {
      descHtmlBlocks.push(`<p>${formattedBody}</p>`);
    }
  };

  const copyrightCreditLine = String(
    collectionForm["rights.copyrightCreditLine"] ||
      digitalItems.map((d) => d?.["rights.copyrightCreditLine"]).find(Boolean) ||
      heritageItems.map((h) => h?.["rights.copyrightCreditLine"]).find(Boolean) ||
      globalRights?.copyrightCreditLine ||
      "",
  ).trim();

  // Include Collection statement strictly in chosen metadataLanguage (when explicitly set)
  if (preferredLang) {
    pushDescSection(
      isGermanExport ? "Überblick" : "Overview",
      extractLocalizedText(collectionForm.statement, preferredLang),
    );
  } else {
    const colStatements = Array.isArray(collectionForm.statement)
      ? collectionForm.statement
      : collectionForm.statement
        ? [collectionForm.statement]
        : [];
    const colStmtEn = colStatements.find(
      (s) => String(s?.["statement#lang"] || s?.lang || "").toLowerCase() === "en",
    );
    if (colStmtEn) pushDescSection("Overview", extractLocalizedText(colStmtEn));
    pushDescSection(
      colStmtEn ? "" : "Overview",
      extractLocalizedText(collectionForm.statement),
    );
  }

  for (const h of heritageItems) {
    const hName = extractLocalizedText(h["appellation.name"], preferredLang);
    const hDesc = extractLocalizedText(h["characters.description"] || h.description, preferredLang);
    if (hDesc) pushDescSection(hName || (isGermanExport ? "Objektbeschreibung" : "Object Description"), hDesc);
  }
  // Aggregate documented Digital Authenticity Profile (DAP-1..5) dimensions across ALL activities
  const dapFound = new Set();
  for (const act of activityItems) {
    const paradata = act.paradata || {};
    const coList = Array.isArray(act.consistsOf) ? act.consistsOf : [];
    const hasDapDim = (id, legacyVal) => {
      if (legacyVal) return true;
      const num = id.replace(/^DAP-/i, "");
      const dimRe = new RegExp(`\\b${id}\\b|Dimension\\s+${num}\\b`, "i");
      return coList.some(
        (c) =>
          c &&
          (c.dapId === id ||
            String(c["methods#termUID"] || "").endsWith(`/${id}`) ||
            dimRe.test(extractLocalizedText(c.hadSpecificPurpose))),
      );
    };
    if (hasDapDim("DAP-1", paradata.dap1)) dapFound.add("DAP-1");
    if (hasDapDim("DAP-2", paradata.dap2)) dapFound.add("DAP-2");
    if (hasDapDim("DAP-3", paradata.dap3)) dapFound.add("DAP-3");
    if (hasDapDim("DAP-4", paradata.dap4)) dapFound.add("DAP-4");
    if (hasDapDim("DAP-5", paradata.dap5)) dapFound.add("DAP-5");
  }
  const dapCount = dapFound.size;
  if (dapCount > 0) {
    pushDescSection(
      isGermanExport ? "Dokumentation & Paradaten" : "Documentation & Paradata",
      isGermanExport
        ? `Vollständige Paradaten und das ${dapCount}-dimensionale Digital Authenticity Profile (DAP) befinden sich im zugehörigen CARARE-2.0.6-XML- / RFC-8493-BagIt-Dokumentationspaket.`
        : `Complete paradata and the ${dapCount}-dimension Digital Authenticity Profile (DAP) are provided in the accompanying CARARE 2.0.6 XML / RFC 8493 BagIt documentation package.`,
    );
  }
  // Optional RFC 8493 BagIt folder structure list (when exported from BagIt Publishing Cockpit)
  if (Array.isArray(bagPackages) && bagPackages.length > 0) {
    const byFolder = new Map();
    for (const pkg of bagPackages) {
      const folder = String(pkg?.folder || pkg?.repoFolder || "").trim() || "(root)";
      const label = String(pkg?.role || pkg?.packageRole || pkg?.filename || pkg?.packageName || "").trim();
      if (!byFolder.has(folder)) byFolder.set(folder, []);
      if (label && !byFolder.get(folder).includes(label)) {
        byFolder.get(folder).push(label);
      }
    }
    const listItems = [];
    for (const [folder, roles] of byFolder.entries()) {
      const folderCode = folder === "(root)" ? "README.txt" : `${folder.replace(/\/+$/, "")}/`;
      listItems.push(`<li><code>${escapeHtml(folderCode)}</code> — ${escapeHtml(roles.join(", "))}</li>`);
    }
    if (listItems.length > 0) {
      const heading = isGermanExport
        ? `Datensatz-Struktur (RFC 8493 Multi-Paket BagIt, ${bagPackages.length} Pakete + README.txt)`
        : `Dataset Structure (RFC 8493 Multi-Package BagIt, ${bagPackages.length} packages + root README.txt)`;
      descHtmlBlocks.push(`<p><b>${escapeHtml(heading)}</b></p><ul>${listItems.join("")}</ul>`);
    }
  }
  if (copyrightCreditLine) {
    pushDescSection(
      isGermanExport
        ? `Namensnennung & Copyright-Hinweis (${licenseObj.name})`
        : `Mandatory Attribution & Copyright Notice (${licenseObj.name})`,
      copyrightCreditLine,
      { italicBody: true },
    );
  }
  if (descHtmlBlocks.length === 0) {
    pushDescSection(
      "",
      isGermanExport
        ? "3D-Kulturerbe-Metadaten exportiert aus HERMES (CARARE 2.0.6)."
        : "3D cultural heritage metadata exported from HERMES (CARARE 2.0.6).",
    );
  }
  const singleDescEntry = {
    dsDescriptionValue: primitive("dsDescriptionValue", descHtmlBlocks.join("\n")),
  };
  if (collectionCreationDate) {
    singleDescEntry.dsDescriptionDate = primitive("dsDescriptionDate", collectionCreationDate);
  }
  citationFields.push(compound("dsDescription", [singleDescEntry]));

  // 6. Subject (Dataverse controlled vocabulary) + Optional Subject Refinement (dfgfo2024)
  citationFields.push(vocab("subject", ["Arts and Humanities"]));
  const resolvedRefinements = [];
  const seenRefinements = new Set();
  const rawRefinements = Array.isArray(subjectRefinements)
    ? subjectRefinements
    : subjectRefinements
      ? [subjectRefinements]
      : [];
  for (const sr of rawRefinements) {
    if (!sr) continue;
    let entry = null;
    if (typeof sr === "string") {
      const found = DFG_SUBJECT_REFINEMENTS.find(
        (d) => d.code === sr || d.value === sr || d.uri === sr,
      );
      if (found) entry = found;
    } else if (typeof sr === "object" && sr.value) {
      entry = sr;
    }
    if (!entry?.value) continue;
    const key = String(entry.uri || entry.value).toLowerCase();
    if (seenRefinements.has(key)) continue;
    seenRefinements.add(key);
    const obj = {
      subjectRefinementValue: primitive("subjectRefinementValue", entry.value),
    };
    if (entry.vocabulary) {
      obj.subjectRefinementVocabulary = primitive("subjectRefinementVocabulary", entry.vocabulary);
    }
    if (entry.uri && /^https?:\/\//i.test(entry.uri)) {
      obj.subjectRefinementVocabularyURI = primitive("subjectRefinementVocabularyURI", entry.uri);
    }
    resolvedRefinements.push(obj);
  }
  if (resolvedRefinements.length > 0) {
    citationFields.push(compound("subjectRefinement", resolvedRefinements));
  }

  // 7. FreeKeywords (REQUIRED on bonndata.uni-bonn.de) + Controlled Keywords + Topic Classification
  const freeKeywords = [];
  const seenFreeKw = new Set();
  const keywords = [];
  const seenKw = new Set();
  const topicClassifications = [];
  const seenTopics = new Set();

  const inferVocabName = (uri, explicit = "") => {
    if (explicit) return explicit;
    if (!uri) return "";
    if (uri.includes("vocabs.bcdh.uni-bonn.de") || uri.includes("hector")) return "HECTOR";
    if (uri.includes("getty.edu")) return "Getty AAT";
    if (uri.includes("wikidata.org")) return "Wikidata";
    if (uri.includes("n2t.net/ark:/99152") || uri.includes("perio.do")) return "PeriodO";
    if (uri.includes("pleiades.stoa.org")) return "Pleiades";
    if (uri.includes("geonames.org")) return "GeoNames";
    if (uri.includes("d-nb.info/gnd")) return "GND";
    if (uri.includes("orcid.org")) return "ORCID";
    return "";
  };

  const pushTopic = (term, vocabName = "", vocabUri = "", key = "") => {
    const t = String(term || "").trim();
    const v = String(vocabName || "").trim();
    const u = String(vocabUri || "").trim();
    if (!t || (!v && !u)) return;
    const dedupKey = `${t.toLowerCase()}|${v.toLowerCase()}|${u.toLowerCase()}`;
    if (seenTopics.has(dedupKey)) return;
    seenTopics.add(dedupKey);
    const entry = { topicClassValue: primitive("topicClassValue", t) };
    if (key) entry.topicClassKey = primitive("topicClassKey", String(key));
    if (v) entry.topicClassVocab = primitive("topicClassVocab", v);
    if (u) entry.topicClassVocabURI = primitive("topicClassVocabURI", u);
    topicClassifications.push(entry);
  };

  const parseTermAndUri = (rawText) => {
    const s = String(rawText || "").trim();
    const m = s.match(/^(.+?)\s*\((https?:\/\/[^\s)]+)\)\s*$/);
    if (m) return { label: m[1].trim(), embeddedUri: m[2].trim() };
    return { label: s, embeddedUri: "" };
  };

  const pushKeyword = (val, voc = "", uri = "") => {
    const rawLabel =
      typeof val === "string"
        ? val.trim()
        : String(val?.label || val?.name || val?._value || "").trim();
    if (!rawLabel) return;
    const { label, embeddedUri } = parseTermAndUri(rawLabel);
    if (!label) return;
    const rawUri = String(
      uri || val?.["#termUID"] || val?.uri || val?.id || embeddedUri || "",
    ).trim();
    const kwUri = /^https?:\/\//i.test(rawUri) ? rawUri : "";
    const kwVoc = inferVocabName(kwUri, String(voc || val?.vocabulary || val?.authority || "").trim());
    if (kwUri || kwVoc) {
      const kwKey = `${label.toLowerCase()}|${kwUri.toLowerCase()}`;
      if (!seenKw.has(kwKey)) {
        seenKw.add(kwKey);
        const entry = { keywordValue: primitive("keywordValue", label) };
        if (kwVoc) entry.keywordVocabulary = primitive("keywordVocabulary", kwVoc);
        if (kwUri)
          entry.keywordVocabularyURI = primitive("keywordVocabularyURI", kwUri);
        keywords.push(entry);
      }
    } else if (!seenFreeKw.has(label.toLowerCase())) {
      seenFreeKw.add(label.toLowerCase());
      freeKeywords.push({
        freeKeywordValue: primitive("freeKeywordValue", label),
      });
    }
  };

  const filterLangTaggedList = (arr) => {
    if (!Array.isArray(arr)) return [];
    if (!preferredLang) return arr;
    const tagged = arr.filter((item) => getLangCodeOfItem(item) !== "");
    if (tagged.length === 0) return arr;
    const matching = arr.filter((item) => {
      const lc = getLangCodeOfItem(item);
      return lc === "" || lc === preferredLang;
    });
    return matching.some((item) => getLangCodeOfItem(item) === preferredLang) ? matching : arr;
  };

  const kwSources = [
    ...filterLangTaggedList(collectionForm.keywords),
    ...heritageItems.flatMap((h) => [
      ...filterLangTaggedList(h.keywords),
      ...filterLangTaggedList(h["characters.materials"]),
      ...filterLangTaggedList(h["characters.heritageAssetType"]),
      ...filterLangTaggedList(h["characters.monumentType"]),
    ]),
  ];
  for (const k of kwSources) pushKeyword(k);
  // Remove any freeKeyword that also ended up as a controlled keyword
  const controlledLabels = new Set(
    keywords.map((k) => String(k.keywordValue?.value || "").toLowerCase()),
  );
  const dedupedFreeKeywords = freeKeywords.filter(
    (fk) => !controlledLabels.has(String(fk.freeKeywordValue?.value || "").toLowerCase()),
  );
  freeKeywords.length = 0;
  freeKeywords.push(...dedupedFreeKeywords);

  const extractUriKey = (uri) => {
    const u = String(uri || "").replace(/\/+$/, "");
    const seg = u.split("/").pop() || "";
    return seg && seg.length <= 48 ? seg : "";
  };

  // Populate Topic Classification from controlled HeritageAsset types, Activity methods, and Temporal qualifiers
  for (const h of heritageItems) {
    for (const ht of filterLangTaggedList(h["characters.heritageAssetType"])) {
      const rawLabel =
        typeof ht === "string"
          ? ht
          : String(ht?.label || ht?.name || ht?._value || "");
      const { label, embeddedUri } = parseTermAndUri(rawLabel);
      const uri = String(ht?.["#termUID"] || ht?.uri || embeddedUri || "").trim();
      const voc = inferVocabName(uri, String(ht?.vocabulary || "").trim());
      if (label && /^https?:\/\//i.test(uri)) pushTopic(label, voc, uri, extractUriKey(uri));
    }
    for (const t of Array.isArray(h["characters.temporal"])
      ? h["characters.temporal"]
      : []) {
      const qUri = extractLocalizedText(t?.dateRangeQualifier || t?.["timeSpan.dateRangeQualifier"] || "");
      const periodName = extractLocalizedText(t?.periodName || t?.displayDate || "", preferredLang);
      if (/^https?:\/\//i.test(qUri)) {
        const voc = inferVocabName(qUri);
        pushTopic(periodName || extractUriKey(qUri), voc, qUri, extractUriKey(qUri));
      }
    }
  }
  for (const act of activityItems) {
    const mRaw = extractLocalizedText(act.methods || act.eventType, preferredLang);
    const { label, embeddedUri } = parseTermAndUri(mRaw);
    const mUri = String(act["methods#termUID"] || act["eventType#termUID"] || embeddedUri || "").trim();
    if (label && /^https?:\/\//i.test(mUri)) {
      pushTopic(label, inferVocabName(mUri), mUri, extractUriKey(mUri));
    }
  }

  if (freeKeywords.length === 0) {
    freeKeywords.push({
      freeKeywordValue: primitive("freeKeywordValue", "3D Cultural Heritage"),
    });
  }
  citationFields.push(compound("freeKeyword", freeKeywords));
  if (keywords.length > 0) {
    citationFields.push(compound("keyword", keywords));
  }
  if (topicClassifications.length > 0) {
    citationFields.push(compound("topicClassification", topicClassifications));
  }

  // 7b. Data Type (kindOfData) & Software (from Activity consistsOf & DigitalResource softwareList)
  if (digitalItems.length > 0) {
    const kindSet = new Set();
    for (const d of digitalItems) {
      const t = String(d?.type || "").toLowerCase();
      const fmt = (Array.isArray(d?.format) ? d.format.join(" ") : String(d?.format || "")).toLowerCase();
      if (fmt.includes("e57") || fmt.includes("las") || fmt.includes("pts")) {
        kindSet.add("3D point cloud");
      } else if (t === "3d" || fmt.includes("obj") || fmt.includes("glb") || fmt.includes("ply")) {
        kindSet.add("3D surface model");
      } else if (t === "image" || fmt.includes("image/")) {
        kindSet.add("Photogrammetric imagery");
      } else if (t === "text" || fmt.includes("csv")) {
        kindSet.add("Geodetic / Survey data");
      }
    }
    if (kindSet.size === 0) kindSet.add("3d-model");
    citationFields.push({
      typeName: "kindOfData",
      typeClass: "primitive",
      multiple: true,
      value: Array.from(kindSet),
    });
  }

  const softwareList = [];
  const seenSw = new Set();
  const pushSoftwareEntry = (rawSw) => {
    if (!rawSw) return;
    if (typeof rawSw === "string") {
      for (const part of rawSw.split(/[;,]/)) {
        const s = part.trim();
        if (!s) continue;
        // Split trailing version like "Artec Studio 19 Pro" or "Blender 4.3 LTS"
        const m = s.match(/^(.+?)\s+(v?\d+(?:\.\d+)*(?:\s+(?:Pro|LTS|SE|Plus))?)$/i);
        const swName = m ? m[1].trim() : s;
        const swVer = m ? m[2].trim() : "";
        const key = `${swName.toLowerCase()}|${swVer.toLowerCase()}`;
        if (seenSw.has(key)) continue;
        seenSw.add(key);
        const entry = { softwareName: primitive("softwareName", swName) };
        if (swVer) entry.softwareVersion = primitive("softwareVersion", swVer);
        softwareList.push(entry);
      }
      return;
    }
    const swName = String(rawSw?.name || rawSw?.softwareName || "").trim();
    const swVer = String(rawSw?.version || rawSw?.softwareVersion || "").trim();
    const key = `${swName.toLowerCase()}|${swVer.toLowerCase()}`;
    if (!swName || seenSw.has(key)) return;
    seenSw.add(key);
    const entry = { softwareName: primitive("softwareName", swName) };
    if (swVer) entry.softwareVersion = primitive("softwareVersion", swVer);
    softwareList.push(entry);
  };

  const KNOWN_SOFTWARE_RE =
    /\b(FARO\s+Scene|Agisoft\s+Metashape|RealityCapture|Adobe\s+(?:Photoshop\s+)?Lightroom|Blender|CloudCompare|MeshLab|Artec\s+Studio|Unreal\s+Engine|Substance\s+Designer|QGIS)\b/i;

  for (const d of digitalItems) {
    if (Array.isArray(d?.softwareList)) {
      d.softwareList.forEach(pushSoftwareEntry);
    }
  }
  for (const act of activityItems) {
    if (act.software) {
      const topSw = Array.isArray(act.software) ? act.software : [act.software];
      topSw.forEach(pushSoftwareEntry);
    }
    const steps = Array.isArray(act.consistsOf) ? act.consistsOf : [];
    for (const st of steps) {
      if (Array.isArray(st?.software)) {
        st.software.forEach(pushSoftwareEntry);
      } else if (typeof st?.software === "string" && st.software.trim()) {
        pushSoftwareEntry(st.software);
      } else if (st?.softwareName) {
        pushSoftwareEntry({ name: st.softwareName, version: st.softwareVersion });
      }
      // Also detect known software listed inside <equipment>
      const eqArr = Array.isArray(st?.equipment)
        ? st.equipment
        : typeof st?.equipment === "string"
          ? st.equipment.split(/[;,]/)
          : [];
      for (const eqItem of eqArr) {
        const s = String(eqItem || "").trim();
        if (KNOWN_SOFTWARE_RE.test(s)) pushSoftwareEntry(s);
      }
    }
  }
  if (hermesVersion) {
    pushSoftwareEntry({
      name: "HERMES (Heritage Metadata Entry System)",
      version: String(hermesVersion).replace(/^v/i, ""),
    });
  }
  if (softwareList.length > 0) {
    citationFields.push(compound("software", softwareList));
  }

  // 8. Language (harvest all languages present in metadata/descriptions, deduplicated)
  const detectedLangs = new Set();
  const registerLangCode = (raw) => {
    const code = String(raw || "").trim().toLowerCase().slice(0, 2);
    if (code && LANG_MAP[code]) detectedLangs.add(LANG_MAP[code]);
  };
  const rawLangField = collectionForm["recordInformation.language"] || collectionForm.language;
  if (Array.isArray(rawLangField)) {
    rawLangField.forEach(registerLangCode);
  } else if (typeof rawLangField === "string") {
    registerLangCode(rawLangField);
  }
  const collectMultilangCodes = (arr, key) => {
    if (!Array.isArray(arr)) return;
    for (const el of arr) {
      if (el && typeof el === "object") {
        registerLangCode(el[`${key}#lang`] || el.lang);
      }
    }
  };
  collectMultilangCodes(collectionForm.title, "title");
  collectMultilangCodes(collectionForm.statement, "statement");
  for (const h of heritageItems) collectMultilangCodes(h.description, "description");
  if (detectedLangs.size === 0) {
    registerLangCode(defaultMetadataLanguage || "de");
  }
  if (detectedLangs.size > 0) {
    citationFields.push(vocab("language", Array.from(detectedLangs)));
  }

  // 9. Time Period Covered (only valid non-BCE temporal spans; do NOT mix modern Activity capture dates here — those go to dateOfCollection!)
  const temporals = [
    ...(Array.isArray(collectionForm["coverage.temporal"])
      ? collectionForm["coverage.temporal"]
      : []),
    ...heritageItems.flatMap((h) =>
      Array.isArray(h["characters.temporal"]) ? h["characters.temporal"] : [],
    ),
  ];
  const timePeriods = [];
  const seenTimePeriods = new Set();
  for (const t of temporals) {
    const rawStart = String(t?.startDate || t?.["timeSpan.startDate"] || "").trim();
    const rawEnd = String(t?.endDate || t?.["timeSpan.endDate"] || "").trim();
    // Skip partial BCE spans (Dataverse rejects negative BCE years, so emitting only endDate would distort the range!)
    if (rawStart.startsWith("-") || rawEnd.startsWith("-")) continue;
    const start = normalizeDate(rawStart);
    const end = normalizeDate(rawEnd);
    if (start || end) {
      const tpKey = `${start}|${end}`;
      if (seenTimePeriods.has(tpKey)) continue;
      seenTimePeriods.add(tpKey);
      const entry = {};
      if (start) entry.timePeriodCoveredStart = primitive("timePeriodCoveredStart", start);
      if (end) entry.timePeriodCoveredEnd = primitive("timePeriodCoveredEnd", end);
      timePeriods.push(entry);
    }
  }
  if (timePeriods.length > 0) {
    citationFields.push(compound("timePeriodCovered", timePeriods));
  }

  // 10. Producer (prefer 3D digitization source from DigitalResource/Activity over HeritageAsset owner), Distributor, Funding, Contributors, Depositor, Date of Collection & Data Source fields
  const producers = [];
  const seenProducers = new Set();
  const pushProducer = ({ name, affiliation = "", abbreviation = "", url = "", logoUrl = "" }) => {
    const n = String(name || "").trim();
    if (!n || seenProducers.has(n.toLowerCase())) return;
    seenProducers.add(n.toLowerCase());
    const isBcdh = /bonn center for digital humanities|\bbcdh\b/i.test(n);
    const resolvedAff = affiliation || (isBcdh ? "University of Bonn" : "");
    const resolvedAbbr = abbreviation || (isBcdh ? "BCDH" : "");
    const resolvedUrl = url || (isBcdh ? "https://www.bcdh.uni-bonn.de/" : "");
    const resolvedLogo =
      logoUrl || (isBcdh ? "https://www.bcdh.uni-bonn.de/de/@@logo?logo_type=logo_desktop" : "");
    const entry = { producerName: primitive("producerName", n) };
    if (resolvedAff) entry.producerAffiliation = primitive("producerAffiliation", resolvedAff);
    if (resolvedAbbr) entry.producerAbbreviation = primitive("producerAbbreviation", resolvedAbbr);
    if (/^https?:\/\//i.test(resolvedUrl)) entry.producerURL = primitive("producerURL", resolvedUrl);
    if (/^https?:\/\//i.test(resolvedLogo)) {
      entry.producerLogoURL = primitive("producerLogoURL", resolvedLogo);
    }
    producers.push(entry);
  };
  const digitisationProducer =
    digitalItems.map((d) => extractLocalizedText(d?.["recordInformation.source"])).find(Boolean) ||
    activityItems.map((a) => extractLocalizedText(a?.["recordInformation.source"])).find(Boolean) ||
    collectionSource;
  if (digitisationProducer) {
    const colUrl = (Array.isArray(collectionForm.dcRelation) ? collectionForm.dcRelation : [])
      .map(extractLocalizedText)
      .find((u) => /^https?:\/\//i.test(u)) || "";
    pushProducer({ name: digitisationProducer, url: colUrl });
  }
  if (producers.length > 0) {
    citationFields.push(compound("producer", producers));
  }
  if (collectionCreationDate) {
    citationFields.push(primitive("productionDate", collectionCreationDate));
  }

  // Distributor (from DigitalResource publicationStatement.publisher or Collection distributor)
  const distributors = [];
  const seenDistributors = new Set();
  const pushDistributor = ({ name, affiliation = "", abbreviation = "", url = "" }) => {
    const n = String(name || "").trim();
    if (!n || seenDistributors.has(n.toLowerCase())) return;
    seenDistributors.add(n.toLowerCase());
    const entry = { distributorName: primitive("distributorName", n) };
    if (affiliation) entry.distributorAffiliation = primitive("distributorAffiliation", affiliation);
    if (abbreviation) entry.distributorAbbreviation = primitive("distributorAbbreviation", abbreviation);
    if (/^https?:\/\//i.test(url)) entry.distributorURL = primitive("distributorURL", url);
    distributors.push(entry);
  };
  for (const d of digitalItems) {
    const pubName = extractLocalizedText(d["publicationStatement.publisher"] || d.publisher);
    if (pubName) pushDistributor({ name: pubName });
  }
  if (distributors.length > 0) {
    citationFields.push(compound("distributor", distributors));
  }

  // Funding Information (grantNumber, if provided on Collection)
  const fundingList = Array.isArray(collectionForm.funding)
    ? collectionForm.funding
    : Array.isArray(collectionForm.grantNumber)
      ? collectionForm.grantNumber
      : [];
  const grants = [];
  for (const f of fundingList) {
    const agency = String(f?.agency || f?.grantNumberAgency || "").trim();
    const val = String(f?.identifier || f?.grantNumberValue || f?.id || "").trim();
    if (agency || val) {
      const entry = {};
      if (agency) entry.grantNumberAgency = primitive("grantNumberAgency", agency);
      if (val) entry.grantNumberValue = primitive("grantNumberValue", val);
      grants.push(entry);
    }
  }
  if (grants.length > 0) {
    citationFields.push(compound("grantNumber", grants));
  }

  const contributors = [];
  const seenContrib = new Set();
  const extractActorName = (item) =>
    typeof item === "string"
      ? item.trim()
      : String(item?.name || item?.organization || "").trim();
  const HOSTING_INST_RE =
    /\b(parco|museum|sammlung|stiftung|soprintendenza|denkmal|archeologic|archaeological\s+park|antikensammlung)\b/i;

  const pushContrib = (item, type = "Project Member", { allowAuthorDualRole = false } = {}) => {
    const n = extractActorName(item);
    const norm = normalizePersonKey(n);
    const resolvedType = HOSTING_INST_RE.test(n) ? "Hosting Institution" : type;
    const dedupKey = `${norm || n.toLowerCase()}|${resolvedType.toLowerCase()}`;
    // Skip empty values and persons already listed as Authors (unless explicit dual-role like Project Leader)
    if (
      !n ||
      (!allowAuthorDualRole && (seenAuthors.has(n.toLowerCase()) || (norm && seenAuthors.has(norm)))) ||
      seenContrib.has(dedupKey) ||
      (!allowAuthorDualRole && (seenContrib.has(n.toLowerCase()) || (norm && seenContrib.has(norm))))
    ) {
      return;
    }
    seenContrib.add(dedupKey);
    seenContrib.add(n.toLowerCase());
    if (norm) seenContrib.add(norm);
    contributors.push({
      contributorType: {
        typeName: "contributorType",
        typeClass: "controlledVocabulary",
        multiple: false,
        value: resolvedType,
      },
      contributorName: primitive("contributorName", n),
    });
  };
  // First add non-author / unchecked persons with their proper mapped contributorType (e.g. Project Leader)
  for (const ep of excludedPersonContributors) {
    const epKey = `${ep.key}|${ep.type.toLowerCase()}`;
    if (!seenContrib.has(epKey)) {
      seenContrib.add(epKey);
      seenContrib.add(ep.key);
      seenContrib.add(ep.rawName.toLowerCase());
      seenContrib.add(ep.name.toLowerCase());
      contributors.push({
        contributorType: {
          typeName: "contributorType",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: ep.type,
        },
        contributorName: primitive("contributorName", ep.name),
      });
    }
  }
  // Dual-role: if an Author also holds an explicit Project Leader role, list them as Project Leader Contributor too
  for (const cand of authorCandidates) {
    if (
      seenAuthors.has(cand.key) &&
      cand.roles.some((r) => /projektleitung|project\s*leader/i.test(r))
    ) {
      const label = cand.affiliation ? `${cand.name} (${cand.affiliation})` : cand.name;
      pushContrib(label, "Project Leader", { allowAuthorDualRole: true });
    }
  }
  for (const c of collectionContacts) pushContrib(c, "Data Curator");
  for (const a of activityItems) {
    for (const actActor of a.actors || []) {
      pushContrib(actActor, "Data Collector");
    }
  }
  for (const d of digitalItems) {
    for (const digActor of d.actors || []) {
      pushContrib(digActor, "Researcher");
    }
  }
  if (contributors.length > 0) {
    citationFields.push(compound("contributor", contributors));
  }

  const firstContactName = contacts[0]?.datasetContactName?.value;
  if (firstContactName) {
    citationFields.push(primitive("depositor", firstContactName));
  }
  if (collectionCreationDate) {
    citationFields.push(primitive("dateOfDeposit", collectionCreationDate));
  }

  const collectionDates = [];
  for (const a of activityItems) {
    for (const t of Array.isArray(a.temporal) ? a.temporal : []) {
      const start = normalizeDate(t?.startDate || t?.["timeSpan.startDate"]);
      const end = normalizeDate(t?.endDate || t?.["timeSpan.endDate"]);
      if (start || end) {
        const entry = {};
        if (start) entry.dateOfCollectionStart = primitive("dateOfCollectionStart", start);
        if (end) entry.dateOfCollectionEnd = primitive("dateOfCollectionEnd", end);
        collectionDates.push(entry);
      }
    }
  }
  if (collectionDates.length > 0) {
    citationFields.push(compound("dateOfCollection", collectionDates));
  }

  const origins = heritageItems
    .map((h) => [extractLocalizedText(h.provenance), extractLocalizedText(h.repositoryLocation)].filter(Boolean).join(" | "))
    .filter(Boolean);
  if (origins.length > 0) {
    citationFields.push(primitive("originOfSources", origins.join("; ")));
  }

  const charParts = heritageItems
    .map((h) => {
      const mats = Array.isArray(h["characters.materials"])
        ? [
            ...new Set(
              filterLangTaggedList(h["characters.materials"])
                .map((m) => parseTermAndUri(extractLocalizedText(m, preferredLang)).label)
                .filter(Boolean),
            ),
          ].join(", ")
        : "";
      const types = Array.isArray(h["characters.heritageAssetType"])
        ? [
            ...new Set(
              filterLangTaggedList(h["characters.heritageAssetType"])
                .map((t) => parseTermAndUri(extractLocalizedText(t, preferredLang)).label)
                .filter(Boolean),
            ),
          ].join(", ")
        : "";
      return [types && `Type: ${types}`, mats && `Materials: ${mats}`].filter(Boolean).join(" | ");
    })
    .filter(Boolean);
  if (charParts.length > 0) {
    citationFields.push(primitive("characteristicOfSources", charParts.join("; ")));
  }

  if (firstAltUrl) {
    citationFields.push(primitive("accessToSources", firstAltUrl));
  }

  // 10b. Series & Related Publications (from Collection & Heritage Asset References)
  if (collectionTitle) {
    const seriesObj = { seriesName: primitive("seriesName", collectionTitle) };
    if (collectionForm.id) {
      seriesObj.seriesInformation = primitive(
        "seriesInformation",
        `Collection ID: ${collectionForm.id}`,
      );
    }
    citationFields.push(compound("series", [seriesObj]));
  }

  const publications = [];
  const otherReferences = [];
  const seenOtherRefs = new Set();
  for (const h of heritageItems) {
    for (const refItem of Array.isArray(h.references) ? h.references : []) {
      const cit =
        typeof refItem === "string"
          ? refItem.trim()
          : extractLocalizedText(
              refItem?.["appellation.name"] ||
                refItem?.citation ||
                refItem?.title ||
                refItem?.name,
            );
      if (!cit) continue;
      const rawRel = String(
        refItem?.relationType || refItem?.publicationRelationType || "",
      ).trim();
      const hasExplicitDatasetRelation = [
        "IsSupplementTo",
        "IsSupplementedBy",
        "IsReferencedBy",
        "IsCitedBy",
        "Cites",
      ].includes(rawRel);
      const relType = hasExplicitDatasetRelation ? rawRel : "References";
      const rawRefId = String(refItem?.["appellation.id"] || "").trim();
      const rawRefUrl = String(refItem?.link || refItem?.uri || "").trim();
      const doiMatch =
        rawRefId.match(/(10\.\d{4,9}\/\S+)/i) ||
        rawRefUrl.match(/doi\.org\/(10\.\d{4,9}\/\S+)/i) ||
        cit.match(/(10\.\d{4,9}\/\S+)/i);
      const isbnMatch =
        rawRefId.match(/ISBN[\s:-]*([0-9X-]{10,17})/i) ||
        cit.match(/ISBN[\s:-]*([0-9X-]{10,17})/i);
      const hasDirectUrl = /^https?:\/\//i.test(rawRefUrl || rawRefId);

      // Plain background bibliography without DOI/ISBN/URL or explicit dataset relation goes into compact Other Reference
      if (!doiMatch && !isbnMatch && !hasDirectUrl && !hasExplicitDatasetRelation) {
        if (!seenOtherRefs.has(cit.toLowerCase())) {
          seenOtherRefs.add(cit.toLowerCase());
          otherReferences.push(cit);
        }
        continue;
      }

      const pub = {
        publicationRelationType: {
          typeName: "publicationRelationType",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: relType,
        },
        publicationCitation: primitive("publicationCitation", cit),
      };
      if (doiMatch) {
        const doi = doiMatch[1].replace(/[.,;)]+$/, "");
        pub.publicationIDType = {
          typeName: "publicationIDType",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: "doi",
        };
        pub.publicationIDNumber = primitive("publicationIDNumber", doi);
        pub.publicationURL = primitive(
          "publicationURL",
          /^https?:\/\//i.test(rawRefUrl) ? rawRefUrl : `https://doi.org/${doi}`,
        );
      } else if (isbnMatch) {
        pub.publicationIDType = {
          typeName: "publicationIDType",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: "isbn",
        };
        pub.publicationIDNumber = primitive("publicationIDNumber", isbnMatch[1].trim());
      } else if (hasDirectUrl) {
        pub.publicationURL = primitive("publicationURL", rawRefUrl || rawRefId);
      }
      publications.push(pub);
    }
  }
  if (publications.length > 0) {
    citationFields.push(compound("publication", publications));
  }
  if (otherReferences.length > 0) {
    citationFields.push({
      typeName: "otherReferences",
      typeClass: "primitive",
      multiple: true,
      value: otherReferences,
    });
  }

  // 10b. Notes (Scholarly Attribution / Copyright Notice & CARARE/DAP summary — no debug counters)
  const noteSentences = [];
  if (copyrightCreditLine) {
    noteSentences.push(
      isGermanExport
        ? `Namensnennung / Copyright (${licenseObj.name}): ${copyrightCreditLine}.`
        : `Attribution / Copyright (${licenseObj.name}): ${copyrightCreditLine}.`,
    );
  }
  noteSentences.push(
    isGermanExport
      ? `Vollständige CARARE-2.0.6-Metadaten${dapCount > 0 ? `, das ${dapCount}-dimensionale Digital Authenticity Profile (DAP)` : ""}, RFC-8493-BagIt-Manifeste (SHA-256/SHA-512) und fetch.txt befinden sich im zugehörigen Dokumentationspaket.`
      : `Complete CARARE 2.0.6 metadata${dapCount > 0 ? `, ${dapCount}-dimension Digital Authenticity Profile (DAP)` : ""}, RFC 8493 BagIt manifests (SHA-256/SHA-512), and fetch.txt are provided in the accompanying documentation package.`,
  );
  citationFields.push(primitive("notesText", noteSentences.join(" ")));

  // 11. Geospatial Metadata Block (prefer non-empty object-level HeritageAsset spatial over broad Collection spatial)
  const isNonEmptySpatial = (sp) =>
    sp &&
    typeof sp === "object" &&
    Object.values(sp).some((v) => {
      const txt = extractLocalizedText(v);
      return txt !== "";
    });
  const heritageSpatials = heritageItems
    .flatMap((h) => (Array.isArray(h.spatial) ? h.spatial : []))
    .filter(isNonEmptySpatial);
  const spatialEntries =
    heritageSpatials.length > 0
      ? heritageSpatials
      : [
          ...(Array.isArray(collectionForm["coverage.spatial"])
            ? collectionForm["coverage.spatial"]
            : []),
          ...activityItems.flatMap((a) => (Array.isArray(a.spatial) ? a.spatial : [])),
        ].filter(isNonEmptySpatial);

  const geoCoverages = [];
  const seenGeoCov = new Set();
  const geoBoxes = [];
  const seenGeoBox = new Set();
  for (const sp of spatialEntries) {
    if (!sp || typeof sp !== "object") continue;
    const rawCountry = extractLocalizedText(
      sp["locationSet.address.country"] ||
        sp.country ||
        sp["spatial.country"] ||
        "",
    );
    const country = normalizeDataverseCountry(rawCountry);
    const city = extractLocalizedText(
      sp["locationSet.address.townOrCity"] ||
        sp["locationSet.address.locality"] ||
        sp.city ||
        sp.locality ||
        sp["spatial.locality"] ||
        sp.placeName ||
        "",
    );
    const baseGeoName = extractLocalizedText(
      sp["locationSet.historicalName"] ||
        sp["locationSet.namedLocation"] ||
        sp["locationSet.geopoliticalArea"] ||
        sp.locationName ||
        sp.namedPlace ||
        sp.address ||
        "",
    );
    const spUri = extractLocalizedText(
      sp.pleiadesUri ||
        sp.geonamesUri ||
        sp.uri ||
        sp["locationSet.namedLocation#termUID"] ||
        "",
    );
    const otherGeo =
      baseGeoName && spUri ? `${baseGeoName} (${spUri})` : baseGeoName || spUri;
    if (country || city || otherGeo) {
      const covKey = `${country.toLowerCase()}|${city.toLowerCase()}|${otherGeo.toLowerCase()}`;
      if (!seenGeoCov.has(covKey)) {
        seenGeoCov.add(covKey);
        const entry = {};
        if (country) entry.country = { typeName: "country", typeClass: "controlledVocabulary", multiple: false, value: country };
        if (city) entry.city = primitive("city", city);
        if (otherGeo) entry.otherGeographicCoverage = primitive("otherGeographicCoverage", otherGeo);
        geoCoverages.push(entry);
      }
    }
    const lat = parseFloat(
      sp["geometry.quickpoint.y"] ?? sp.latitude ?? sp.lat,
    );
    const lon = parseFloat(
      sp["geometry.quickpoint.x"] ?? sp.longitude ?? sp.lon ?? sp.lng,
    );
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      const boxKey = `${lon}|${lat}`;
      if (!seenGeoBox.has(boxKey)) {
        seenGeoBox.add(boxKey);
        geoBoxes.push({
          westLongitude: primitive("westLongitude", lon),
          eastLongitude: primitive("eastLongitude", lon),
          northLatitude: primitive("northLatitude", lat),
          southLatitude: primitive("southLatitude", lat),
        });
      }
    }
  }

  const metadataBlocks = {
    citation: {
      displayName: "Citation Metadata",
      fields: citationFields,
    },
  };

  // Detect CoordinateReferenceSystem (e.g. EPSG:32633) from DigitalResource extent/formatDetails/georeferencing or Spatial
  const crsCandidates = [
    ...digitalItems.flatMap((d) => [
      ...(Array.isArray(d?.extent) ? d.extent : d?.extent ? [d.extent] : []),
      ...(Array.isArray(d?.formatDetails) ? d.formatDetails : d?.formatDetails ? [d.formatDetails] : []),
      d?.georeferencing,
      d?.crs,
      d?.epsg,
    ]),
    ...spatialEntries.map((sp) => sp?.["geometry.crs"] || sp?.crs || sp?.epsg),
  ]
    .map((v) => extractLocalizedText(v))
    .filter(Boolean);
  let detectedEpsgCode = "";
  for (const txt of crsCandidates) {
    const m = txt.match(/\bEPSG\s*[:\s]\s*(\d{4,6})\b/i);
    if (m) {
      detectedEpsgCode = m[1];
      break;
    }
  }

  if (geoCoverages.length > 0 || geoBoxes.length > 0 || detectedEpsgCode) {
    const geoFields = [];
    if (geoCoverages.length > 0) geoFields.push(compound("geographicCoverage", geoCoverages));
    // Only emit geographicBoundingBox if unambiguous (single coverage or real multi-point box),
    // because Dataverse bounding boxes have no label field to associate with a specific place.
    const unambiguousBoxes = geoBoxes.filter((b) => {
      const isPoint =
        b.westLongitude.value === b.eastLongitude.value &&
        b.northLatitude.value === b.southLatitude.value;
      return !isPoint || geoCoverages.length <= 1;
    });
    if (unambiguousBoxes.length > 0) {
      geoFields.push(compound("geographicBoundingBox", unambiguousBoxes));
    }
    if (detectedEpsgCode) {
      geoFields.push({
        typeName: "CoordinateReferenceSystem",
        typeClass: "compound",
        multiple: false,
        value: {
          "CoordinateReferenceSystem.codeSpace": primitive(
            "CoordinateReferenceSystem.codeSpace",
            "EPSG",
          ),
          "CoordinateReferenceSystem.code": primitive(
            "CoordinateReferenceSystem.code",
            detectedEpsgCode,
          ),
        },
      });
    }
    metadataBlocks.geospatial = {
      displayName: "Geospatial Metadata",
      fields: geoFields,
    };
  }

  // Dataverse Native API expects top-level `metadataLanguage` next to `datasetVersion`
  // (e.g. "en" for collection `3D`, "en" or "de-DE" for `bcdh` via GET /api/dataverses/:alias/allowedMetadataLanguages)
  const resolvedMetadataLanguage =
    metadataLanguage ||
    (String(defaultMetadataLanguage || "en").toLowerCase().startsWith("de")
      ? "de-DE"
      : "en");

  const datasetVersion = {
    metadataBlocks,
  };
  if (licenseObj) {
    datasetVersion.license = licenseObj;
  }

  return {
    metadataLanguage: resolvedMetadataLanguage,
    datasetVersion,
  };
}
