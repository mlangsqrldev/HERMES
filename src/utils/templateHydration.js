/**
 * Safe template hydration helper for HERMES CRUD components.
 * Prevents stale fields, IDs, dates, and relations from leaking
 * when loading templates sequentially without restarting HERMES.
 */

const OBSOLETE_GLOBAL_FIELDS = [
  "recordInformation.country",
  "recordInformation.country#lang",
  "recordInformation.country#authority",
  "recordInformation.language",
  "recordInformation.language#lang",
  "recordInformation.metadataRights",
  "recordInformation.metadataRights#lang",
  "coverage.spatial.locationSet.geopoliticalArea",
  "coverage.spatial.locationSet.geopoliticalArea#lang",
  "spatial.locationSet.geopoliticalArea",
  "spatial.locationSet.geopoliticalArea#lang",
];

/**
 * Deep-clones template data and strips obsolete global fields that must not
 * overwrite current project-level configuration.
 */
export function prepareTemplateData(templateData, stepId = "") {
  const cleanData = JSON.parse(JSON.stringify(templateData || {}));

  for (const field of OBSOLETE_GLOBAL_FIELDS) {
    delete cleanData[field];
  }

  if (stepId === "digitalResource") {
    delete cleanData["language"];
    delete cleanData["language#lang"];

    if (typeof cleanData["format"] === "string") {
      cleanData["format"] = cleanData["format"].trim()
        ? [cleanData["format"].trim()]
        : [];
    } else if (
      cleanData["format"] !== undefined &&
      !Array.isArray(cleanData["format"])
    ) {
      cleanData["format"] = [];
    }
  }

  if (
    stepId === "collectionInformation" &&
    Array.isArray(cleanData["contacts"])
  ) {
    cleanData["contacts"] = cleanData["contacts"].map((c) => ({
      name: c?.name || "",
      role: c?.role || "",
      organization: c?.organization || "",
      email: c?.email || "",
    }));
  }

  if (stepId === "activity") {
    if (cleanData["eventType"] && !cleanData["activityType"]) {
      cleanData["activityType"] = cleanData["eventType"];
    }
    if (cleanData["activityType"] && !cleanData["eventType"]) {
      cleanData["eventType"] = cleanData["activityType"];
    }
  }

  return cleanData;
}

/**
 * Resets the target CRUD component's form state completely before applying
 * the new template payload, ensuring zero leftover values from previous templates.
 */
export function hydrateFormFromTemplate(targetComp, templateData, stepId = "") {
  if (!targetComp || !targetComp.form) return false;

  // 1. Full reset of existing form fields, editing state, and preferredLanguages
  if (typeof targetComp.resetForm === "function") {
    targetComp.resetForm(true);
  } else {
    Object.keys(targetComp.form).forEach((key) => {
      if (Array.isArray(targetComp.form[key])) {
        targetComp.form[key] = [];
      } else {
        targetComp.form[key] = "";
      }
    });
  }

  if ("isEditing" in targetComp) {
    targetComp.isEditing = false;
  }
  if ("editIndex" in targetComp) {
    targetComp.editIndex = null;
  }

  // 2. Apply sanitized template data
  const cleanData = prepareTemplateData(templateData, stepId);
  Object.assign(targetComp.form, cleanData);

  return true;
}
