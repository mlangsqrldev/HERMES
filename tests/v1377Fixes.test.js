import { describe, it, expect } from "vitest";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import {
  DFG_SUBJECT_REFINEMENTS,
  buildBonnDataJson,
} from "../src/utils/bonndataExporter.js";

describe("HERMES v1.37.7 BonnData gold-standard parity (DFG refinement, CRS, Hosting Institution, dual-role Project Leader, HTML package list)", () => {
  it("sets HERMES_VERSION to 1.37.7 and exposes DFG 111-04 archaeology refinement", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
    expect(DFG_SUBJECT_REFINEMENTS.some((d) => d.code === "111-04")).toBe(true);
  });

  it("emits subjectRefinement, geospatial CoordinateReferenceSystem (EPSG), BCDH logo/abbr, Hosting Institution, dual-role Project Leader, HERMES software, and HTML BagIt folder list", () => {
    const payload = buildBonnDataJson({
      collectionForm: {
        title: [{ _value: "3D Documentation of the Synagogue of Ostia Antica", "title#lang": "en" }],
        statement: [{ _value: "Survey of the Ostia Synagogue.", "statement#lang": "en" }],
        contacts: [
          { name: "Parco Archeologico di Ostia Antica", email: "pa-oant@beniculturali.it" },
        ],
      },
      heritageItems: [
        {
          "appellation.name": [{ _value: "Synagogue of Ostia", "appellation.name#lang": "en" }],
          spatial: [
            {
              "locationSet.address.country": "IT",
              "locationSet.address.townOrCity": "Ostia Antica",
              "geometry.quickpoint.y": "41.748871",
              "geometry.quickpoint.x": "12.288562",
            },
          ],
        },
      ],
      digitalItems: [
        {
          "recordInformation.source": "Bonn Center for Digital Humanities (BCDH), University of Bonn",
          type: "3D",
          format: ["model/obj"],
          extent: ["Georeferencing: EPSG:32633 (WGS 84 / UTM zone 33N), Accuracy: 2 cm"],
        },
      ],
      activityItems: [
        {
          actors: [
            {
              name: "Sabine Feist",
              organization: "Department of Christian Archaeology, University of Bonn",
              id: "https://orcid.org/0000-0002-7968-1501",
              roles: ["Autor", "Projektleitung"],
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
      subjectRefinements: ["111-04"],
      bagPackages: [
        { folder: "01_3D_Models", role: "Combined TLS + SfM 3D surface mesh" },
        { folder: "05_Documentation", role: "Central RFC 8493 BagIt package" },
      ],
      hermesVersion: HERMES_VERSION,
    });

    const cit = payload.datasetVersion.metadataBlocks.citation.fields;
    const byName = (n) => cit.find((f) => f.typeName === n);

    // 1. DFG Subject Refinement (dfgfo2024)
    const sr = byName("subjectRefinement").value[0];
    expect(sr.subjectRefinementValue.value).toBe(
      "Classical, Roman, Christian and Islamic Archaeology [111-04]",
    );
    expect(sr.subjectRefinementVocabulary.value).toBe("dfgfo2024");
    expect(sr.subjectRefinementVocabularyURI.value).toBe("https://w3id.org/dfgfo/2024/111-04");

    // 2. HTML BagIt folder structure list inside single dsDescription
    const descHtml = byName("dsDescription").value[0].dsDescriptionValue.value;
    expect(descHtml).toContain("<ul><li><code>01_3D_Models/</code>");
    expect(descHtml).toContain("<li><code>05_Documentation/</code>");

    // 3. BCDH Producer enriched with abbreviation & logo URL
    const prod = byName("producer").value[0];
    expect(prod.producerAbbreviation.value).toBe("BCDH");
    expect(prod.producerLogoURL.value).toContain("bcdh.uni-bonn.de");

    // 4. Dual-role Project Leader (Sabine Feist = Author + Project Leader Contributor) + Hosting Institution (Parco)
    expect(byName("author").value.map((a) => a.authorName.value)).toEqual(["Sabine Feist"]);
    const contribs = byName("contributor").value;
    expect(
      contribs.some(
        (c) =>
          c.contributorName.value.includes("Sabine Feist") &&
          c.contributorType.value === "Project Leader",
      ),
    ).toBe(true);
    expect(
      contribs.some(
        (c) =>
          c.contributorName.value.includes("Jan Rüggemeier") &&
          c.contributorType.value === "Project Leader",
      ),
    ).toBe(true);
    expect(
      contribs.some(
        (c) =>
          c.contributorName.value === "Parco Archeologico di Ostia Antica" &&
          c.contributorType.value === "Hosting Institution",
      ),
    ).toBe(true);

    // 5. HERMES software version included
    const sw = byName("software").value;
    expect(
      sw.some(
        (s) =>
          s.softwareName.value.includes("HERMES") &&
          s.softwareVersion.value === HERMES_VERSION,
      ),
    ).toBe(true);

    // 6. Geospatial CoordinateReferenceSystem (multiple: false, EPSG:32633)
    const geo = payload.datasetVersion.metadataBlocks.geospatial.fields;
    const crs = geo.find((f) => f.typeName === "CoordinateReferenceSystem");
    expect(crs).toBeDefined();
    expect(crs.multiple).toBe(false);
    expect(crs.value["CoordinateReferenceSystem.codeSpace"].value).toBe("EPSG");
    expect(crs.value["CoordinateReferenceSystem.code"].value).toBe("32633");
  });
});
