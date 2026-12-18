import { describe, it, expect } from "vitest";
import { mapLicence, resolveSingleSourceDataLicence, buildBonnDataJson } from "../src/utils/bonndataExporter.js";
import { inferDefaultPackagePlan, buildFallbackCarareXml } from "../src/utils/bagitMultiPackage.js";
import { DAP_DIMENSIONS } from "../src/utils/dapDimensions.js";

describe("HERMES v1.38.2 Single-Source Licence, No Silent Defaults & Unified DAP 1-5", () => {
  it("never silently injects CC BY 4.0 in mapLicence or buildBonnDataJson when licence is missing", () => {
    expect(mapLicence("")).toBeNull();
    expect(mapLicence("unknown-proprietary")).toBeNull();
    expect(mapLicence("CC BY 4.0")?.name).toBe("CC BY 4.0");

    const res = resolveSingleSourceDataLicence({ collectionForm: {}, globalRights: {}, digitalItems: [] });
    expect(res.licenseObj).toBeNull();
    expect(res.missingLicence).toBe(true);
    expect(res.warning).toMatch(/No dataset license/i);

    const payload = buildBonnDataJson({
      collectionForm: { title: [{ _value: "Test", "title#lang": "en" }] },
      globalRights: {},
    });
    expect(payload.datasetVersion.license).toBeUndefined();
  });

  it("warns when export license override diverges from template/project license", () => {
    const res = resolveSingleSourceDataLicence({
      collectionForm: { "rights.licence": "https://creativecommons.org/licenses/by/4.0/" },
      licenseOverride: "CC BY-SA 4.0",
    });
    expect(res.overrideDiffersFromTemplate).toBe(true);
    expect(res.warning).toMatch(/differs from template\/project license/i);
  });

  it("never silently injects CC BY-SA 4.0 in bagitMultiPackage when licence is missing", () => {
    const { groupMeta } = inferDefaultPackagePlan({
      collectionForm: {},
      heritageItems: [],
      digitalItems: [],
      activityItems: [],
      globalRights: {},
    });
    expect(groupMeta.licence).toBe("");
    expect(groupMeta.missingLicence).toBe(true);

    const xml = buildFallbackCarareXml(groupMeta, []);
    expect(xml).not.toContain("by-sa/4.0");
  });

  it("exports canonical 5-dimension DAP_DIMENSIONS shared across Form, XML & Reports", () => {
    expect(DAP_DIMENSIONS.map((d) => d.id)).toEqual(["DAP-1", "DAP-2", "DAP-3", "DAP-4", "DAP-5"]);
    expect(DAP_DIMENSIONS[1].titleEn).toBe("Dimension 2 of 5: Acquisition Process and Coverage");
    expect(DAP_DIMENSIONS[4].titleEn).toBe("Dimension 5 of 5: Representation Balance");
  });
});
