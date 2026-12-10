import { describe, it, expect } from "vitest";
import {
  inferDefaultPackagePlan,
  buildDataPackageBagInfo,
  buildCentralPackageBagInfo,
  buildFetchTxt,
  buildCentralReadmeTxt,
  buildProvenanceConfigForPackage,
  verifyBonnDataFilesAgainstLocal,
  normalizeDoiToPid,
  normalizeDoiToUrl,
  formatPayloadOxum,
  formatBagSize,
  buildFallbackCarareXml,
} from "../src/utils/bagitMultiPackage.js";

describe("RFC 8493 Multi-Package 3D BagIt (.tar.gz) helpers", () => {
  const sampleExportData = {
    collectionForm: {
      title: [{ _value: "Nikarete Statue (SK 740)" }],
      "recordInformation.source":
        "Staatliche Museen zu Berlin. Antikensammlung / BCDH, Universitaet Bonn",
      contacts: [
        {
          name: "Ana Valentina Salcedo Paparoni",
          email: "digitaledienste@smb.spk-berlin.de",
        },
      ],
      "rights.licence": "https://creativecommons.org/licenses/by-sa/4.0/",
    },
    heritageItems: [
      {
        "appellation.id": "SK_740",
        "appellation.name": [{ _value: "Nikarete", preferred: true }],
        "repositoryLocation.inventoryNumber": "SK 740",
        isShownAt: "https://id.smb.museum/object/699203",
      },
    ],
    digitalItems: [
      { "appellation.id": "DR_HP", "appellation.name": "High-Poly Master" },
      { "appellation.id": "DR_LP", "appellation.name": "Low-Poly Derivative" },
      { "appellation.id": "DR_GLB", "appellation.name": "Game-Ready GLB" },
      { "appellation.id": "DR_IMG", "appellation.name": "Texture Image Dataset" },
    ],
    activityItems: [
      {
        consistsOf: [
          {
            dapId: "DAP-3",
            hadSpecificPurpose: "Hole filling and minor mesh reconstruction",
          },
        ],
      },
    ],
  };

  it("infers the 5-package plan, simulated geometry flag, and linked digital resources", () => {
    const plan = inferDefaultPackagePlan(sampleExportData);
    expect(plan.groupMeta.inventoryNumber).toBe("SK 740");
    expect(plan.groupMeta.objectUri).toBe("https://id.smb.museum/object/699203");
    expect(plan.groupMeta.bagGroupIdentifier).toBe("SK740_Nikarete");
    expect(plan.groupMeta.centralPackageBaseName).toBe("CARARE_SK740_Nikarete_BagIt");
    expect(plan.groupMeta.containsSimulatedGeometry).toBe(true);
    expect(plan.dataPackages).toHaveLength(4);
    expect(plan.dataPackages.map((p) => p.linkedDigitalResourceId)).toEqual([
      "DR_HP",
      "DR_LP",
      "DR_GLB",
      "DR_IMG",
    ]);
    expect(plan.dataPackages[1].derivedFrom).toBe("SK_740_Nikarete_HP");
    expect(plan.dataPackages[3].repoFolder).toBe("02_Texture_Images");
  });

  it("normalizes DOIs cleanly between PID and HTTPS URL formats", () => {
    expect(normalizeDoiToPid("https://doi.org/10.60507/FK2/MHT0HM")).toBe(
      "doi:10.60507/FK2/MHT0HM",
    );
    expect(normalizeDoiToPid("10.60507/FK2/MHT0HM")).toBe(
      "doi:10.60507/FK2/MHT0HM",
    );
    expect(normalizeDoiToUrl("doi:10.60507/FK2/MHT0HM")).toBe(
      "https://doi.org/10.60507/FK2/MHT0HM",
    );
  });

  it("generates RFC 8493 bag-info.txt for data packages and central package", () => {
    const plan = inferDefaultPackagePlan(sampleExportData);
    plan.groupMeta.externalIdentifier = "https://doi.org/10.60507/FK2/MHT0HM";
    plan.groupMeta.organizationAddress = "Geschwister-Scholl-Strasse 6, 10117 Berlin, Germany";

    const lpInfo = buildDataPackageBagInfo(plan.dataPackages[1], plan.groupMeta, {
      bagIndex: 3,
      totalBags: 5,
      baggingDate: "2026-12-09",
      payloadBytes: 42517644,
      payloadFileCount: 5,
    });
    expect(lpInfo).toContain("External-Identifier: doi:10.60507/FK2/MHT0HM");
    expect(lpInfo).toContain("Bag-Group-Identifier: SK740_Nikarete");
    expect(lpInfo).toContain("Bag-Count: 3 of 5");
    expect(lpInfo).toContain("Payload-Oxum: 42517644.5");
    expect(lpInfo).toContain("Package-Role: low-poly derivative");
    expect(lpInfo).toContain("Derived-From: SK_740_Nikarete_HP");
    expect(lpInfo).toContain("Documentation-Package: CARARE_SK740_Nikarete_BagIt.tar.gz");

    const centralInfo = buildCentralPackageBagInfo(
      plan.groupMeta,
      plan.dataPackages,
      { mode: "repository", baggingDate: "2026-12-09" },
    );
    expect(centralInfo).toContain("Bag-Count: 1 of 5");
    expect(centralInfo).toContain("Package-Role: documentation");
    expect(centralInfo).toContain("Organization-Address: Geschwister-Scholl-Strasse 6, 10117 Berlin, Germany");
    expect(centralInfo).toContain("Group-Member: SK_740_Nikarete_LP.tar.gz (low-poly derivative, derived from SK_740_Nikarete_HP)");
    expect(centralInfo).toContain("Metadata-Standard: CARARE 2.0.6");
    expect(centralInfo).not.toContain("Derived-From:");
    expect(centralInfo).not.toContain("Documentation-Package:");
  });

  it("builds valid fetch.txt and strictly halts on MD5 or size mismatch during BonnData verification", () => {
    const plan = inferDefaultPackagePlan(sampleExportData);
    const lp = plan.dataPackages[1];
    lp.built = {
      archive_filename: "SK_740_Nikarete_LP.tar.gz",
      archive_size_bytes: 17538220,
      archive_md5: "7a0ccd3e4279802087d51d284d631a57",
      archive_sha256: "8676baf397c01ba2f07df8320192eddaff35d8b38913128dbec20ffabc401e9c",
    };

    // Passing verification
    const okRes = verifyBonnDataFilesAgainstLocal([lp], [
      {
        directoryLabel: "01_3D_Models",
        dataFile: {
          id: 99,
          filename: "SK_740_Nikarete_LP.tar.gz",
          persistentId: "doi:10.60507/FK2/MHT0HM/QIPWZC",
          filesize: 17538220,
          md5: "7a0ccd3e4279802087d51d284d631a57",
        },
      },
    ]);
    expect(okRes.allVerified).toBe(true);
    lp.remote = okRes.resultsByPkgId[lp.id].remote;

    const fetchTxt = buildFetchTxt([lp]);
    expect(fetchTxt).toBe(
      "https://bonndata.uni-bonn.de/api/access/datafile/:persistentId?persistentId=doi:10.60507/FK2/MHT0HM/QIPWZC 17538220 data/01_3D_Models/SK_740_Nikarete_LP.tar.gz\n",
    );

    // Mismatched MD5 must fail hard
    const badMd5 = verifyBonnDataFilesAgainstLocal([lp], [
      {
        directoryLabel: "01_3D_Models",
        dataFile: {
          filename: "SK_740_Nikarete_LP.tar.gz",
          persistentId: "doi:10.60507/FK2/MHT0HM/QIPWZC",
          filesize: 17538220,
          md5: "deadbeef000000000000000000000000",
        },
      },
    ]);
    expect(badMd5.allVerified).toBe(false);
    expect(badMd5.errors[0]).toMatch(/MD5 checksum mismatch/i);

    // Mismatched size must fail hard
    const badSize = verifyBonnDataFilesAgainstLocal([lp], [
      {
        directoryLabel: "01_3D_Models",
        dataFile: {
          filename: "SK_740_Nikarete_LP.tar.gz",
          persistentId: "doi:10.60507/FK2/MHT0HM/QIPWZC",
          filesize: 999,
          md5: "7a0ccd3e4279802087d51d284d631a57",
        },
      },
    ]);
    expect(badSize.allVerified).toBe(false);
    expect(badSize.errors[0]).toMatch(/Size mismatch/i);
  });

  it("generates embedded OBJ/PLY/GLB provenance config and omits dataset DOI in standalone mode", () => {
    const plan = inferDefaultPackagePlan(sampleExportData);
    plan.groupMeta.externalIdentifier = "LOCAL-CAMPAIGN-2026";
    const provOffline = buildProvenanceConfigForPackage(
      plan.dataPackages[2],
      plan.groupMeta,
    );
    expect(provOffline.enabled).toBe(true);
    expect(provOffline.obj_header_lines.some((l) => l.startsWith("# dataset:"))).toBe(false);
    expect(provOffline.glb_extras.dataset).toBeUndefined();
    expect(provOffline.glb_extras.simulatedGeometry).toBe(true);

    // With Dataset DOI
    plan.groupMeta.externalIdentifier = "doi:10.60507/FK2/MHT0HM";
    const provRepo = buildProvenanceConfigForPackage(
      plan.dataPackages[2],
      plan.groupMeta,
    );
    expect(provRepo.obj_header_lines).toContain(
      "# dataset: https://doi.org/10.60507/FK2/MHT0HM",
    );
    expect(provRepo.glb_extras.dataset).toBe("https://doi.org/10.60507/FK2/MHT0HM");

    const readme = buildCentralReadmeTxt(plan.groupMeta, plan.dataPackages, {
      xmlFilename: "20261209_CARARE_SK740_v1.xml",
      mode: "repository",
    });
    expect(readme).toContain("1 of 5  CARARE_SK740_Nikarete_BagIt.tar.gz");
    expect(readme).toContain("https://doi.org/10.60507/FK2/MHT0HM");
    expect(formatPayloadOxum(1024, 3)).toBe("1024.3");
    expect(formatBagSize(2 * 1024 ** 3)).toBe("2.00 GB");

    const fallbackXml = buildFallbackCarareXml(plan.groupMeta, [plan.dataPackages[0]], {
      baggingDate: "2026-12-09",
    });
    expect(fallbackXml).toContain('<carareWrap xmlns="http://www.carare.eu/carareSchema"');
    expect(fallbackXml).toContain("<collectionInformation>");
    expect(fallbackXml).toContain("<digitalResource>");
    expect(fallbackXml).toContain("<isRepresentationOf>https://id.smb.museum/object/699203</isRepresentationOf>");
  });
});
