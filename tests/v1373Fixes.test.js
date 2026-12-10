import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  HERMES_VERSION,
  buildDigitalResourceDoiPlan,
} from "../src/utils/bagitMultiPackage.js";

const rootDir = path.resolve(process.cwd());

describe("HERMES v1.37.3 fixes & BonnData large-archive workflow", () => {
  it("uses SemVer 1.37.x for HERMES_VERSION", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
  });

  it("maps 1:1 package to <link>/<object> and multi-part split packages to Dataset-DOI + repeatable <hasPart>", () => {
    const plan = buildDigitalResourceDoiPlan(
      [
        {
          digitalResourceId: "DR-OSTIA-SYN-GEODETIC-2023",
          fileDoiUrl: "https://doi.org/10.60507/FK2/7BXA4G/GEO111",
        },
        {
          digitalResourceId: "DR-OSTIA-SYN-PHOTO-RAW-2023",
          fileDoiUrl: "https://doi.org/10.60507/FK2/7BXA4G/IMG001",
        },
        {
          digitalResourceId: "DR-OSTIA-SYN-PHOTO-RAW-2023",
          fileDoiUrl: "https://doi.org/10.60507/FK2/7BXA4G/IMG002",
        },
        {
          digitalResourceId: "DR-OSTIA-SYN-PHOTO-RAW-2023",
          fileDoiUrl: "https://doi.org/10.60507/FK2/7BXA4G/IMG003",
        },
      ],
      "https://doi.org/10.60507/FK2/7BXA4G",
    );

    const geo = plan.find((p) => p.digitalResourceId === "DR-OSTIA-SYN-GEODETIC-2023");
    expect(geo).toEqual({
      digitalResourceId: "DR-OSTIA-SYN-GEODETIC-2023",
      isMultiPart: false,
      link: "https://doi.org/10.60507/FK2/7BXA4G/GEO111",
      object: "https://doi.org/10.60507/FK2/7BXA4G/GEO111",
      hasPart: [],
    });

    const photo = plan.find((p) => p.digitalResourceId === "DR-OSTIA-SYN-PHOTO-RAW-2023");
    expect(photo).toEqual({
      digitalResourceId: "DR-OSTIA-SYN-PHOTO-RAW-2023",
      isMultiPart: true,
      link: "https://doi.org/10.60507/FK2/7BXA4G",
      object: "https://doi.org/10.60507/FK2/7BXA4G",
      hasPart: [
        "https://doi.org/10.60507/FK2/7BXA4G/IMG001",
        "https://doi.org/10.60507/FK2/7BXA4G/IMG002",
        "https://doi.org/10.60507/FK2/7BXA4G/IMG003",
      ],
    });
  });

  it("verifies v1.37.3 fixes across Vue components", () => {
    const meta3d = fs.readFileSync(path.join(rootDir, "src/components/DigitalResource3DMetadata.vue"), "utf8");
    expect(meta3d).toContain("Punktwolke_Anzahl");
    expect(meta3d).toContain("Point_Cloud_Count");

    const drCrud = fs.readFileSync(path.join(rootDir, "src/output_components/DigitalResourceCrud.vue"), "utf8");
    expect(drCrud).not.toContain('required\n                      v-model="form[\'appellation.id\']"');

    const bagModal = fs.readFileSync(path.join(rootDir, "src/components/BagItMultiPackageModal.vue"), "utf8");
    expect(bagModal).toContain("BONNDATA_API_MAX_BYTES");
    expect(bagModal).toContain("splitOversizedPackage");
    expect(bagModal).toContain("pickExistingTarGz");
    expect(bagModal).toContain("upload_text_file_to_bonndata");
    expect(bagModal).toContain("recordInformation.id");
  });
});
