import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  CC_LICENCES,
  resolveLicenceUri,
  getLicenceShortCode,
  isPublicDomainMark,
  getMatchingReproductionRights,
} from "../src/utils/sharedState.js";

describe("HERMES v1.38.1 Rights & Public Domain Mark Separation Fixes", () => {
  it("includes Public Domain Mark 1.0 (PDM 1.0) in CC_LICENCES and resolves aliases", () => {
    const pdm = CC_LICENCES.find((l) => l.code === "PDM 1.0");
    expect(pdm).toBeTruthy();
    expect(resolveLicenceUri("Public Domain Mark 1.0", "en")).toBe(
      "https://creativecommons.org/publicdomain/mark/1.0/deed.en",
    );
    expect(resolveLicenceUri("https://creativecommons.org/publicdomain/mark/1.0/", "de")).toBe(
      "https://creativecommons.org/publicdomain/mark/1.0/deed.de",
    );
    expect(getLicenceShortCode("https://creativecommons.org/publicdomain/mark/1.0/")).toBe(
      "Public Domain Mark 1.0",
    );
    expect(isPublicDomainMark("https://creativecommons.org/publicdomain/mark/1.0/")).toBe(true);
    expect(isPublicDomainMark("https://creativecommons.org/licenses/by/4.0/")).toBe(false);
  });

  it("generates legally consistent reproductionRights texts (no ShareAlike or research-only on CC BY 4.0)", () => {
    const ccbyDe = getMatchingReproductionRights("CC BY 4.0", "de");
    const ccbyEn = getMatchingReproductionRights("CC BY 4.0", "en");
    expect(ccbyDe).not.toMatch(/gleichen Bedingungen|Wissenschaft und Forschung/i);
    expect(ccbyEn).not.toMatch(/ShareAlike|science and research/i);
    expect(ccbyDe).toMatch(/Namensnennung/);
    expect(ccbyEn).toMatch(/attribution/i);

    const ccbysaDe = getMatchingReproductionRights("CC BY-SA 4.0", "de");
    expect(ccbysaDe).toMatch(/gleichen Bedingungen/);

    const pdmEn = getMatchingReproductionRights("PDM 1.0", "en");
    expect(pdmEn).toMatch(/Public Domain Mark 1\.0/);
  });

  it("never falls back from Heritage Asset license to 3D digital resource license in App.vue or RightsSettingsModal.vue", () => {
    const root = path.resolve(process.cwd());
    const appSrc = fs.readFileSync(path.join(root, "src/App.vue"), "utf8");
    const modalSrc = fs.readFileSync(path.join(root, "src/components/RightsSettingsModal.vue"), "utf8");
    const haSrc = fs.readFileSync(
      path.join(root, "src/output_components/HeritageAssetIdentificationCrud.vue"),
      "utf8",
    );
    expect(appSrc).not.toMatch(/rightsObj\.haLicence\s*\|\|\s*rightsObj\.licence/);
    expect(appSrc).not.toMatch(/globalRights\.haLicence\s*\|\|\s*globalRights\.licence/);
    expect(haSrc).not.toMatch(/globalRights\.haLicence\s*\|\|\s*globalRights\.licence/);
    expect(modalSrc).toMatch(/isPublicDomainMark\(target\["rights\.licence"\]\)/);
  });
});
