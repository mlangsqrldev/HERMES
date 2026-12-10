import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import {
  recentSpatialLocations,
  recordRecentSpatialLocation,
  recentPlaces,
  recordRecentPlace,
} from "../src/utils/sharedState.js";

const rootDir = path.resolve(process.cwd());

describe("HERMES v1.37.1 fixes & regressions", () => {
  beforeEach(() => {
    recentSpatialLocations.value = [];
    recentPlaces.value = [];
  });

  it("uses SemVer 1.37.x versioning for HERMES_VERSION", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
  });

  it("retains only the last 3 used spatial locations (most recent first, deduplicated)", () => {
    recordRecentSpatialLocation({ "locationSet.namedLocation": "Bonn", "locationSet.address.country": "DE" });
    recordRecentSpatialLocation({ "locationSet.namedLocation": "Ostia Antica", "locationSet.address.country": "IT" });
    recordRecentSpatialLocation({ "locationSet.namedLocation": "Metaponto", "locationSet.address.country": "IT" });
    recordRecentSpatialLocation({ "locationSet.namedLocation": "Pompeji", "locationSet.address.country": "IT" });

    expect(recentSpatialLocations.value).toHaveLength(3);
    expect(recentSpatialLocations.value.map((x) => x["locationSet.namedLocation"])).toEqual([
      "Pompeji",
      "Metaponto",
      "Ostia Antica",
    ]);

    // Re-selecting an existing place promotes it to the top without duplicating
    recordRecentSpatialLocation({ "locationSet.namedLocation": "Ostia Antica", "locationSet.address.country": "IT" });
    expect(recentSpatialLocations.value).toHaveLength(3);
    expect(recentSpatialLocations.value[0]["locationSet.namedLocation"]).toBe("Ostia Antica");
  });

  it("retains only the last 3 used PlaceAutocomplete entries per mode (ancient vs modern)", () => {
    ["Ostia", "Metapontum", "Pompeii", "Athenae"].forEach((name, idx) => {
      recordRecentPlace({ id: `a${idx}`, name, uri: `https://pleiades.stoa.org/places/${100 + idx}` }, "ancient");
    });
    ["Bonn", "Rom", "Neapel", "Athen"].forEach((name, idx) => {
      recordRecentPlace({ id: `m${idx}`, name, uri: `https://www.geonames.org/${200 + idx}` }, "modern");
    });

    const ancient = recentPlaces.value.filter((p) => p.mode === "ancient");
    const modern = recentPlaces.value.filter((p) => p.mode === "modern");
    expect(ancient.map((p) => p.name)).toEqual(["Athenae", "Pompeii", "Metapontum"]);
    expect(modern.map((p) => p.name)).toEqual(["Athen", "Neapel", "Rom"]);
  });

  it("verifies v1.37.1 UI & form fixes in Vue components", () => {
    const drCrud = fs.readFileSync(path.join(rootDir, "src/output_components/DigitalResourceCrud.vue"), "utf8");
    expect(drCrud).toContain("showInlinePubStmtForm");
    expect(drCrud).not.toContain('v-model="form[\'link\']"\n            required');

    const meta3d = fs.readFileSync(path.join(rootDir, "src/components/DigitalResource3DMetadata.vue"), "utf8");
    expect(meta3d).not.toContain('@click="const val');
    expect(meta3d).toContain("toggleScalingPreset");
    expect(meta3d).toContain("onFormatSearchInput");

    const actCrud = fs.readFileSync(path.join(rootDir, "src/output_components/ActivityCrud.vue"), "utf8");
    expect(actCrud).not.toContain("vocabs.bcdh.uni-bonn.de/hector/\"");

    const consists3d = fs.readFileSync(path.join(rootDir, "src/components/ActivityConsistsOf3D.vue"), "utf8");
    expect(consists3d).toContain('mode="select"');
    expect(consists3d).toContain(':locale="currentLocale"');

    const eqModal = fs.readFileSync(path.join(rootDir, "src/components/EquipmentPickerModal.vue"), "utf8");
    expect(eqModal).toContain("confirmMultiSelect");
    expect(eqModal).toContain("filterManufacturer");
    expect(eqModal).toContain('id: "geodesy"');
  });
});
