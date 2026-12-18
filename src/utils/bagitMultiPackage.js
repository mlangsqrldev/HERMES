/**
 * RFC 8493 Multi-Package 3D BagIt Publication Helpers (.tar.gz)
 *
 * Implements the 3-layer provenance & 5-package BagIt group architecture:
 *  - Package 1 of N: Central documentation package (CARARE 2.0.6 XML, README.txt,
 *    optional fetch.txt + SHA-256/SHA-512 manifests of all data packages)
 *  - Packages 2..N of N: Self-contained BagIt data packages (HP, LP, GLB, Texture Images)
 *    with per-file SHA-256/SHA-512 manifests, Bag-Group-Identifier, Bag-Count,
 *    Package-Role, Derived-From, and optional non-destructive embedded provenance
 *    headers in OBJ / PLY / GLB files.
 *
 * Supports both:
 *  - Repository mode (BonnData / Dataverse single-draft v1.0 workflow with fetch.txt)
 *  - Standalone mode (self-contained archival package without repository; no fetch.txt)
 */

import { BONNDATA_TEMPLATE_CONFIG } from "./bonndataExporter.js";

export const HERMES_VERSION = "1.38.2";

export const PACKAGE_ROLE_PRESETS = [
  {
    key: "hp",
    labelDe: "High-Poly Master (3D-Modell)",
    labelEn: "High-Poly Master (3D Model)",
    role: "high-poly master",
    repoFolder: "01_3D_Models",
    suffix: "HP",
    defaultDerivedFromKey: "",
    descriptionEn: "High-poly 3D master model (OBJ, MTL, textures)",
  },
  {
    key: "lp",
    labelDe: "Low-Poly Derivat (3D-Modell)",
    labelEn: "Low-Poly Derivative (3D Model)",
    role: "low-poly derivative",
    repoFolder: "01_3D_Models",
    suffix: "LP",
    defaultDerivedFromKey: "hp",
    descriptionEn: "Low-poly 3D derivative model (OBJ, MTL, texture maps)",
  },
  {
    key: "glb",
    labelDe: "Game-Ready GLB (Web/3D-Viewer)",
    labelEn: "Game-Ready GLB (Web/3D Viewer)",
    role: "game-ready GLB",
    repoFolder: "01_3D_Models",
    suffix: "GLB",
    defaultDerivedFromKey: "hp",
    descriptionEn: "Web- and viewer-ready glTF 2.0 binary (GLB) with embedded textures",
  },
  {
    key: "images",
    labelDe: "Bilddatensatz / Texturfotos",
    labelEn: "Image Dataset / Texture Photos",
    role: "image dataset",
    repoFolder: "02_Texture_Images",
    suffix: "texture_images",
    defaultDerivedFromKey: "",
    descriptionEn: "Photographic image dataset / texture source photos",
  },
];

const extractText = (val) => {
  if (!val) return "";
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    const preferred = val.find(
      (v) => v && (v["appellation.name#preferred"] || v.preferred),
    );
    return extractText(preferred || val[0]);
  }
  if (typeof val === "object") {
    return String(val._value || val.name || val.label || val.value || "").trim();
  }
  return "";
};

export const sanitizeTagValue = (val) =>
  String(val ?? "")
    .replace(/\r?\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

export const sanitizeFilenameSegment = (val, fallback = "Object") => {
  const cleaned = String(val || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
  return cleaned || fallback;
};

export const formatBagSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(2)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${Math.round(n)} B`;
};

export const formatPayloadOxum = (bytes, fileCount) =>
  `${Math.max(0, Math.round(Number(bytes) || 0))}.${Math.max(0, Math.round(Number(fileCount) || 0))}`;

export const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export const todayCompactDate = () => todayIsoDate().replace(/-/g, "");

/**
 * Normalizes any DOI form (`https://doi.org/10...`, `doi:10...`, or `10...`)
 * to `doi:10...` (used by Dataverse API and bag-info.txt External-Identifier).
 */
export const normalizeDoiToPid = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^doi:/i.test(s)) return `doi:${s.slice(4).trim()}`;
  const urlMatch = s.match(/^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i);
  if (urlMatch) return `doi:${urlMatch[1].trim()}`;
  if (/^10\.\d{4,9}\/\S+$/.test(s)) return `doi:${s}`;
  return s;
};

/**
 * Normalizes any DOI form to `https://doi.org/10...` (used in OBJ/GLB provenance & CARARE XML).
 */
export const normalizeDoiToUrl = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  if (/^doi:/i.test(s)) return `https://doi.org/${s.slice(4).trim()}`;
  if (/^10\.\d{4,9}\/\S+$/.test(s)) return `https://doi.org/${s}`;
  return s;
};

export const buildBonnDataDirectDownloadUrl = (
  filePid,
  baseUrl = BONNDATA_TEMPLATE_CONFIG.baseUrl,
) => {
  const pid = normalizeDoiToPid(filePid);
  const cleanBase = String(baseUrl || BONNDATA_TEMPLATE_CONFIG.baseUrl).replace(
    /\/+$/,
    "",
  );
  if (!pid) return "";
  return `${cleanBase}/api/access/datafile/:persistentId?persistentId=${pid}`;
};

export const buildBagitTxt = () =>
  "BagIt-Version: 1.0\nTag-File-Character-Encoding: UTF-8\n";

const inferDigitalResourceMatch = (digitalItems, presetKey) => {
  if (!Array.isArray(digitalItems) || digitalItems.length === 0) return "";
  const patterns = {
    hp: /high[\s_-]?poly|\bhp\b|master/i,
    lp: /low[\s_-]?poly|\blp\b|deriv/i,
    glb: /\.glb\b|\bglb\b|\bgltf\b|game[\s_-]?ready/i,
    images: /image|photo|foto|texture[\s_-]?images|bilddatensatz/i,
  };
  const re = patterns[presetKey];
  if (!re) return "";
  const match = digitalItems.find((d) => {
    const haystack = [
      extractText(d?.["appellation.name"]),
      d?.["recordInformation.id"],
      d?.["appellation.id"],
      d?.format,
      d?.link,
      d?.object,
      extractText(d?.description),
    ]
      .filter(Boolean)
      .join(" ");
    return re.test(haystack);
  });
  return match?.["recordInformation.id"] || match?.["appellation.id"] || match?.id || "";
};

/**
 * Groups verified BonnData File-DOI updates by linked CARARE DigitalResource ID.
 * - 1 package linked to a DigitalResource -> direct 1:1 `<link>` & `<object>` = File-DOI.
 * - 2+ split packages linked to the SAME DigitalResource -> `<link>` & `<object>` = Dataset-DOI,
 *   and all part File-DOIs emitted as repeatable CARARE 2.0.6 `<hasPart>` elements.
 */
export function buildDigitalResourceDoiPlan(updates = [], datasetDoiUrl = "") {
  const byDr = new Map();
  for (const u of updates || []) {
    if (!u?.digitalResourceId || !u?.fileDoiUrl) continue;
    const key = String(u.digitalResourceId).trim();
    if (!byDr.has(key)) byDr.set(key, []);
    const list = byDr.get(key);
    if (!list.some((x) => x.fileDoiUrl === u.fileDoiUrl)) {
      list.push(u);
    }
  }

  const plan = [];
  for (const [digitalResourceId, items] of byDr.entries()) {
    if (items.length === 1) {
      plan.push({
        digitalResourceId,
        isMultiPart: false,
        link: items[0].fileDoiUrl,
        object: items[0].fileDoiUrl,
        hasPart: [],
      });
    } else {
      const parentUrl = datasetDoiUrl || items[0].fileDoiUrl;
      plan.push({
        digitalResourceId,
        isMultiPart: true,
        link: parentUrl,
        object: parentUrl,
        hasPart: items.map((x) => x.fileDoiUrl),
      });
    }
  }
  return plan;
}

const detectSimulatedGeometryFromActivities = (activityItems = []) => {
  let found = false;
  let note = "";
  for (const act of activityItems) {
    const dap3 = act?.paradata?.dap3;
    const steps = Array.isArray(act?.consistsOf) ? act.consistsOf : [];
    const texts = [
      extractText(dap3),
      ...steps
        .filter(
          (s) =>
            s?.dapId === "DAP-3" ||
            String(s?.["methods#termUID"] || "").endsWith("/DAP-3") ||
            /\bDAP-3\b|Dimension\s+3\b/i.test(extractText(s?.hadSpecificPurpose)),
        )
        .map((s) =>
          [extractText(s?.hadSpecificPurpose), extractText(s?.note), extractText(s?.description)]
            .filter(Boolean)
            .join(" "),
        ),
    ].filter(Boolean);

    for (const t of texts) {
      if (
        /hole[\s-]?fill|lochschlie|rekonstrukt|reconstruct|interpolat|simulat|ergänz|retouch|retusche/i.test(
          t,
        )
      ) {
        found = true;
        note = "hole filling / surface reconstruction, see DAP-3";
        break;
      }
    }
    if (found) break;
  }
  return { found, note };
};

const countDapDimensions = (activityItems = []) => {
  const dapFound = new Set();
  for (const act of activityItems) {
    const paradata = act?.paradata || {};
    const coList = Array.isArray(act?.consistsOf) ? act.consistsOf : [];
    const hasDim = (id, legacyVal) => {
      if (legacyVal) return true;
      const num = id.replace(/^DAP-/i, "");
      const dimRe = new RegExp(`\\b${id}\\b|Dimension\\s+${num}\\b`, "i");
      return coList.some(
        (c) =>
          c &&
          (c.dapId === id ||
            String(c["methods#termUID"] || "").endsWith(`/${id}`) ||
            dimRe.test(extractText(c.hadSpecificPurpose))),
      );
    };
    for (let i = 1; i <= 5; i++) {
      if (hasDim(`DAP-${i}`, paradata[`dap${i}`])) dapFound.add(`DAP-${i}`);
    }
  }
  return dapFound.size || 5;
};

/**
 * Auto-populates the complete 5-package BagIt plan from current HERMES form state.
 */
export function inferDefaultPackagePlan({
  collectionForm = {},
  heritageItems = [],
  digitalItems = [],
  activityItems = [],
  globalRights = {},
} = {}) {
  const firstAsset = heritageItems[0] || {};
  const inventoryNumber =
    String(
      firstAsset["repositoryLocation.inventoryNumber"] ||
        firstAsset["appellation.id"] ||
        "",
    ).trim() || "OBJ_001";

  const fullObjectName =
    extractText(firstAsset["appellation.name"]) ||
    extractText(collectionForm.title) ||
    "Heritage_Object";

  // Keep a concise ASCII token for filenames (first 3 significant words max)
  const shortNameWords = fullObjectName
    .split(/[\s,:/()]+/)
    .filter(Boolean)
    .slice(0, 3)
    .join("_");
  const invCompact = sanitizeFilenameSegment(inventoryNumber.replace(/\s+/g, ""), "OBJ");
  const invUnderscore = sanitizeFilenameSegment(inventoryNumber, "OBJ");
  const objToken = sanitizeFilenameSegment(shortNameWords, "Object");

  // Resolve Object URI / Permalink
  const dcRels = Array.isArray(firstAsset.dcRelation)
    ? firstAsset.dcRelation
    : firstAsset.dcRelation
      ? [firstAsset.dcRelation]
      : [];
  const objectUri =
    [
      firstAsset.isShownAt,
      firstAsset.link,
      ...dcRels.map(extractText),
      firstAsset["appellation.id"],
    ]
      .map((u) => String(u || "").trim())
      .find((u) => /^https?:\/\//i.test(u)) || "";

  // Source org & contact
  const sourceOrganization =
    String(
      collectionForm["recordInformation.source"] ||
        collectionForm.source ||
        firstAsset["repositoryLocation.repositoryName"] ||
        "",
    ).trim() || "Bonn Center for Digital Humanities (BCDH), University of Bonn";

  const allContacts = [
    ...(Array.isArray(collectionForm.contacts) ? collectionForm.contacts : []),
    ...(Array.isArray(collectionForm["recordInformation.creation.contacts"])
      ? collectionForm["recordInformation.creation.contacts"]
      : []),
    ...(Array.isArray(firstAsset["recordInformation.creation.contacts"])
      ? firstAsset["recordInformation.creation.contacts"]
      : []),
  ];
  const primaryContact =
    allContacts.find((c) => c && (c.email || c.name)) || {};

  // Single source of truth: NEVER silently inject CC BY-SA 4.0 when license is missing!
  const licenceRaw = String(
    collectionForm["rights.licence"] ||
      globalRights?.licence ||
      digitalItems[0]?.["rights.licence"] ||
      "",
  ).trim();

  const simGeom = detectSimulatedGeometryFromActivities(activityItems);
  const dapCount = countDapDimensions(activityItems);

  const bagGroupIdentifier = `${invCompact}_${objToken}`;
  const centralPackageBaseName = `CARARE_${invCompact}_${objToken}_BagIt`;
  const xmlFilename = `${todayCompactDate()}_CARARE_${invCompact}_v1.xml`;

  const baseNameByKey = {};
  for (const preset of PACKAGE_ROLE_PRESETS) {
    baseNameByKey[preset.key] = `${invUnderscore}_${objToken}_${preset.suffix}`;
  }

  const dataPackages = PACKAGE_ROLE_PRESETS.map((preset) => ({
    id: preset.key,
    enabled: true,
    baseName: baseNameByKey[preset.key],
    packageRole: preset.role,
    repoFolder: preset.repoFolder,
    derivedFrom: preset.defaultDerivedFromKey
      ? baseNameByKey[preset.defaultDerivedFromKey]
      : "",
    description: preset.descriptionEn,
    linkedDigitalResourceId: inferDigitalResourceMatch(digitalItems, preset.key),
    sourcePaths: [],
    built: null,
    remote: null,
    verified: false,
    verificationError: "",
  }));

  return {
    groupMeta: {
      objectTitle: fullObjectName,
      inventoryNumber,
      objectUri,
      sourceOrganization,
      organizationAddress: "",
      contactName: String(primaryContact.name || "").trim(),
      contactEmail: String(primaryContact.email || "").trim(),
      externalIdentifier: "", // Dataset-DOI (repo mode) or campaign ID (standalone)
      bagGroupIdentifier,
      centralPackageBaseName,
      xmlFilename,
      datasetVersion: "1",
      dapDimensionCount: dapCount,
      licence: licenceRaw,
      missingLicence: !licenceRaw,
      embedProvenance: true,
      containsSimulatedGeometry: simGeom.found,
      simulatedGeometryNote: simGeom.note,
      normalizeSingleObjName: false,
    },
    dataPackages,
  };
}

/**
 * Generates RFC 8493 `bag-info.txt` for a single data package (2..N of N).
 * Leaves `{{PAYLOAD_OXUM}}` and `{{BAG_SIZE}}` placeholders if exact byte totals
 * are not supplied yet (filled dynamically by the Rust streaming builder).
 */
export function buildDataPackageBagInfo(
  pkg,
  groupMeta,
  {
    bagIndex,
    totalBags,
    baggingDate = todayIsoDate(),
    hermesVersion = HERMES_VERSION,
    payloadBytes = null,
    payloadFileCount = null,
  },
) {
  const centralArchive = `${sanitizeFilenameSegment(groupMeta.centralPackageBaseName, "CARARE_BagIt")}.tar.gz`;
  const extId = normalizeDoiToPid(groupMeta.externalIdentifier);
  const oxum =
    payloadBytes !== null && payloadFileCount !== null
      ? formatPayloadOxum(payloadBytes, payloadFileCount)
      : "{{PAYLOAD_OXUM}}";
  const bagSize =
    payloadBytes !== null ? formatBagSize(payloadBytes) : "{{BAG_SIZE}}";

  const desc = sanitizeTagValue(
    pkg.description
      ? `${pkg.description} for ${groupMeta.inventoryNumber}. Full CARARE 2.0.6 record and DAP: ${centralArchive}.`
      : `${pkg.packageRole} for ${groupMeta.inventoryNumber}. Full CARARE 2.0.6 record and DAP: ${centralArchive}.`,
  );

  const lines = [];
  const push = (k, v) => {
    const clean = sanitizeTagValue(v);
    if (clean) lines.push(`${k}: ${clean}`);
  };

  push("Source-Organization", groupMeta.sourceOrganization);
  push("Contact-Name", groupMeta.contactName);
  push("Contact-Email", groupMeta.contactEmail);
  push("External-Identifier", extId);
  push("External-Description", desc);
  push("Bagging-Date", baggingDate);
  push("Bag-Group-Identifier", groupMeta.bagGroupIdentifier);
  push("Bag-Count", `${bagIndex} of ${totalBags}`);
  lines.push(`Payload-Oxum: ${oxum}`);
  lines.push(`Bag-Size: ${bagSize}`);
  push("Bag-Software-Agent", `HERMES (Heritage Metadata Entry System) v${hermesVersion}`);
  push("Object-Inventory-Number", groupMeta.inventoryNumber);
  push("Package-Role", pkg.packageRole);
  if (pkg.derivedFrom) {
    push("Derived-From", pkg.derivedFrom);
  }
  push("Documentation-Package", centralArchive);

  return `${lines.join("\n")}\n`;
}

/**
 * Generates RFC 8493 `bag-info.txt` for the central documentation package (1 of N).
 * Intentionally omits Derived-From and Documentation-Package, listing all data
 * packages via repeated `Group-Member:` tags instead.
 */
export function buildCentralPackageBagInfo(
  groupMeta,
  activeDataPackages,
  {
    mode = "repository",
    baggingDate = todayIsoDate(),
    hermesVersion = HERMES_VERSION,
    payloadBytes = null,
    payloadFileCount = null,
  } = {},
) {
  const totalBags = activeDataPackages.length + 1;
  const extId = normalizeDoiToPid(groupMeta.externalIdentifier);
  const oxum =
    payloadBytes !== null && payloadFileCount !== null
      ? formatPayloadOxum(payloadBytes, payloadFileCount)
      : "{{PAYLOAD_OXUM}}";
  const bagSize =
    payloadBytes !== null ? formatBagSize(payloadBytes) : "{{BAG_SIZE}}";

  const modeNote =
    mode === "standalone"
      ? "Self-contained offline BagIt package: all data packages are embedded directly under data/."
      : "Data packages are archived in BonnData and referenced in fetch.txt with SHA-256 and SHA-512 in the payload manifests.";

  const extDesc = sanitizeTagValue(
    `CARARE 2.0.6 record with bilingual Digital Authenticity Profile for ${groupMeta.inventoryNumber}. ${modeNote}`,
  );

  const lines = [];
  const push = (k, v) => {
    const clean = sanitizeTagValue(v);
    if (clean) lines.push(`${k}: ${clean}`);
  };

  push("Source-Organization", groupMeta.sourceOrganization);
  push("Organization-Address", groupMeta.organizationAddress);
  push("Contact-Name", groupMeta.contactName);
  push("Contact-Email", groupMeta.contactEmail);
  push("External-Identifier", extId);
  push("External-Description", extDesc);
  push("Bagging-Date", baggingDate);
  push("Bag-Group-Identifier", groupMeta.bagGroupIdentifier);
  push("Bag-Count", `1 of ${totalBags}`);
  lines.push(`Payload-Oxum: ${oxum}`);
  lines.push(`Bag-Size: ${bagSize}`);
  push("Bag-Software-Agent", `HERMES (Heritage Metadata Entry System) v${hermesVersion}`);
  push("Object-Inventory-Number", groupMeta.inventoryNumber);
  push("Package-Role", "documentation");

  for (const pkg of activeDataPackages) {
    const archiveName = pkg.built?.archive_filename || `${pkg.baseName}.tar.gz`;
    const metaParts = [pkg.packageRole];
    if (pkg.derivedFrom) {
      metaParts.push(`derived from ${pkg.derivedFrom}`);
    }
    push("Group-Member", `${archiveName} (${metaParts.join(", ")})`);
  }

  push("Metadata-Standard", "CARARE 2.0.6");
  push(
    "Documentation-Profile",
    `Digital Authenticity Profile (${groupMeta.dapDimensionCount || 5} dimensions)`,
  );
  if (mode === "repository" && groupMeta.datasetVersion) {
    push("Dataset-Version", groupMeta.datasetVersion);
  }

  return `${lines.join("\n")}\n`;
}

/**
 * Generates RFC 8493 Section 2.2.3 `fetch.txt` for repository mode.
 * Format: `<direct-download-url> <length-in-bytes> data/<repoFolder>/<archiveFilename>`
 */
export function buildFetchTxt(
  activeDataPackages,
  bonndataBaseUrl = BONNDATA_TEMPLATE_CONFIG.baseUrl,
) {
  const lines = [];
  for (const pkg of activeDataPackages) {
    const filePid = pkg.remote?.persistentId || pkg.remote?.persistent_id || "";
    const url =
      pkg.remote?.downloadUrl ||
      buildBonnDataDirectDownloadUrl(filePid, bonndataBaseUrl);
    const size = pkg.built?.archive_size_bytes ?? pkg.remote?.filesize ?? 0;
    const folder = String(pkg.repoFolder || "01_3D_Models").replace(/^\/+|\/+$/g, "");
    const filename = pkg.built?.archive_filename || `${pkg.baseName}.tar.gz`;
    if (url && size > 0) {
      lines.push(`${url} ${size} data/${folder}/${filename}`);
    }
  }
  return lines.length > 0 ? `${lines.join("\n")}\n` : "";
}

/**
 * Generates a scholarly, human-readable `data/README.txt` for the central documentation package.
 */
export function buildCentralReadmeTxt(
  groupMeta,
  activeDataPackages,
  {
    xmlFilename,
    mode = "repository",
    baggingDate = todayIsoDate(),
    hermesVersion = HERMES_VERSION,
  } = {},
) {
  const totalBags = activeDataPackages.length + 1;
  const datasetDoiUrl = normalizeDoiToUrl(groupMeta.externalIdentifier);
  const centralArchive = `${groupMeta.centralPackageBaseName}.tar.gz`;

  const lines = [
    "================================================================================",
    `3D CULTURAL HERITAGE DOCUMENTATION PACKAGE (RFC 8493 BagIt)`,
    "================================================================================",
    "",
    `Object:                 ${groupMeta.objectTitle || groupMeta.inventoryNumber}`,
    `Inventory Number:       ${groupMeta.inventoryNumber}`,
    ...(groupMeta.objectUri ? [`Object Permalink / URI: ${groupMeta.objectUri}`] : []),
    `Source Organization:    ${groupMeta.sourceOrganization}`,
    ...(groupMeta.contactEmail
      ? [
          `Contact:                ${[groupMeta.contactName, groupMeta.contactEmail].filter(Boolean).join(" <")}${groupMeta.contactName ? ">" : ""}`,
        ]
      : []),
    ...(datasetDoiUrl
      ? [`Dataset DOI:            ${datasetDoiUrl}`]
      : groupMeta.externalIdentifier
        ? [`External Identifier:    ${groupMeta.externalIdentifier}`]
        : []),
    ...(mode === "repository" && groupMeta.datasetVersion
      ? [`Dataset Version:        ${groupMeta.datasetVersion}`]
      : []),
    `Bag Group Identifier:   ${groupMeta.bagGroupIdentifier}`,
    `Metadata Standard:      CARARE 2.0.6 + Digital Authenticity Profile (${groupMeta.dapDimensionCount || 5} dimensions)`,
    `CARARE Record:          data/${xmlFilename || groupMeta.xmlFilename}`,
    ...(groupMeta.licence ? [`Licence:                ${groupMeta.licence}`] : []),
    `Generated:              ${baggingDate} by HERMES v${hermesVersion}`,
    "",
    "--------------------------------------------------------------------------------",
    `PACKAGE GROUP OVERVIEW (${totalBags} RFC 8493 BagIt .tar.gz archives)`,
    "--------------------------------------------------------------------------------",
    "",
    `1 of ${totalBags}  ${centralArchive}`,
    `        Role: documentation (CARARE 2.0.6 XML, README.txt, payload manifests${mode === "repository" ? ", fetch.txt" : " + embedded data packages"})`,
    "",
  ];

  activeDataPackages.forEach((pkg, idx) => {
    const num = idx + 2;
    const fname = pkg.built?.archive_filename || `${pkg.baseName}.tar.gz`;
    const folder = pkg.repoFolder || "01_3D_Models";
    const filePid = pkg.remote?.persistentId || pkg.remote?.persistent_id || "";
    const fileDoiUrl = filePid ? normalizeDoiToUrl(filePid) : "";
    const sizeStr = pkg.built
      ? `${pkg.built.archive_size_bytes} bytes (${formatBagSize(pkg.built.archive_size_bytes)})`
      : "pending build";

    lines.push(`${num} of ${totalBags}  data/${folder}/${fname}`);
    lines.push(`        Role:         ${pkg.packageRole}`);
    if (pkg.derivedFrom) {
      lines.push(`        Derived From: ${pkg.derivedFrom}`);
    }
    lines.push(`        Size:         ${sizeStr}`);
    if (mode === "repository" && fileDoiUrl) {
      lines.push(`        File DOI:     ${fileDoiUrl}`);
    }
    if (pkg.built?.archive_sha256) {
      lines.push(`        SHA-256:      ${pkg.built.archive_sha256}`);
    }
    lines.push("");
  });

  lines.push("--------------------------------------------------------------------------------");
  lines.push("INTEGRITY VERIFICATION");
  lines.push("--------------------------------------------------------------------------------");
  lines.push(
    "Each data package is an independent RFC 8493 BagIt archive containing its own",
  );
  lines.push(
    "manifest-sha256.txt and manifest-sha512.txt for every individual 3D model, MTL,",
  );
  lines.push(
    "texture, or image file. The central documentation package verifies the archive",
  );
  lines.push(
    "checksums of all group members as a whole (via manifest-sha256.txt / sha512).",
  );
  if (mode === "repository") {
    lines.push("");
    lines.push(
      "In repository mode, fetch.txt lists the direct download URLs and exact byte",
    );
    lines.push(
      "sizes of packages 2..N so any RFC 8493 validator (e.g. bagit-python) can fetch",
    );
    lines.push("and verify the complete group automatically.");
  }
  lines.push("");

  return `${lines.join("\n")}\n`;
}

/**
 * Builds the non-destructive embedded provenance configuration passed to the Rust builder
 * for OBJ (`# ...`), PLY (`comment ...`), and GLB (`asset.copyright` + `asset.extras`).
 */
export function buildProvenanceConfigForPackage(pkg, groupMeta) {
  if (!groupMeta.embedProvenance) {
    return {
      enabled: false,
      obj_header_lines: [],
      ply_comment_lines: [],
      glb_copyright: null,
      glb_extras: null,
      normalize_single_obj_name: false,
      package_object_name: null,
    };
  }

  const centralArchive = `${groupMeta.centralPackageBaseName}.tar.gz`;
  const datasetDoiUrl = normalizeDoiToUrl(groupMeta.externalIdentifier);
  const isDoi = /^https?:\/\/(?:dx\.)?doi\.org\//i.test(datasetDoiUrl);
  const simVal = groupMeta.containsSimulatedGeometry
    ? groupMeta.simulatedGeometryNote
      ? `yes (${groupMeta.simulatedGeometryNote})`
      : "yes (see DAP-3)"
    : "no";

  const objLines = [
    `# object: ${sanitizeTagValue([groupMeta.inventoryNumber, groupMeta.sourceOrganization].filter(Boolean).join(", "))}`,
  ];
  if (groupMeta.objectUri) {
    objLines.push(`# object-uri: ${sanitizeTagValue(groupMeta.objectUri)}`);
  }
  if (isDoi) {
    objLines.push(`# dataset: ${datasetDoiUrl}`);
  }
  objLines.push("# file: {{FILENAME}}");
  objLines.push(`# bag-group: ${sanitizeTagValue(groupMeta.bagGroupIdentifier)}`);
  objLines.push(
    `# record: CARARE 2.0.6 + Digital Authenticity Profile, 03_Documentation/${centralArchive}`,
  );
  objLines.push(`# contains-simulated-geometry: ${sanitizeTagValue(simVal)}`);
  if (groupMeta.licence) {
    objLines.push(`# licence: ${sanitizeTagValue(groupMeta.licence)}`);
  }

  const plyLines = objLines.map((l) => `comment ${l.replace(/^#\s*/, "")}`);

  const year = todayIsoDate().slice(0, 4);
  const glbCopyright = sanitizeTagValue(
    [groupMeta.sourceOrganization, year, groupMeta.licence].filter(Boolean).join(". "),
  );

  const glbExtras = {
    ...(groupMeta.objectUri ? { heritageAsset: groupMeta.objectUri } : {}),
    inventoryNumber: groupMeta.inventoryNumber,
    ...(isDoi ? { dataset: datasetDoiUrl } : {}),
    file: "{{FILENAME}}",
    bagGroup: groupMeta.bagGroupIdentifier,
    documentationPackage: centralArchive,
    simulatedGeometry: Boolean(groupMeta.containsSimulatedGeometry),
    ...(groupMeta.licence ? { licence: groupMeta.licence } : {}),
  };

  return {
    enabled: true,
    obj_header_lines: objLines,
    ply_comment_lines: plyLines,
    glb_copyright: glbCopyright || null,
    glb_extras: glbExtras,
    normalize_single_obj_name: Boolean(groupMeta.normalizeSingleObjName),
    package_object_name: pkg.baseName || null,
  };
}

/**
 * Strictly verifies BonnData draft/published file metadata against locally built `.tar.gz` archives.
 * Any missing file, missing File-DOI, size mismatch, or MD5 mismatch causes a hard failure.
 */
export function verifyBonnDataFilesAgainstLocal(
  activeDataPackages,
  remoteFileEntries = [],
  bonndataBaseUrl = BONNDATA_TEMPLATE_CONFIG.baseUrl,
) {
  const resultsByPkgId = {};
  const errors = [];

  for (const pkg of activeDataPackages) {
    if (!pkg.built) {
      const msg = `Package "${pkg.baseName}" has not been built locally yet.`;
      resultsByPkgId[pkg.id] = { verified: false, error: msg, remote: null };
      errors.push(msg);
      continue;
    }

    const expectedName = pkg.built.archive_filename;
    const expectedDir = String(pkg.repoFolder || "").replace(/^\/+|\/+$/g, "");

    // Prefer exact (directoryLabel + filename) match, fall back to filename match
    let matched = remoteFileEntries.find((entry) => {
      const df = entry?.dataFile || entry || {};
      const dir = String(entry?.directoryLabel || "").replace(/^\/+|\/+$/g, "");
      return df.filename === expectedName && dir === expectedDir;
    });
    if (!matched) {
      matched = remoteFileEntries.find((entry) => {
        const df = entry?.dataFile || entry || {};
        return df.filename === expectedName;
      });
    }

    if (!matched) {
      const msg = `File "${expectedName}" not found in BonnData dataset.`;
      resultsByPkgId[pkg.id] = { verified: false, error: msg, remote: null };
      errors.push(msg);
      continue;
    }

    const df = matched.dataFile || matched;
    const remoteSize = Number(df.filesize ?? -1);
    const localSize = Number(pkg.built.archive_size_bytes);
    const remoteMd5 = String(df.md5 || df.checksum?.value || "").trim().toLowerCase();
    const localMd5 = String(pkg.built.archive_md5 || "").trim().toLowerCase();
    const filePid = normalizeDoiToPid(df.persistentId || df.persistent_id || "");

    if (remoteSize !== localSize) {
      const msg = `Size mismatch for "${expectedName}": local ${localSize} bytes vs. BonnData ${remoteSize} bytes.`;
      resultsByPkgId[pkg.id] = { verified: false, error: msg, remote: null };
      errors.push(msg);
      continue;
    }

    if (!remoteMd5 || remoteMd5 !== localMd5) {
      const msg = `MD5 checksum mismatch for "${expectedName}": local ${localMd5} vs. BonnData ${remoteMd5 || "(empty)"}.`;
      resultsByPkgId[pkg.id] = { verified: false, error: msg, remote: null };
      errors.push(msg);
      continue;
    }

    if (!filePid) {
      const msg = `BonnData returned no File-DOI (persistentId) for "${expectedName}".`;
      resultsByPkgId[pkg.id] = { verified: false, error: msg, remote: null };
      errors.push(msg);
      continue;
    }

    resultsByPkgId[pkg.id] = {
      verified: true,
      error: "",
      remote: {
        fileId: df.id ?? null,
        persistentId: filePid,
        doiUrl: normalizeDoiToUrl(filePid),
        downloadUrl: buildBonnDataDirectDownloadUrl(filePid, bonndataBaseUrl),
        filename: df.filename,
        directoryLabel: matched.directoryLabel || expectedDir,
        filesize: remoteSize,
        md5: remoteMd5,
      },
    };
  }

  return {
    allVerified:
      activeDataPackages.length > 0 &&
      errors.length === 0 &&
      activeDataPackages.every((p) => resultsByPkgId[p.id]?.verified),
    resultsByPkgId,
    errors,
  };
}

const escapeXml = (val) =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/**
 * Generates a minimal, strictly CARARE 2.0.6 XSD-conformant XML record from the
 * BagIt package group metadata & verified BonnData File-DOIs when no HERMES form
 * record has been populated yet.
 */
export function buildFallbackCarareXml(
  groupMeta,
  activeDataPackages = [],
  { baggingDate = todayIsoDate() } = {},
) {
  const groupId = sanitizeFilenameSegment(
    groupMeta?.bagGroupIdentifier || groupMeta?.inventoryNumber || "HERMES_RECORD",
    "HERMES_RECORD",
  );
  const title = escapeXml(
    groupMeta?.objectTitle || groupMeta?.inventoryNumber || groupId,
  );
  const source = escapeXml(
    groupMeta?.sourceOrganization ||
      "Bonn Center for Digital Humanities (BCDH), University of Bonn",
  );
  const licence = escapeXml(String(groupMeta?.licence || "").trim());
  const extUrl = normalizeDoiToUrl(groupMeta?.externalIdentifier || "");

  const drBlocks = activeDataPackages.map((pkg, idx) => {
    const drId = sanitizeFilenameSegment(pkg.baseName || `${groupId}_DR_${idx + 1}`);
    const fname = pkg.built?.archive_filename || `${pkg.baseName}.tar.gz`;
    const fileDoi = pkg.remote?.doiUrl || (pkg.remote?.persistentId ? normalizeDoiToUrl(pkg.remote.persistentId) : "");
    const linkVal = escapeXml(fileDoi || extUrl || fname);
    const objVal = escapeXml(fileDoi || fname);
    const desc = escapeXml(
      `${pkg.packageRole || "3D / research data package"} (${fname})${pkg.derivedFrom ? `, derived from ${pkg.derivedFrom}` : ""}.`,
    );
    return [
      "    <digitalResource>",
      "      <recordInformation>",
      `        <id>${escapeXml(drId)}</id>`,
      `        <source lang="en">${source}</source>`,
      "        <creation>",
      `          <date>${escapeXml(baggingDate)}</date>`,
      "        </creation>",
      '        <language lang="en">en</language>',
      "      </recordInformation>",
      "      <appellation>",
      `        <name lang="en" preferred="true">${escapeXml(fname)}</name>`,
      `        <id>${escapeXml(drId)}</id>`,
      "      </appellation>",
      `      <description lang="en" preferred="true">${desc}</description>`,
      "      <type>3D</type>",
      "      <format>application/gzip</format>",
      `      <link>${linkVal}</link>`,
      `      <object>${objVal}</object>`,
      ...(licence
        ? [
            "      <rights>",
            `        <licence lang="en">${licence}</licence>`,
            "      </rights>",
          ]
        : []),
      ...(groupMeta?.objectUri
        ? [`      <isRepresentationOf>${escapeXml(groupMeta.objectUri)}</isRepresentationOf>`]
        : []),
      "    </digitalResource>",
    ].join("\n");
  });

  const contactsBlock =
    groupMeta?.contactName || groupMeta?.contactEmail
      ? [
          "      <contacts>",
          ...(groupMeta?.contactName
            ? [`        <name>${escapeXml(groupMeta.contactName)}</name>`]
            : []),
          ...(groupMeta?.contactEmail
            ? [`        <email>${escapeXml(groupMeta.contactEmail)}</email>`]
            : []),
          "      </contacts>",
        ].join("\n")
      : "";

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<carareWrap xmlns="http://www.carare.eu/carareSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.carare.eu/carareSchema http://www.carare.eu/xmlSchemas/v2.0.6/carare-v2.0.6.xsd">',
    `  <carare id="${escapeXml(`CARARE-${groupId}`)}">`,
    "    <collectionInformation>",
    `      <id>${escapeXml(`COL-${groupId}`)}</id>`,
    `      <title lang="en" preferred="true">${title}</title>`,
    `      <source lang="en">${source}</source>`,
    ...(contactsBlock ? [contactsBlock] : []),
    ...(licence
      ? [
          "      <rights>",
          `        <licence lang="en">${licence}</licence>`,
          "      </rights>",
        ]
      : []),
    '      <language lang="en">en</language>',
    "      <creation>",
    `        <createdOn>${escapeXml(baggingDate)}</createdOn>`,
    "      </creation>",
    "    </collectionInformation>",
    ...drBlocks,
    "  </carare>",
    "</carareWrap>",
    "",
  ].join("\n");
}
