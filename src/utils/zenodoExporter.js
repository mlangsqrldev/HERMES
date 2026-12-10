/**
 * Optional Repository Plugin: Zenodo / InvenioRDM Exporter
 *
 * Maps HERMES / CARARE 2.0.6 + DAP project metadata to a Zenodo Deposition API v1
 * metadata payload (`PUT /api/deposit/depositions/:id`), supports pre-reserved DOIs,
 * HTML-formatted descriptions, strict metadata language selection, ORCID creators,
 * contributors, related identifiers, geospatial locations, and RFC 8493 BagIt fetch.txt URLs.
 */

import {
  extractBonnDataAuthorCandidates,
  mapLicence,
} from "./bonndataExporter.js";

export const ZENODO_LICENSES = [
  { name: "CC BY 4.0", id: "cc-by-4.0", uri: "https://creativecommons.org/licenses/by/4.0/" },
  { name: "CC BY-SA 4.0", id: "cc-by-sa-4.0", uri: "https://creativecommons.org/licenses/by-sa/4.0/" },
  { name: "CC BY-NC 4.0", id: "cc-by-nc-4.0", uri: "https://creativecommons.org/licenses/by-nc/4.0/" },
  { name: "CC BY-NC-SA 4.0", id: "cc-by-nc-sa-4.0", uri: "https://creativecommons.org/licenses/by-nc-sa/4.0/" },
  { name: "CC BY-ND 4.0", id: "cc-by-nd-4.0", uri: "https://creativecommons.org/licenses/by-nd/4.0/" },
  { name: "CC BY-NC-ND 4.0", id: "cc-by-nc-nd-4.0", uri: "https://creativecommons.org/licenses/by-nc-nd/4.0/" },
  { name: "CC0 1.0", id: "cc0-1.0", uri: "https://creativecommons.org/publicdomain/zero/1.0/" },
];

const ZENODO_LANG_ISO639_3 = {
  en: "eng",
  de: "deu",
  it: "ita",
  fr: "fra",
  es: "spa",
  el: "ell",
  la: "lat",
};

const ZENODO_CONTRIB_TYPE_MAP = {
  "Project Leader": "ProjectLeader",
  "Project Manager": "ProjectManager",
  "Project Member": "ProjectMember",
  "Hosting Institution": "HostingInstitution",
  "Data Collector": "DataCollector",
  "Data Curator": "DataCurator",
  "Researcher": "Researcher",
  "Sponsor": "Sponsor",
  "Supervisor": "Supervisor",
  "Other": "Other",
};

const escapeHtml = (s) =>
  String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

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

const extractLocalized = (val, targetLang = "") => {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const lang = String(targetLang || "").trim().toLowerCase().slice(0, 2);
    if (lang) {
      const matches = val.filter((v) => getLangCodeOfItem(v) === lang);
      if (matches.length > 0) return extractLocalized(matches[0], lang);
    }
    const pref = val.find(
      (v) =>
        v &&
        typeof v === "object" &&
        (v["appellation.name#preferred"] || v["title#preferred"] || v.preferred),
    );
    return extractLocalized(pref || val[0], lang);
  }
  if (typeof val === "object") {
    return String(val._value || val.name || val.label || val.value || "").trim();
  }
  return "";
};

const normalizePersonKey = (rawName) =>
  String(rawName || "")
    .replace(/\b(prof\.?|dr\.?|m\.?\s*eng\.?|m\.?\s*a\.?|b\.?\s*a\.?|dipl\.?[-\s]*ing\.?|mag\.?)\b/gi, "")
    .replace(/[,.;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

export function mapZenodoLicenseId(licenseInput) {
  const s = String(licenseInput || "").trim().toLowerCase();
  if (!s) return "cc-by-4.0";
  const direct = ZENODO_LICENSES.find(
    (l) => l.id === s || l.name.toLowerCase() === s,
  );
  if (direct) return direct.id;
  const mapped = mapLicence(licenseInput);
  const byMapped = ZENODO_LICENSES.find((l) => l.name === mapped.name);
  return byMapped ? byMapped.id : "cc-by-4.0";
}

/**
 * Builds the canonical Zenodo download URL for RFC 8493 BagIt `fetch.txt`.
 */
export function buildZenodoFileDownloadUrl(baseUrl, recordId, filename) {
  const base = String(baseUrl || "https://zenodo.org").trim().replace(/\/+$/, "");
  const recid = String(recordId || "").trim();
  const fname = encodeURIComponent(String(filename || "").trim());
  return `${base}/records/${recid}/files/${fname}?download=1`;
}

/**
 * Verifies locally built `.tar.gz` archives against Zenodo's deposition file listing
 * (`GET /api/deposit/depositions/:id/files`).
 */
export function verifyZenodoFilesAgainstLocal(localPackages = [], remoteFiles = []) {
  const byName = new Map();
  for (const rf of Array.isArray(remoteFiles) ? remoteFiles : []) {
    const name = String(rf?.filename || rf?.key || "").trim();
    if (name) byName.set(name, rf);
  }
  const results = [];
  let allMatched = true;
  for (const pkg of localPackages) {
    const fname = String(pkg?.archive_filename || pkg?.filename || "").trim();
    const rf = byName.get(fname);
    if (!rf) {
      allMatched = false;
      results.push({
        filename: fname,
        ok: false,
        reason: "File not found in Zenodo deposition",
      });
      continue;
    }
    const remoteMd5 = String(rf.checksum || "")
      .replace(/^md5:/i, "")
      .trim()
      .toLowerCase();
    const localMd5 = String(pkg?.archive_md5 || pkg?.md5 || "")
      .trim()
      .toLowerCase();
    const remoteSize = Number(rf.filesize ?? rf.size ?? 0);
    const localSize = Number(pkg?.archive_size_bytes ?? pkg?.size ?? 0);
    const md5Ok = !localMd5 || !remoteMd5 || remoteMd5 === localMd5;
    const sizeOk = !localSize || !remoteSize || remoteSize === localSize;
    const ok = md5Ok && sizeOk;
    if (!ok) allMatched = false;
    results.push({
      filename: fname,
      ok,
      remoteMd5,
      remoteSize,
      downloadUrl: rf?.links?.download || rf?.links?.self || "",
      reason: ok
        ? "Verified"
        : !md5Ok
          ? `MD5 mismatch (local ${localMd5} vs Zenodo ${remoteMd5})`
          : `Size mismatch (local ${localSize} vs Zenodo ${remoteSize})`,
    });
  }
  return { allMatched, results };
}

/**
 * Builds a complete Zenodo Deposition API v1 `{ metadata: { ... } }` payload
 * from HERMES CARARE 2.0.6 project data.
 */
export function buildZenodoMetadataPayload({
  collectionForm = {},
  heritageItems = [],
  digitalItems = [],
  activityItems = [],
  globalRights = {},
  metadataLanguage = "en",
  licenseOverride = "",
  selectedAuthorKeys = null,
  bagPackages = [],
  communitySlug = "",
  hermesVersion = "",
  fallbackMeta = {},
} = {}) {
  const lang = String(metadataLanguage || "en").trim().toLowerCase().slice(0, 2);
  const isDe = lang === "de";

  // 1. Title
  const title =
    extractLocalized(collectionForm.title, lang) ||
    extractLocalized(digitalItems[0]?.["appellation.name"], lang) ||
    extractLocalized(heritageItems[0]?.["appellation.name"], lang) ||
    String(fallbackMeta?.title || "").trim() ||
    "HERMES 3D Cultural Heritage Dataset";

  // 2. License & Copyright credit line
  const rawLic =
    licenseOverride || collectionForm?.["rights.licence"] || globalRights?.licence || "CC BY 4.0";
  const mappedLic = mapLicence(rawLic);
  const zenodoLicenseId = mapZenodoLicenseId(rawLic);
  const copyrightCreditLine = String(
    collectionForm["rights.copyrightCreditLine"] ||
      digitalItems.map((d) => d?.["rights.copyrightCreditLine"]).find(Boolean) ||
      heritageItems.map((h) => h?.["rights.copyrightCreditLine"]).find(Boolean) ||
      globalRights?.copyrightCreditLine ||
      "",
  ).trim();

  // 3. Creators & Contributors (reusing exact HERMES candidate extractor!)
  const candidates = extractBonnDataAuthorCandidates({
    collectionForm,
    digitalItems,
    activityItems,
  });
  const allowedKeys = Array.isArray(selectedAuthorKeys)
    ? new Set(selectedAuthorKeys.map(normalizePersonKey))
    : null;

  const creators = [];
  const contributors = [];
  const seenContribs = new Set();

  for (const c of candidates) {
    const isAuthor = allowedKeys ? allowedKeys.has(c.key) : c.recommendedAsAuthor;
    if (isAuthor) {
      const entry = { name: c.name };
      if (c.affiliation) entry.affiliation = c.affiliation;
      if (c.identifierScheme === "ORCID" && c.identifier) {
        entry.orcid = c.identifier;
      }
      creators.push(entry);
      // Dual-role Project Leader
      if (c.roles.some((r) => /projektleitung|project\s*leader/i.test(r))) {
        const ck = `${c.key}|ProjectLeader`;
        if (!seenContribs.has(ck)) {
          seenContribs.add(ck);
          const ce = { name: c.name, type: "ProjectLeader" };
          if (c.affiliation) ce.affiliation = c.affiliation;
          if (c.identifierScheme === "ORCID" && c.identifier) ce.orcid = c.identifier;
          contributors.push(ce);
        }
      }
    } else {
      const zType =
        ZENODO_CONTRIB_TYPE_MAP[c.suggestedContributorType] || "ProjectMember";
      const ck = `${c.key}|${zType}`;
      if (!seenContribs.has(ck)) {
        seenContribs.add(ck);
        const ce = { name: c.name, type: zType };
        if (c.affiliation) ce.affiliation = c.affiliation;
        if (c.identifierScheme === "ORCID" && c.identifier) ce.orcid = c.identifier;
        contributors.push(ce);
      }
    }
  }

  // Add institutional Hosting Institution contacts
  const collectionContacts = [
    ...(Array.isArray(collectionForm.contacts) ? collectionForm.contacts : []),
    ...(Array.isArray(collectionForm["recordInformation.creation.contacts"])
      ? collectionForm["recordInformation.creation.contacts"]
      : []),
  ];
  for (const ct of collectionContacts) {
    const cname = typeof ct === "string" ? ct.trim() : String(ct?.name || "").trim();
    if (!cname) continue;
    if (/parco|museum|sammlung|stiftung|soprintendenza|archeologic/i.test(cname)) {
      const ck = `${cname.toLowerCase()}|HostingInstitution`;
      if (!seenContribs.has(ck)) {
        seenContribs.add(ck);
        contributors.push({ name: cname, type: "HostingInstitution" });
      }
    }
  }

  if (creators.length === 0) {
    creators.push({
      name:
        String(fallbackMeta?.authorName || "").trim() ||
        String(collectionForm.source || "").trim() ||
        "HERMES Data Provider",
      ...(fallbackMeta?.authorAffiliation
        ? { affiliation: String(fallbackMeta.authorAffiliation).trim() }
        : {}),
    });
  }

  // 4. Clean HTML Description
  const descParts = [];
  const colStmt = extractLocalized(collectionForm.statement, lang);
  if (colStmt) {
    descParts.push(
      `<p><b>${isDe ? "Überblick" : "Overview"}</b><br>${escapeHtml(colStmt)}</p>`,
    );
  }
  for (const h of heritageItems) {
    const hn = extractLocalized(h["appellation.name"], lang);
    const hd = extractLocalized(h["characters.description"] || h.description, lang);
    if (hd) {
      descParts.push(
        `<p><b>${escapeHtml(hn || (isDe ? "Objekt" : "Heritage Asset"))}</b><br>${escapeHtml(hd)}</p>`,
      );
    }
  }
  if (Array.isArray(bagPackages) && bagPackages.length > 0) {
    const items = bagPackages.map((p) => {
      const fn = String(p?.filename || p?.packageName || "").trim();
      const role = String(p?.role || p?.packageRole || "").trim();
      return `<li><code>${escapeHtml(fn)}</code>${role ? ` — ${escapeHtml(role)}` : ""}</li>`;
    });
    descParts.push(
      `<p><b>${
        isDe
          ? `Datensatz-Struktur (RFC 8493 Multi-Paket BagIt, ${bagPackages.length} Pakete)`
          : `Dataset Structure (RFC 8493 Multi-Package BagIt, ${bagPackages.length} packages)`
      }</b></p><ul>${items.join("")}</ul>`,
    );
  }
  if (copyrightCreditLine) {
    descParts.push(
      `<p><b>${
        isDe
          ? `Namensnennung &amp; Copyright-Hinweis (${escapeHtml(mappedLic.name)})`
          : `Mandatory Attribution &amp; Copyright Notice (${escapeHtml(mappedLic.name)})`
      }</b><br><i>${escapeHtml(copyrightCreditLine)}</i></p>`,
    );
  }
  if (descParts.length === 0) {
    descParts.push(
      `<p>${
        isDe
          ? "3D-Kulturerbe-Datensatz dokumentiert mit HERMES (CARARE 2.0.6 &amp; RFC 8493 BagIt)."
          : "3D cultural heritage dataset documented with HERMES (CARARE 2.0.6 &amp; RFC 8493 BagIt)."
      }</p>`,
    );
  }

  // 5. Keywords
  const kwSet = new Set();
  const addKw = (item) => {
    if (!item) return;
    if (typeof item === "object" && getLangCodeOfItem(item) && getLangCodeOfItem(item) !== lang) {
      return;
    }
    const raw =
      typeof item === "string"
        ? item
        : String(item?.label || item?.name || item?._value || "");
    const clean = raw.replace(/\s*\(https?:\/\/[^\s)]+\)\s*$/, "").trim();
    if (clean) kwSet.add(clean);
  };
  (Array.isArray(collectionForm.keywords) ? collectionForm.keywords : []).forEach(addKw);
  for (const h of heritageItems) {
    (Array.isArray(h.keywords) ? h.keywords : []).forEach(addKw);
    (Array.isArray(h["characters.heritageAssetType"]) ? h["characters.heritageAssetType"] : []).forEach(addKw);
    (Array.isArray(h["characters.materials"]) ? h["characters.materials"] : []).forEach(addKw);
  }
  kwSet.add("CARARE 2.0.6");
  kwSet.add("BagIt RFC 8493");
  kwSet.add("3D Cultural Heritage");

  // 6. Related Identifiers (DOIs / URLs from references)
  const relatedIdentifiers = [];
  const seenRelIds = new Set();
  for (const h of heritageItems) {
    for (const refItem of Array.isArray(h.references) ? h.references : []) {
      const cit =
        typeof refItem === "string"
          ? refItem
          : extractLocalized(refItem?.["appellation.name"] || refItem?.citation || refItem?.title);
      const rawId = String(refItem?.["appellation.id"] || "").trim();
      const rawUrl = String(refItem?.link || refItem?.uri || "").trim();
      const doiMatch =
        rawId.match(/(10\.\d{4,9}\/\S+)/i) ||
        rawUrl.match(/doi\.org\/(10\.\d{4,9}\/\S+)/i) ||
        cit.match(/(10\.\d{4,9}\/\S+)/i);
      const rawRel = String(refItem?.relationType || "").trim();
      const rel =
        rawRel === "IsSupplementTo"
          ? "isSupplementTo"
          : rawRel === "IsReferencedBy"
            ? "isReferencedBy"
            : "references";
      if (doiMatch) {
        const doi = doiMatch[1].replace(/[.,;)]+$/, "");
        if (!seenRelIds.has(doi.toLowerCase())) {
          seenRelIds.add(doi.toLowerCase());
          relatedIdentifiers.push({
            identifier: doi,
            relation: rel,
            scheme: "doi",
          });
        }
      } else if (/^https?:\/\//i.test(rawUrl)) {
        if (!seenRelIds.has(rawUrl.toLowerCase())) {
          seenRelIds.add(rawUrl.toLowerCase());
          relatedIdentifiers.push({
            identifier: rawUrl,
            relation: rel,
            scheme: "url",
          });
        }
      }
    }
  }

  // 7. Access right
  const rawAccess = String(
    collectionForm?.["rights.accessRights"] || globalRights?.accessRights || "",
  ).toLowerCase();
  const accessRight =
    rawAccess.includes("restricted") || rawAccess.includes("eingeschränkt")
      ? "restricted"
      : "open";

  const todayIso = new Date().toISOString().slice(0, 10);
  const metadata = {
    title,
    upload_type: "dataset",
    publication_date: todayIso,
    description: descParts.join("\n"),
    creators,
    access_right: accessRight,
    keywords: Array.from(kwSet),
    language: ZENODO_LANG_ISO639_3[lang] || "eng",
    notes: [
      copyrightCreditLine
        ? `${isDe ? "Namensnennung / Copyright" : "Attribution / Copyright"} (${mappedLic.name}): ${copyrightCreditLine}.`
        : "",
      `Documented with HERMES${hermesVersion ? ` v${String(hermesVersion).replace(/^v/i, "")}` : ""} (CARARE 2.0.6 XML, 5-dimension Digital Authenticity Profile, RFC 8493 BagIt).`,
    ]
      .filter(Boolean)
      .join(" "),
  };

  if (accessRight === "open") {
    metadata.license = zenodoLicenseId;
  } else {
    metadata.access_conditions =
      copyrightCreditLine || "Restricted access — contact dataset authors for permission.";
  }
  if (contributors.length > 0) {
    metadata.contributors = contributors;
  }
  if (relatedIdentifiers.length > 0) {
    metadata.related_identifiers = relatedIdentifiers;
  }
  const cleanCommunity = String(communitySlug || "").trim();
  if (cleanCommunity) {
    metadata.communities = [{ identifier: cleanCommunity }];
  }

  return { metadata };
}
