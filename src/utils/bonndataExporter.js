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

const extractLocalizedText = (val) => {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const preferred = val.find(
      (v) => v && (v["appellation.name#preferred"] || v.preferred),
    );
    const first = preferred || val[0];
    return extractLocalizedText(first);
  }
  if (typeof val === "object") {
    return String(val._value || val.name || val.label || val.value || "").trim();
  }
  return "";
};

const extractAllTexts = (val) => {
  if (!val) return [];
  if (typeof val === "string") return val.trim() ? [val.trim()] : [];
  if (Array.isArray(val)) {
    return val.map(extractLocalizedText).filter(Boolean);
  }
  const single = extractLocalizedText(val);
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

export const mapLicence = (licenceStr, { strict = false } = {}) => {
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

export function buildBonnDataJson({
  collectionForm = {},
  heritageItems = [],
  digitalItems = [],
  activityItems = [],
  globalRights = {},
  defaultMetadataLanguage = "de",
  metadataLanguage = "",
  licenseOverride = "",
}) {
  const citationFields = [];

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

  // 1. Title & Alternative Titles
  const collectionTitle = extractLocalizedText(collectionForm.title);
  const firstDigitalTitle = extractLocalizedText(
    digitalItems[0]?.["appellation.name"],
  );
  const firstHeritageTitle = extractLocalizedText(
    heritageItems[0]?.["appellation.name"],
  );
  const mainTitle =
    collectionTitle ||
    firstDigitalTitle ||
    firstHeritageTitle ||
    "HERMES 3D Cultural Heritage Dataset";

  citationFields.push(primitive("title", mainTitle));

  const altTitles = new Set([
    ...extractAllTexts(collectionForm.title),
    ...heritageItems.flatMap((h) => extractAllTexts(h["appellation.name"])),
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

  // 3. Authors (Actors from Collection, Heritage Assets, Digital Resources, Activities)
  const authors = [];
  const seenAuthors = new Set();
  const collectActors = (list) => {
    if (!Array.isArray(list)) return;
    for (const a of list) {
      const name = typeof a === "string" ? a.trim() : String(a?.name || "").trim();
      if (!name || seenAuthors.has(name.toLowerCase())) continue;
      seenAuthors.add(name.toLowerCase());
      const entry = {
        authorName: primitive("authorName", name),
      };
      const aff = String(a?.organization || a?.affiliation || "").trim();
      if (aff) {
        entry.authorAffiliation = primitive("authorAffiliation", aff);
      }
      const idVal = String(a?.id || a?.uri || a?.orcid || a?.gnd || "").trim();
      const scheme = inferIdScheme(idVal);
      if (idVal && scheme) {
        entry.authorIdentifierScheme = {
          typeName: "authorIdentifierScheme",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: scheme,
        };
        const cleanId = idVal
          .replace(/^https?:\/\/d-nb\.info\/gnd\//i, "")
          .replace(/^https?:\/\/orcid\.org\//i, "")
          .replace(/^https?:\/\/ror\.org\//i, "");
        entry.authorIdentifier = primitive("authorIdentifier", cleanId);
      }
      authors.push(entry);
    }
  };

  // Only treat individual persons (or untyped contacts without organization role) as Authors;
  // institutional contacts are mapped to Contributors below so they are not duplicated.
  const personContacts = collectionContacts.filter(
    (c) =>
      c &&
      typeof c === "object" &&
      String(c.actorType || "").toLowerCase() !== "organization" &&
      !/museum|universit|institut|sammlung|center|zentrum|stiftung|bcdh/i.test(
        String(c.name || ""),
      ),
  );
  collectActors(personContacts);
  for (const a of activityItems) collectActors(a.actors);
  for (const d of digitalItems) collectActors(d.actors);
  // Note: Do NOT include heritageItems[].actors (historical ancient creators/workshops) as modern dataset authors!

  if (authors.length === 0 && collectionSource) {
    authors.push({
      authorName: primitive("authorName", collectionSource),
    });
  }
  if (authors.length > 0) {
    citationFields.push(compound("author", authors));
  }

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
    contacts.push({
      datasetContactName: primitive(
        "datasetContactName",
        collectionSource || "HERMES Data Provider",
      ),
    });
  }
  citationFields.push(compound("datasetContact", contacts));

  // 5. Descriptions (Concise Heritage Asset / Collection overview + clean DAP reference)
  const descriptions = [];
  const seenDescs = new Set();
  const addDesc = (text) => {
    const clean = String(text || "").trim();
    if (!clean || seenDescs.has(clean.toLowerCase())) return;
    seenDescs.add(clean.toLowerCase());
    const entry = {
      dsDescriptionValue: primitive("dsDescriptionValue", clean),
    };
    if (collectionCreationDate) {
      entry.dsDescriptionDate = primitive("dsDescriptionDate", collectionCreationDate);
    }
    descriptions.push(entry);
  };

  for (const h of heritageItems) {
    const hName = extractLocalizedText(h["appellation.name"]);
    const hDesc = extractLocalizedText(h["characters.description"] || h.description);
    if (hDesc) addDesc(hName ? `${hName}: ${hDesc}` : hDesc);
  }
  if (descriptions.length === 0) {
    addDesc(extractLocalizedText(collectionForm.statement));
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
    addDesc(
      `Complete paradata and the ${dapCount}-dimension Digital Authenticity Profile (DAP) are provided in the accompanying CARARE 2.0.6 XML / RFC 8493 BagIt documentation package.`,
    );
  }
  if (descriptions.length === 0) {
    addDesc("3D cultural heritage metadata exported from HERMES (CARARE 2.0.6).");
  }
  citationFields.push(compound("dsDescription", descriptions));

  // 6. Subject (Dataverse controlled vocabulary)
  citationFields.push(vocab("subject", ["Arts and Humanities"]));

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

  const kwSources = [
    ...(Array.isArray(collectionForm.keywords) ? collectionForm.keywords : []),
    ...heritageItems.flatMap((h) => [
      ...(Array.isArray(h.keywords) ? h.keywords : []),
      ...(Array.isArray(h["characters.materials"]) ? h["characters.materials"] : []),
      ...(Array.isArray(h["characters.heritageAssetType"]) ? h["characters.heritageAssetType"] : []),
      ...(Array.isArray(h["characters.monumentType"]) ? h["characters.monumentType"] : []),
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
    for (const ht of Array.isArray(h["characters.heritageAssetType"])
      ? h["characters.heritageAssetType"]
      : []) {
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
      const periodName = extractLocalizedText(t?.periodName || t?.displayDate || "");
      if (/^https?:\/\//i.test(qUri)) {
        const voc = inferVocabName(qUri);
        pushTopic(periodName || extractUriKey(qUri), voc, qUri, extractUriKey(qUri));
      }
    }
  }
  for (const act of activityItems) {
    const mRaw = extractLocalizedText(act.methods || act.eventType);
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

  // 7b. Data Type (kindOfData) & Software (from Activity consistsOf)
  if (digitalItems.length > 0) {
    citationFields.push({
      typeName: "kindOfData",
      typeClass: "primitive",
      multiple: true,
      value: ["3d-model"],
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
    }
  }
  if (softwareList.length > 0) {
    citationFields.push(compound("software", softwareList));
  }

  // 8. Language (supports both array ["de"] and string "de")
  const rawLangField = collectionForm["recordInformation.language"];
  const rawLangCode = Array.isArray(rawLangField)
    ? rawLangField[0]
    : typeof rawLangField === "string"
      ? rawLangField
      : "";
  const langCode = String(rawLangCode || defaultMetadataLanguage || "de")
    .trim()
    .toLowerCase()
    .slice(0, 2);
  const mappedLang = LANG_MAP[langCode];
  if (mappedLang) {
    citationFields.push(vocab("language", [mappedLang]));
  }

  // 9. Time Period Covered (from Temporal entries; deduplicated; BCE dates skipped by normalizeDate)
  const temporals = [
    ...(Array.isArray(collectionForm["coverage.temporal"])
      ? collectionForm["coverage.temporal"]
      : []),
    ...heritageItems.flatMap((h) =>
      Array.isArray(h["characters.temporal"]) ? h["characters.temporal"] : [],
    ),
    ...activityItems.flatMap((a) => (Array.isArray(a.temporal) ? a.temporal : [])),
  ];
  const timePeriods = [];
  const seenTimePeriods = new Set();
  for (const t of temporals) {
    const start = normalizeDate(t?.startDate || t?.["timeSpan.startDate"]);
    const end = normalizeDate(t?.endDate || t?.["timeSpan.endDate"]);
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

  // 10. Producer, Distributor, Funding, Contributors, Depositor, Date of Collection & Data Source fields
  const producers = [];
  const seenProducers = new Set();
  const pushProducer = ({ name, affiliation = "", abbreviation = "", url = "" }) => {
    const n = String(name || "").trim();
    if (!n || seenProducers.has(n.toLowerCase())) return;
    seenProducers.add(n.toLowerCase());
    const entry = { producerName: primitive("producerName", n) };
    if (affiliation) entry.producerAffiliation = primitive("producerAffiliation", affiliation);
    if (abbreviation) entry.producerAbbreviation = primitive("producerAbbreviation", abbreviation);
    if (/^https?:\/\//i.test(url)) entry.producerURL = primitive("producerURL", url);
    producers.push(entry);
  };
  if (collectionSource) {
    const colUrl = (Array.isArray(collectionForm.dcRelation) ? collectionForm.dcRelation : [])
      .map(extractLocalizedText)
      .find((u) => /^https?:\/\//i.test(u)) || "";
    pushProducer({ name: collectionSource, url: colUrl });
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
  const pushContrib = (item, type = "Project Member") => {
    const n = extractActorName(item);
    // Skip empty values and persons already listed as Authors
    if (!n || seenAuthors.has(n.toLowerCase()) || seenContrib.has(n.toLowerCase())) return;
    seenContrib.add(n.toLowerCase());
    contributors.push({
      contributorType: {
        typeName: "contributorType",
        typeClass: "controlledVocabulary",
        multiple: false,
        value: type,
      },
      contributorName: primitive("contributorName", n),
    });
  };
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
              h["characters.materials"]
                .map((m) => parseTermAndUri(extractLocalizedText(m)).label)
                .filter(Boolean),
            ),
          ].join(", ")
        : "";
      const types = Array.isArray(h["characters.heritageAssetType"])
        ? [
            ...new Set(
              h["characters.heritageAssetType"]
                .map((t) => parseTermAndUri(extractLocalizedText(t)).label)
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
      const relType =
        refItem?.relationType === "IsReferencedBy" ||
        refItem?.publicationRelationType === "IsReferencedBy"
          ? "IsReferencedBy"
          : "References";
      const pub = {
        publicationRelationType: {
          typeName: "publicationRelationType",
          typeClass: "controlledVocabulary",
          multiple: false,
          value: relType,
        },
        publicationCitation: primitive("publicationCitation", cit),
      };
      const rawRefId = String(refItem?.["appellation.id"] || "").trim();
      const rawRefUrl = String(refItem?.link || refItem?.uri || "").trim();
      const doiMatch =
        rawRefId.match(/(10\.\d{4,9}\/\S+)/i) ||
        rawRefUrl.match(/doi\.org\/(10\.\d{4,9}\/\S+)/i) ||
        cit.match(/(10\.\d{4,9}\/\S+)/i);
      const isbnMatch =
        rawRefId.match(/ISBN[\s:-]*([0-9X-]{10,17})/i) ||
        cit.match(/ISBN[\s:-]*([0-9X-]{10,17})/i);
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
      } else if (/^https?:\/\//i.test(rawRefUrl || rawRefId)) {
        pub.publicationURL = primitive("publicationURL", rawRefUrl || rawRefId);
      }
      publications.push(pub);
    }
  }
  if (publications.length > 0) {
    citationFields.push(compound("publication", publications));
  }

  // 10b. Notes (Technical 3D summary)
  const noteParts = [
    `Exported from HERMES (CARARE 2.0.6)`,
    `Heritage Assets: ${heritageItems.length}`,
    `Digital Resources / 3D Models: ${digitalItems.length}`,
    `Activities: ${activityItems.length}`,
  ];
  citationFields.push(primitive("notesText", noteParts.join(" | ")));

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

  if (geoCoverages.length > 0 || geoBoxes.length > 0) {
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

  return {
    metadataLanguage: resolvedMetadataLanguage,
    datasetVersion: {
      license: mapLicence(
        licenseOverride || collectionForm?.["rights.licence"] || globalRights?.licence,
      ),
      metadataBlocks,
    },
  };
}
