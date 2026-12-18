import { describe, it, expect } from "vitest";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import { apiCredentials } from "../src/utils/sharedState.js";
import {
  DATAVERSE_PRESETS,
  ZENODO_PRESETS,
  resolveDataverseConfig,
  resolveZenodoConfig,
  getEnabledRepositoryPlugins,
  parseExternalHermesConfig,
} from "../src/utils/repositoryPlugins.js";
import {
  buildZenodoMetadataPayload,
  buildZenodoFileDownloadUrl,
  verifyZenodoFilesAgainstLocal,
  mapZenodoLicenseId,
} from "../src/utils/zenodoExporter.js";

describe("HERMES v1.38.0 Modular Repository Plugin Architecture (Dataverse/BonnData + Zenodo + Standalone)", () => {
  it("sets HERMES_VERSION to 1.38.x and defaults all repository plugins to OFF (100% neutral core)", () => {
    expect(HERMES_VERSION).toMatch(/^1\.38\.\d+$/);
    expect(apiCredentials.bonnDataExportEnabled).toBe(false);
    expect(apiCredentials.zenodoExportEnabled).toBe(false);
    expect(getEnabledRepositoryPlugins(apiCredentials)).toEqual([]);
  });

  it("resolves Dataverse presets (BonnData, HeiDATA, DaRUS, GRO.data, Custom URL) and Zenodo environments", () => {
    expect(DATAVERSE_PRESETS.length).toBeGreaterThanOrEqual(5);
    expect(ZENODO_PRESETS.length).toBe(2);

    expect(resolveDataverseConfig({ dataversePreset: "heidata" }).baseUrl).toBe(
      "https://heidata.uni-heidelberg.de",
    );
    expect(
      resolveDataverseConfig({
        dataversePreset: "custom",
        dataverseCustomUrl: "https://my-dv.uni.edu/",
      }).baseUrl,
    ).toBe("https://my-dv.uni.edu");

    expect(resolveZenodoConfig({ zenodoEnvironment: "zenodo-sandbox" }).baseUrl).toBe(
      "https://sandbox.zenodo.org",
    );

    const enabledBoth = getEnabledRepositoryPlugins({
      bonnDataExportEnabled: true,
      dataversePreset: "bonndata",
      zenodoExportEnabled: true,
      zenodoEnvironment: "zenodo",
    });
    expect(enabledBoth.map((p) => p.id)).toEqual(["dataverse", "zenodo"]);
  });

  it("parses institutional drop-in hermes.config.json cleanly", () => {
    const parsed = parseExternalHermesConfig(
      JSON.stringify({
        enabledPlugins: ["dataverse", "zenodo"],
        dataversePreset: "darus",
        zenodoEnvironment: "zenodo-sandbox",
        force: true,
      }),
    );
    expect(parsed.force).toBe(true);
    expect(parsed.patch).toEqual({
      bonnDataExportEnabled: true,
      zenodoExportEnabled: true,
      dataversePreset: "darus",
      zenodoEnvironment: "zenodo-sandbox",
    });
    expect(parseExternalHermesConfig("not-json")).toBeNull();
  });

  it("builds valid Zenodo Deposition API v1 metadata with strict language, ORCID creators, ProjectLeader contributors, HostingInstitution, HTML BagIt list, and MD5 verification", () => {
    expect(mapZenodoLicenseId("CC BY-NC-SA 4.0")).toBe("cc-by-nc-sa-4.0");
    expect(mapZenodoLicenseId("https://creativecommons.org/publicdomain/zero/1.0/")).toBe("cc0-1.0");

    const { metadata } = buildZenodoMetadataPayload({
      collectionForm: {
        title: [
          { _value: "3D Scan der Synagoge", "title#lang": "de" },
          { _value: "3D Documentation of the Synagogue of Ostia Antica", "title#lang": "en" },
        ],
        statement: [
          { _value: "Deutsche Beschreibung", "statement#lang": "de" },
          { _value: "English scholarly overview.", "statement#lang": "en" },
        ],
        contacts: [
          { name: "Parco Archeologico di Ostia Antica", email: "pa-oant@beniculturali.it" },
        ],
        "rights.copyrightCreditLine": "su concessione del Parco archeologico di Ostia antica",
      },
      heritageItems: [
        {
          "appellation.name": [{ _value: "Synagogue of Ostia", "appellation.name#lang": "en" }],
          references: [
            {
              "appellation.name": "Pathé – Lang – Feist 2026",
              "appellation.id": "10.14627/vdvmagazin-2026-5-3",
              relationType: "IsSupplementTo",
            },
          ],
        },
      ],
      activityItems: [
        {
          actors: [
            {
              name: "Matthias Lang",
              organization: "BCDH, University of Bonn",
              id: "https://orcid.org/0000-0003-3047-2722",
              roles: ["Vermessung"],
            },
            {
              name: "Jan Rüggemeier",
              organization: "Faculty of Protestant Theology, University of Bonn",
              roles: ["Projektleitung"],
            },
          ],
        },
      ],
      metadataLanguage: "en",
      licenseOverride: "CC BY-NC-SA 4.0",
      bagPackages: [
        { filename: "DR-MESH.tar.gz", role: "Combined TLS + SfM 3D surface mesh" },
      ],
      communitySlug: "bcdh",
      hermesVersion: HERMES_VERSION,
    });

    expect(metadata.title).toBe("3D Documentation of the Synagogue of Ostia Antica");
    expect(metadata.upload_type).toBe("dataset");
    expect(metadata.license).toBe("cc-by-nc-sa-4.0");
    expect(metadata.language).toBe("eng");
    expect(metadata.description).toContain("English scholarly overview.");
    expect(metadata.description).not.toContain("Deutsche Beschreibung");
    expect(metadata.description).toContain("<code>DR-MESH.tar.gz</code>");
    expect(metadata.description).toContain("su concessione del Parco archeologico di Ostia antica");
    expect(metadata.creators).toEqual([
      {
        name: "Lang, Matthias",
        affiliation: "BCDH, University of Bonn",
        orcid: "0000-0003-3047-2722",
      },
    ]);
    expect(
      metadata.contributors.some(
        (c) => c.name === "Rüggemeier, Jan" && c.type === "ProjectLeader",
      ),
    ).toBe(true);
    expect(
      metadata.contributors.some(
        (c) => c.name === "Parco Archeologico di Ostia Antica" && c.type === "HostingInstitution",
      ),
    ).toBe(true);
    expect(metadata.related_identifiers).toEqual([
      {
        identifier: "10.14627/vdvmagazin-2026-5-3",
        relation: "isSupplementTo",
        scheme: "doi",
      },
    ]);
    expect(metadata.communities).toEqual([{ identifier: "bcdh" }]);

    // Fetch URL & MD5 verification helper
    expect(buildZenodoFileDownloadUrl("https://zenodo.org", "1234567", "DR-MESH.tar.gz")).toBe(
      "https://zenodo.org/records/1234567/files/DR-MESH.tar.gz?download=1",
    );
    const vOk = verifyZenodoFilesAgainstLocal(
      [{ archive_filename: "DR-MESH.tar.gz", archive_md5: "abc123", archive_size_bytes: 1000 }],
      [{ filename: "DR-MESH.tar.gz", checksum: "md5:abc123", filesize: 1000 }],
    );
    expect(vOk.allMatched).toBe(true);
    const vBad = verifyZenodoFilesAgainstLocal(
      [{ archive_filename: "DR-MESH.tar.gz", archive_md5: "abc123", archive_size_bytes: 1000 }],
      [{ filename: "DR-MESH.tar.gz", checksum: "md5:deadbeef", filesize: 1000 }],
    );
    expect(vBad.allMatched).toBe(false);
  });
});
