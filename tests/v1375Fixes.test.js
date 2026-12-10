import { describe, it, expect } from "vitest";
import { HERMES_VERSION } from "../src/utils/bagitMultiPackage.js";
import {
  buildBonnDataJson,
  extractBonnDataAuthorCandidates,
} from "../src/utils/bonndataExporter.js";

describe("HERMES v1.37.5 BonnData strict language & author selection", () => {
  it("sets HERMES_VERSION to 1.37.x", () => {
    expect(HERMES_VERSION).toMatch(/^1\.(3[789]|[4-9]\d)\.\d+$/);
  });

  it("classifies pure Project Leader / Contact persons (e.g. Jan Rüggemeier) as Contributors rather than Authors by default, and honors explicit selectedAuthorKeys", () => {
    const data = {
      collectionForm: {
        title: [
          { _value: "3D Scan der Synagoge von Ostia", "title#lang": "de", "title#preferred": true },
          { _value: "3D Documentation of the Synagogue of Ostia Antica", "title#lang": "en", "title#preferred": false },
          { _value: "Scansione 3D della Sinagoga di Ostia", "title#lang": "it", "title#preferred": false },
        ],
        statement: [
          { _value: "Deutsche Beschreibung der Sammlung.", "statement#lang": "de", "statement#preferred": true },
          { _value: "English collection description.", "statement#lang": "en", "statement#preferred": false },
        ],
        contacts: [
          { name: "Matthias Lang", role: "Ansprechpartner", organization: "BCDH, University of Bonn", email: "matthias.lang@uni-bonn.de" },
          { name: "Jan Rüggemeier", role: "Ansprechpartner", organization: "Faculty of Protestant Theology, University of Bonn", email: "rueggemeier@uni-bonn.de" },
        ],
      },
      heritageItems: [
        {
          "appellation.name": [
            { _value: "Synagoge von Ostia Antica", "appellation.name#lang": "de", "appellation.name#preferred": true },
            { _value: "Synagogue of Ostia Antica", "appellation.name#lang": "en", "appellation.name#preferred": false },
          ],
          description: [
            { _value: "Deutsche Denkmalbeschreibung.", "description#lang": "de" },
            { _value: "English monument description.", "description#lang": "en" },
          ],
          "characters.materials": [
            { _value: "Ziegel", lang: "de", "#termUID": "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ae24045d" },
            { _value: "Brick", lang: "en", "#termUID": "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ae24045d" },
          ],
          references: [
            {
              "appellation.name": "Pathé – Lang – Feist 2026",
              "appellation.id": "10.14627/vdvmagazin-2026-5-3",
              relationType: "IsSupplementTo",
            },
            {
              "appellation.name": "Floriani Squarciapino 1961, BdA 46, 326–337",
            },
          ],
        },
      ],
      activityItems: [
        {
          actors: [
            { name: "Matthias Lang", id: "https://orcid.org/0000-0003-3047-2722", roles: ["Vermessung", "Datenverarbeitung"] },
            { name: "Philippe Pathé", id: "https://orcid.org/0009-0007-2582-964X", roles: ["Vermessung"] },
            { name: "Jan Rüggemeier", id: "https://orcid.org/0000-0003-3506-3207", roles: ["Projektleitung"] },
          ],
        },
      ],
      digitalItems: [],
    };

    // 1. Candidate extraction marks Jan Rüggemeier (Ansprechpartner + Projektleitung) as NOT recommended as Author
    const candidates = extractBonnDataAuthorCandidates(data);
    const jan = candidates.find((c) => c.name === "Jan Rüggemeier");
    const matthias = candidates.find((c) => c.name === "Matthias Lang");
    expect(jan?.recommendedAsAuthor).toBe(false);
    expect(jan?.suggestedContributorType).toBe("Project Leader");
    expect(matthias?.recommendedAsAuthor).toBe(true);

    // 2. Export with metadataLanguage: "en" selects ONLY English metadata and moves Jan Rüggemeier to Contributors
    const enPayload = buildBonnDataJson({
      ...data,
      metadataLanguage: "en",
      licenseOverride: "CC BY-NC-SA 4.0",
    });
    expect(enPayload.metadataLanguage).toBe("en");
    const fields = enPayload.datasetVersion.metadataBlocks.citation.fields;
    const byName = (n) => fields.find((f) => f.typeName === n);

    expect(byName("title").value).toBe("3D Documentation of the Synagogue of Ostia Antica");
    const altTitles = byName("alternativeTitle")?.value || [];
    expect(altTitles.some((t) => t.includes("Synagoge"))).toBe(false);

    const descBlocks = byName("dsDescription").value;
    expect(descBlocks).toHaveLength(1);
    const descs = descBlocks[0].dsDescriptionValue.value;
    expect(descs).toContain("<p><b>Overview</b><br>English collection description.</p>");
    expect(descs).toContain("English monument description.");
    expect(descs).not.toContain("Deutsche Beschreibung");
    expect(descs).not.toContain("Deutsche Denkmalbeschreibung");

    // DOI publication goes to Related Publication, plain background reference goes to Other Reference
    expect(byName("publication").value).toHaveLength(1);
    expect(byName("publication").value[0].publicationRelationType.value).toBe("IsSupplementTo");
    expect(byName("otherReferences").value).toEqual(["Floriani Squarciapino 1961, BdA 46, 326–337"]);

    const kws = byName("keyword").value.map((k) => k.keywordValue.value);
    expect(kws).toContain("Brick");
    expect(kws).not.toContain("Ziegel");

    const authorNames = byName("author").value.map((a) => a.authorName.value);
    expect(authorNames).toEqual(["Matthias Lang", "Philippe Pathé"]);
    expect(authorNames).not.toContain("Jan Rüggemeier");

    const contribs = byName("contributor").value;
    expect(
      contribs.some(
        (c) =>
          c.contributorName.value.includes("Jan Rüggemeier") &&
          c.contributorType.value === "Project Leader",
      ),
    ).toBe(true);

    // 3. Explicit selectedAuthorKeys lets user override (e.g. only Matthias Lang as Author)
    const customPayload = buildBonnDataJson({
      ...data,
      metadataLanguage: "de-DE",
      selectedAuthorKeys: ["matthias lang"],
    });
    const deFields = customPayload.datasetVersion.metadataBlocks.citation.fields;
    const deByName = (n) => deFields.find((f) => f.typeName === n);
    expect(deByName("title").value).toBe("3D Scan der Synagoge von Ostia");
    expect(deByName("author").value.map((a) => a.authorName.value)).toEqual(["Matthias Lang"]);
    expect(
      deByName("contributor").value.some((c) => c.contributorName.value.includes("Philippe Pathé")),
    ).toBe(true);
  });
});
