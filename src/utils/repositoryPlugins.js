/**
 * HERMES Modular Repository Plugin Registry
 *
 * Keeps HERMES Core (CARARE 2.0.6 + DAP + RFC 8493 Standalone BagIt) 100%
 * repository-agnostic while allowing optional, toggleable Repository Connectors
 * (Dataverse / BonnData, Zenodo / InvenioRDM) and institutional drop-in
 * configuration via `hermes.config.json` placed next to HERMES.exe.
 */

export const DATAVERSE_PRESETS = [
  {
    id: "bonndata",
    name: "BonnData (Universität Bonn)",
    shortName: "BonnData",
    baseUrl: "https://bonndata.uni-bonn.de",
    defaultAlias: "bcdh",
    maxApiFileSizeGb: 20,
    recommendedSplitGb: 18,
    requiresRootReadme: true,
    fallbackDataverses: [
      { alias: "bcdh", name: "Bonn Center for Digital Humanities (BCDH)" },
      { alias: "3D", name: "3D" },
    ],
  },
  {
    id: "heidata",
    name: "HeiDATA (Universität Heidelberg)",
    shortName: "HeiDATA",
    baseUrl: "https://heidata.uni-heidelberg.de",
    defaultAlias: "",
    maxApiFileSizeGb: 20,
    recommendedSplitGb: 18,
    requiresRootReadme: false,
    fallbackDataverses: [],
  },
  {
    id: "darus",
    name: "DaRUS (Universität Stuttgart)",
    shortName: "DaRUS",
    baseUrl: "https://darus.uni-stuttgart.de",
    defaultAlias: "",
    maxApiFileSizeGb: 20,
    recommendedSplitGb: 18,
    requiresRootReadme: false,
    fallbackDataverses: [],
  },
  {
    id: "grodata",
    name: "GRO.data (Universität Göttingen)",
    shortName: "GRO.data",
    baseUrl: "https://data.goettingen-research-online.de",
    defaultAlias: "",
    maxApiFileSizeGb: 20,
    recommendedSplitGb: 18,
    requiresRootReadme: false,
    fallbackDataverses: [],
  },
  {
    id: "custom",
    name: "Custom Dataverse Instance",
    shortName: "Dataverse",
    baseUrl: "",
    defaultAlias: "",
    maxApiFileSizeGb: 20,
    recommendedSplitGb: 18,
    requiresRootReadme: false,
    fallbackDataverses: [],
  },
];

export const ZENODO_PRESETS = [
  {
    id: "zenodo",
    name: "Zenodo (zenodo.org)",
    shortName: "Zenodo",
    baseUrl: "https://zenodo.org",
    maxApiFileSizeGb: 50,
    recommendedSplitGb: 45,
    requiresRootReadme: false,
    isSandbox: false,
  },
  {
    id: "zenodo-sandbox",
    name: "Zenodo Sandbox (sandbox.zenodo.org · Test)",
    shortName: "Zenodo Sandbox",
    baseUrl: "https://sandbox.zenodo.org",
    maxApiFileSizeGb: 50,
    recommendedSplitGb: 45,
    requiresRootReadme: false,
    isSandbox: true,
  },
];

/**
 * Resolves the active Dataverse preset configuration from apiCredentials.
 */
export function resolveDataverseConfig(creds = {}) {
  const presetId = String(creds?.dataversePreset || "bonndata").trim().toLowerCase();
  const found =
    DATAVERSE_PRESETS.find((p) => p.id === presetId) || DATAVERSE_PRESETS[0];
  if (found.id === "custom") {
    const customUrl = String(creds?.dataverseCustomUrl || "")
      .trim()
      .replace(/\/+$/, "");
    return {
      ...found,
      baseUrl: customUrl || "https://bonndata.uni-bonn.de",
    };
  }
  return { ...found };
}

/**
 * Resolves the active Zenodo preset configuration (production vs. sandbox).
 */
export function resolveZenodoConfig(creds = {}) {
  const envId = String(creds?.zenodoEnvironment || "zenodo").trim().toLowerCase();
  const found =
    ZENODO_PRESETS.find((p) => p.id === envId) || ZENODO_PRESETS[0];
  return { ...found };
}

/**
 * Returns the list of currently enabled Repository Plugins for the Publishing Cockpit.
 * When empty, HERMES operates purely in neutral RFC 8493 Standalone BagIt mode.
 */
export function getEnabledRepositoryPlugins(creds = {}) {
  const list = [];
  if (creds?.bonnDataExportEnabled) {
    const dv = resolveDataverseConfig(creds);
    list.push({
      id: "dataverse",
      icon: "🏛️",
      label: dv.shortName,
      fullName: dv.name,
      baseUrl: dv.baseUrl,
      maxApiFileSizeGb: dv.maxApiFileSizeGb,
      recommendedSplitGb: dv.recommendedSplitGb,
      requiresRootReadme: dv.requiresRootReadme,
      config: dv,
    });
  }
  if (creds?.zenodoExportEnabled) {
    const zen = resolveZenodoConfig(creds);
    list.push({
      id: "zenodo",
      icon: "🌐",
      label: zen.shortName,
      fullName: zen.name,
      baseUrl: zen.baseUrl,
      maxApiFileSizeGb: zen.maxApiFileSizeGb,
      recommendedSplitGb: zen.recommendedSplitGb,
      requiresRootReadme: false,
      config: zen,
    });
  }
  return list;
}

/**
 * Merges an optional institutional `hermes.config.json` (placed next to HERMES.exe)
 * into apiCredentials. Respects user overrides unless `force: true` is set or no
 * user credentials were saved yet.
 */
export function parseExternalHermesConfig(rawJson) {
  if (!rawJson || typeof rawJson !== "string") return null;
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object") return null;
    const patch = {};
    const plugins = Array.isArray(parsed.enabledPlugins)
      ? parsed.enabledPlugins.map((p) => String(p).toLowerCase())
      : null;

    if (plugins) {
      patch.bonnDataExportEnabled =
        plugins.includes("dataverse") || plugins.includes("bonndata");
      patch.zenodoExportEnabled = plugins.includes("zenodo");
    }
    if (typeof parsed.bonnDataExportEnabled === "boolean") {
      patch.bonnDataExportEnabled = parsed.bonnDataExportEnabled;
    }
    if (typeof parsed.zenodoExportEnabled === "boolean") {
      patch.zenodoExportEnabled = parsed.zenodoExportEnabled;
    }
    if (typeof parsed.dataversePreset === "string" && parsed.dataversePreset.trim()) {
      patch.dataversePreset = parsed.dataversePreset.trim().toLowerCase();
    }
    if (typeof parsed.dataverseCustomUrl === "string" && parsed.dataverseCustomUrl.trim()) {
      patch.dataverseCustomUrl = parsed.dataverseCustomUrl.trim().replace(/\/+$/, "");
    }
    if (typeof parsed.zenodoEnvironment === "string" && parsed.zenodoEnvironment.trim()) {
      patch.zenodoEnvironment = parsed.zenodoEnvironment.trim().toLowerCase();
    }
    return {
      force: Boolean(parsed.force),
      patch,
    };
  } catch {
    return null;
  }
}
