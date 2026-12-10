import { describe, it, expect } from "vitest";
import {
  buildBonnDataJson,
  mapLicence,
  isLicenceDowngrade,
  BONNDATA_TEMPLATE_CONFIG,
} from "../src/utils/bonndataExporter.js";
import { apiCredentials } from "../src/utils/sharedState.js";

describe("bonndataExporter cleanup, security & optional BonnData extension", () => {
  it("defaults bonnDataExportEnabled to false and does not preselect a production alias", () => {
    expect(apiCredentials.bonnDataExportEnabled).toBe(false);
    expect(BONNDATA_TEMPLATE_CONFIG.defaultDataverseAlias).toBe("");
    expect(BONNDATA_TEMPLATE_CONFIG.baseUrl).toBe("https://bonndata.uni-bonn.de");
  });

  it("maps all 7 CC licenses strictly and refuses to silently map proprietary/unknown strings to CC BY 4.0", () => {
    expect(mapLicence("CC0 1.0 Universal", { strict: true })?.name).toBe("CC0 1.0");
    expect(mapLicence("https://creativecommons.org/licenses/by/4.0/", { strict: true })?.name).toBe("CC BY 4.0");
    expect(mapLicence("CC BY-SA 4.0", { strict: true })?.name).toBe("CC BY-SA 4.0");
    expect(mapLicence("CC BY-NC 4.0", { strict: true })?.name).toBe("CC BY-NC 4.0");
    expect(mapLicence("CC BY-NC-SA 4.0", { strict: true })?.name).toBe("CC BY-NC-SA 4.0");
    expect(mapLicence("CC BY-ND 4.0", { strict: true })?.name).toBe("CC BY-ND 4.0");
    expect(mapLicence("CC BY-NC-ND 4.0", { strict: true })?.name).toBe("CC BY-NC-ND 4.0");

    // Must NOT match arbitrary strings containing "by" or proprietary licenses
    expect(mapLicence("Copyright by Museum Berlin", { strict: true })).toBeNull();
    expect(mapLicence("All Rights Reserved", { strict: true })).toBeNull();
    expect(mapLicence("", { strict: true })).toBeNull();

    // Downgrade detection
    expect(isLicenceDowngrade("CC0 1.0", ["CC BY-NC-SA 4.0"])).toBe(true);
    expect(isLicenceDowngrade("CC BY 4.0", ["All Rights Reserved"])).toBe(true);
    expect(isLicenceDowngrade("CC BY-NC-SA 4.0", ["CC BY-SA 4.0", "CC0 1.0"])).toBe(false);
  });

  it("handles empty/minimal inputs gracefully without throwing and always supplies required author", () => {
    const res = buildBonnDataJson({});
    const cit = res.datasetVersion.metadataBlocks.citation.fields;
    expect(cit.find((f) => f.typeName === "title")?.value).toBe("HERMES 3D Cultural Heritage Dataset");
    expect(cit.find((f) => f.typeName === "author")?.value?.[0]?.authorName?.value).toBe("HERMES Data Provider");
    expect(cit.find((f) => f.typeName === "freeKeyword")?.value?.length).toBeGreaterThan(0);
    expect(res.datasetVersion.metadataBlocks.geospatial).toBeUndefined();

    const withFallback = buildBonnDataJson({
      fallbackMeta: {
        title: "MTP_S1_PL1",
        authorName: "Matthias Lang",
        contactName: "Matthias Lang",
        contactEmail: "mlang2@uni-bonn.de",
      },
    });
    const cit2 = withFallback.datasetVersion.metadataBlocks.citation.fields;
    expect(cit2.find((f) => f.typeName === "title")?.value).toBe("MTP_S1_PL1");
    expect(cit2.find((f) => f.typeName === "author")?.value?.[0]?.authorName?.value).toBe("Matthias Lang");
    expect(cit2.find((f) => f.typeName === "datasetContact")?.value?.[0]?.datasetContactEmail?.value).toBe("mlang2@uni-bonn.de");
  });

  it("produces clean, deduplicated BonnData metadata with institutional contributors, ISBN/DOI, extended countries, and safe validation", () => {
    const res = buildBonnDataJson({
      collectionForm: {
        id: "DE-MUS-814111",
        title: [{ _value: "Attische Grabmäler", preferred: true }],
        "recordInformation.source": "Staatliche Museen zu Berlin. Antikensammlung",
        "recordInformation.language": "de", // string instead of array!
        dcRelation: ["https://www.smb.museum/museen-einrichtungen/antikensammlung/home/"],
        funding: [
          {
            agency: "Deutsche Forschungsgemeinschaft (DFG) – NFDI4Objects",
            identifier: "501836407",
          },
        ],
        "recordInformation.creation.contacts": [
          { name: "Matthias Lang", email: "mlang2@uni-bonn.de" },
          { name: "Antikensammlung, Staatliche Museen zu Berlin", email: "ant@smb.spk-berlin.de" },
          { email: "only-email@museum.de" }, // must NOT become "[object Object]"
        ],
        "coverage.spatial": [
          { "locationSet.address.country": "CY", "locationSet.namedLocation": "Salamis" },
        ],
      },
      heritageItems: [
        {
          "appellation.id": "SK 740",
          "appellation.name": [
            { _value: "Grabnaiskos der Nikarete", preferred: true },
            { _value: "Female fragment of the tomb of Nikarete", preferred: false },
          ],
          "repositoryLocation.inventoryNumber": "SK 740",
          actors: [{ name: "Ancient Attic Sculptor" }], // must NOT become dataset author
          dcRelation: ["arachne.dainst.org/entity/1120897"],
          keywords: ["Marmor", "Funerary relief"],
          "characters.materials": [
            "Marmor (https://hector.bcdh.uni-bonn.de/marble)",
            "Pentelischer Marmor (https://hector.bcdh.uni-bonn.de/pentelic_marble)",
          ],
          "characters.heritageAssetType": [
            {
              label: "Grabrelief",
              "#termUID": "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_9b922858",
            },
            {
              label: "Grabrelief",
              "#termUID": "http://vocab.getty.edu/aat/300184647", // second authority URI preserved!
            },
          ],
          "characters.temporal": [
            {
              periodName: "Late Classical",
              startDate: "-0360", // BCE -> entire span skipped to avoid distorted single-ended range
              endDate: "320",
              dateRangeQualifier: "http://n2t.net/ark:/99152/p0z5nvh5rr9",
            },
            {
              periodName: "Imperial Roman",
              startDate: "150", // 3-digit CE -> padded to 0150
              endDate: "320", // 3-digit CE -> padded to 0320
            },
            {
              startDate: "2025-99-99", // invalid month/day -> skipped
            },
          ],
          references: [
            {
              "appellation.name": "Kunze 1992, ISBN 3-8053-1187-7",
            },
            {
              "appellation.name": "Lang & Salcedo 2025",
              "appellation.id": "10.5194/isprs-annals-X-M-2-2025-193-2025",
              relationType: "IsReferencedBy",
            },
          ],
          spatial: [
            {}, // empty spatial entry -> must be ignored!
            {
              "locationSet.address.country": "TN",
              "locationSet.namedLocation": "Carthage",
              "geometry.quickpoint.y": "36.8528",
              "geometry.quickpoint.x": "10.3233",
            },
            {
              address: { _value: "Berlin, Antikensammlung" },
              "geometry.quickpoint.y": "999", // out-of-range lat -> ignored
              "geometry.quickpoint.x": "13.4",
            },
          ],
        },
      ],
      digitalItems: [
        {
          "recordInformation.id": "3816816",
          "appellation.id": "https://doi.org/10.60507/FK2/MHT0HM",
          "appellation.name": [{ _value: "Nikarete – 3D-Modell (High-Poly)", preferred: true }],
          "publicationStatement.publisher": "Bonn Center for Digital Humanities (BCDH)",
          actors: [
            { name: "Matthias Lang", id: "https://orcid.org/0000-0003-3047-2722" },
            { name: "BCDH", id: "https://ror.org/041nas322" },
            { name: "Background Test", id: "background-internal-id" }, // must NOT match GND
          ],
          isShownAt: "https://id.smb.museum/object/699203",
        },
      ],
      activityItems: [
        {
          "recordInformation.id": "4337359",
          methods: "Streifenlichtscanning (http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_70501d55)",
          consistsOf: [
            {
              hadSpecificPurpose: "Digital Authenticity Profile, Dimension 1 of 5: Material Traces",
              methods: "Original marble tool marks preserved.",
            },
          ],
        },
        {
          consistsOf: [
            {
              hadSpecificPurpose: "Digital Authenticity Profile, Dimension 5 of 5: Balance",
              methods: "Transparent balance.",
            },
          ],
        },
      ],
      metadataLanguage: "en",
    });

    const cit = res.datasetVersion.metadataBlocks.citation.fields;
    const getF = (name) => cit.find((f) => f.typeName === name);

    // 1. Alternative titles must not include DigitalResource micro-titles
    expect((getF("alternativeTitle")?.value || []).some((t) => t.includes("High-Poly"))).toBe(false);

    // 2. Other IDs: external only
    const otherVals = (getF("otherId")?.value || []).map((x) => x.otherIdValue.value);
    expect(otherVals).toContain("SK 740");
    expect(otherVals).toContain("https://arachne.dainst.org/entity/1120897");
    expect(otherVals).not.toContain("3816816");
    expect(otherVals).not.toContain("4337359");

    // 3. Authors: ancient creator excluded, ROR stripped, "background" NOT matched as GND
    const authors = getF("author")?.value || [];
    expect(authors.some((a) => a.authorName.value === "Ancient Attic Sculptor")).toBe(false);
    const bcdhAuthor = authors.find((a) => a.authorName.value === "BCDH");
    expect(bcdhAuthor?.authorIdentifierScheme?.value).toBe("ROR");
    expect(bcdhAuthor?.authorIdentifier?.value).toBe("041nas322");
    const bgAuthor = authors.find((a) => a.authorName.value === "Background Test");
    expect(bgAuthor?.authorIdentifierScheme).toBeUndefined();

    // 4. Contributors: institutional contact included, authors not duplicated, NO "[object Object]"
    const contribs = (getF("contributor")?.value || []).map((c) => c.contributorName.value);
    expect(contribs).toContain("Antikensammlung, Staatliche Museen zu Berlin");
    expect(contribs).not.toContain("Matthias Lang");
    expect(contribs.some((c) => c.includes("[object Object]"))).toBe(false);

    // 5. Language works when provided as string "de"
    expect(getF("language")?.value).toEqual(["German"]);

    // 6. Keywords: both HECTOR & Getty AAT URIs kept for same label, no raw URLs in freeKeyword
    const controlledKws = getF("keyword")?.value || [];
    expect(controlledKws.filter((k) => k.keywordValue.value === "Grabrelief").length).toBe(2);
    const freeKws = (getF("freeKeyword")?.value || []).map((k) => k.freeKeywordValue.value);
    expect(freeKws.some((k) => k.includes("http"))).toBe(false);

    // 7. Publications: ISBN & IsReferencedBy DOI parsed
    const pubs = getF("publication")?.value || [];
    expect(pubs.some((p) => p.publicationIDType?.value === "isbn" && p.publicationIDNumber?.value === "3-8053-1187-7")).toBe(true);
    expect(pubs.some((p) => p.publicationRelationType?.value === "IsReferencedBy" && p.publicationIDType?.value === "doi")).toBe(true);

    // 8. DAP aggregated across multiple activities (2 dimensions)
    const descs = (getF("dsDescription")?.value || []).map((d) => d.dsDescriptionValue.value);
    expect(descs.some((d) => d.includes("2-dimension Digital Authenticity Profile (DAP)"))).toBe(true);

    // 9. Time period covered: BCE span skipped (no distorted half-range), 3-digit CE padded to 0320, invalid 2025-99-99 skipped
    const tps = getF("timePeriodCovered")?.value || [];
    expect(tps.length).toBe(1);
    expect(tps[0].timePeriodCoveredStart?.value).toBe("0150");
    expect(tps[0].timePeriodCoveredEnd?.value).toBe("0320");

    // 10. Geospatial: TN mapped to Tunisia, no "[object Object]", no ambiguous single-point box
    const geo = res.datasetVersion.metadataBlocks.geospatial;
    expect(JSON.stringify(geo)).toContain("Tunisia");
    expect(JSON.stringify(geo)).toContain("Berlin, Antikensammlung");
    expect(JSON.stringify(geo)).not.toContain("[object Object]");
    expect(geo.fields.some((f) => f.typeName === "geographicBoundingBox")).toBe(false);
  });

  it("respects explicit licenseOverride over collection/global license", () => {
    const res = buildBonnDataJson({
      collectionForm: { "rights.licence": "CC BY-NC-SA 4.0" },
      licenseOverride: "CC BY-SA 4.0",
    });
    expect(res.datasetVersion.license.name).toBe("CC BY-SA 4.0");
    expect(res.datasetVersion.license.uri).toBe("http://creativecommons.org/licenses/by-sa/4.0");
  });
});
