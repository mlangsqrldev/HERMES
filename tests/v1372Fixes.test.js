import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import { normalizeDecimalInput } from "../src/utils/numberUtils.js";
import {
  resolveRoleToVocabulary,
  parseRoleDisplay,
  searchRoleVocabularyLocal,
  getRolesForMode,
} from "../src/utils/roleVocabulary.js";

const rootDir = path.resolve(process.cwd());

describe("HERMES v1.37.2 fixes & regressions", () => {
  it("uses SemVer 1.37.x for HERMES_VERSION", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
  });

  it("normalizes decimal inputs (converts German comma to dot, strips extra dots/letters)", () => {
    expect(normalizeDecimalInput("46,2")).toBe("46.2");
    expect(normalizeDecimalInput("46.2")).toBe("46.2");
    expect(normalizeDecimalInput("12,34,56")).toBe("12.3456");
    expect(normalizeDecimalInput("abc 41,748871")).toBe("41.748871");
    expect(normalizeDecimalInput("-12,2885", { allowNegative: true })).toBe("-12.2885");
    expect(normalizeDecimalInput("-12,2885", { allowNegative: false })).toBe("12.2885");
  });

  it("resolves and parses controlled vocabulary roles (MARC, CRediT, AAT)", () => {
    const resolved = resolveRoleToVocabulary("Kurator", "de");
    expect(resolved).toBe("Kurator (http://id.loc.gov/vocabulary/relators/cur)");
    expect(parseRoleDisplay(resolved)).toEqual({
      label: "Kurator",
      uri: "http://id.loc.gov/vocabulary/relators/cur",
      scheme: "MARC",
      raw: resolved,
    });

    const qa = resolveRoleToVocabulary("Qualitätssicherung", "de");
    expect(parseRoleDisplay(qa).scheme).toBe("CRediT");

    expect(getRolesForMode("activity").length).toBeGreaterThanOrEqual(8);
    expect(getRolesForMode("contact").length).toBeGreaterThanOrEqual(5);
    expect(getRolesForMode("historical").length).toBeGreaterThanOrEqual(7);
    expect(searchRoleVocabularyLocal("vermess", "activity").some((r) => r.id === "srv")).toBe(true);
  });

  it("verifies scaling multi-select (non-HECTOR), protected FormatDetails per DR, and Live XML entity targeting", () => {
    const meta3d = fs.readFileSync(path.join(rootDir, "src/components/DigitalResource3DMetadata.vue"), "utf8");
    expect(meta3d).not.toContain("Skalierung (HECTOR)");
    expect(meta3d).toContain("scalingSelections");
    expect(meta3d).toContain("isFormatDetailsManual");
    expect(meta3d).toContain("onFileSizeInput");
    expect(meta3d).toContain("buildGeneratedFormatDetails");

    const drCrud = fs.readFileSync(path.join(rootDir, "src/output_components/DigitalResourceCrud.vue"), "utf8");
    expect(drCrud).toContain(':key="editIndex !== null ? `dr-${editIndex}` : \'dr-new\'"');

    const liveXml = fs.readFileSync(path.join(rootDir, "src/components/LiveXmlPreview.vue"), "utf8");
    expect(liveXml).toContain("entityId = \"\"");
    expect(liveXml).toContain("entityIndex = null");

    const personList = fs.readFileSync(path.join(rootDir, "src/components/PersonAssignmentList.vue"), "utf8");
    expect(personList).toContain("roleVocabulary.js");
    expect(personList).toContain("onRoleVocabSearch");
  });
});
