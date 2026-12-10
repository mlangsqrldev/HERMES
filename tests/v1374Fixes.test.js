import { describe, it, expect } from "vitest";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import { buildBonnDataJson } from "../src/utils/bonndataExporter.js";

describe("HERMES v1.37.4 BonnData scholarly metadata mapping overhaul", () => {
  it("sets HERMES_VERSION to 1.37.x", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
  });

  it("merges ORCIDs from activity actors onto collection authors, maps copyright credit line, skips broken BCE timePeriodCovered, detects multilingual languages & software, and separates 3D producer from heritage site owner", () => {
    const payload = buildBonnDataJson({
      collectionForm: {
        id: "Ostia_Synagogue_2023",
        title: [
          { _value: "3D Scan of the Synagogue of Ostia", "title#lang": "en", "title#preferred": true },
          { _value: "3D Scan der Synagoge von Ostia", "title#lang": "de", "title#preferred": false },
          { _value: "Scansione 3D della Sinagoga di Ostia", "title#lang": "it", "title#preferred": false },
        ],
        source: "Parco Archeologico di Ostia antica",
        contacts: [
          { name: "Matthias Lang", organization: "BCDH, University of Bonn", email: "matthias.lang@uni-bonn.de" },
          { name: "Parco Archeologico di Ostia antica", organization: "Parco Archeologico di Ostia antica", email: "pa-oant@beniculturali.it" },
        ],
        statement: [
          { _value: "English collection overview.", "statement#lang": "en", "statement#preferred": true },
          { _value: "Deutsche Sammlungsbeschreibung.", "statement#lang": "de", "statement#preferred": false },
        ],
        "rights.copyrightCreditLine":
          "Dati 3D e rilievo: Matthias Lang, Philippe Pathé (BCDH) e Sabine Feist, su concessione del Parco archeologico di Ostia antica",
        "rights.licence": "https://creativecommons.org/licenses/by-nc-sa/4.0/",
        "coverage.temporal": [{ startDate: "-0030", endDate: "0399" }],
      },
      heritageItems: [
        {
          "appellation.id": "Ostia_Synagogue",
          "appellation.name": [{ _value: "Ostia Synagogue", "appellation.name#lang": "en" }],
          description: [{ _value: "Ancient synagogue.", "description#lang": "en" }],
          provenance: "Parco Archeologico di Ostia antica",
        },
      ],
      digitalItems: [
        {
          "recordInformation.id": "DR-MESH",
          "recordInformation.source": "Bonn Center for Digital Humanities (BCDH), University of Bonn",
          type: "3D",
          format: ["model/obj"],
        },
        {
          "recordInformation.id": "DR-TLS",
          type: "3D",
          format: ["model/e57"],
        },
      ],
      activityItems: [
        {
          "recordInformation.source": "BCDH, University of Bonn",
          actors: [
            {
              name: "Dr. Matthias Lang",
              id: "https://orcid.org/0000-0003-3047-2722",
              actorType: "person",
            },
            {
              name: "Studierendengruppe Universität Bonn",
              actorType: "organization",
            },
          ],
          temporal: [{ startDate: "2023-11-06", endDate: "2023-11-10" }],
          consistsOf: [
            {
              hadSpecificPurpose: "Digital Authenticity Profile, Dimension 1 von 5: Materielle Spuren",
              equipment: ["FARO Scene", "Agisoft Metashape 2.1"],
            },
          ],
        },
      ],
      licenseOverride: "CC BY-NC-SA 4.0",
    });

    const fields = payload.datasetVersion.metadataBlocks.citation.fields;
    const byName = (n) => fields.find((f) => f.typeName === n);

    expect(payload.datasetVersion.license.name).toBe("CC BY-NC-SA 4.0");

    // Author merged with ORCID from "Dr. Matthias Lang" and institutional actors excluded
    const authors = byName("author").value;
    expect(authors).toHaveLength(1);
    expect(authors[0].authorName.value).toBe("Matthias Lang");
    expect(authors[0].authorIdentifier.value).toBe("0000-0003-3047-2722");
    expect(authors[0].authorIdentifierScheme.value).toBe("ORCID");

    // Copyright credit line in notesText & dsDescription, NO debug counter text
    const notes = byName("notesText").value;
    expect(notes).toContain("su concessione del Parco archeologico di Ostia antica");
    expect(notes).not.toContain("Heritage Assets:");
    const descs = byName("dsDescription").value.map((d) => d.dsDescriptionValue.value).join(" ");
    expect(descs).toContain("CC BY-NC-SA 4.0");
    expect(descs).toContain("su concessione del Parco archeologico di Ostia antica");

    // Producer is BCDH (digitisation source), NOT Parco Archeologico
    expect(byName("producer").value[0].producerName.value).toContain("BCDH");

    // No broken single-ended BCE timePeriodCovered, while dateOfCollection has 2023-11-06..2023-11-10
    expect(byName("timePeriodCovered")).toBeUndefined();
    expect(byName("dateOfCollection").value[0].dateOfCollectionStart.value).toBe("2023-11-06");

    // Multilingual languages detected
    expect(byName("language").value).toEqual(expect.arrayContaining(["English", "German", "Italian"]));

    // Software harvested from equipment
    const swNames = byName("software").value.map((s) => s.softwareName.value);
    expect(swNames).toEqual(expect.arrayContaining(["FARO Scene", "Agisoft Metashape"]));

    // Rich kindOfData
    expect(byName("kindOfData").value).toEqual(expect.arrayContaining(["3D surface model", "3D point cloud"]));
  });
});
