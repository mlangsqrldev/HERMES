import { describe, it, expect } from "vitest";
import {
  extractOrcidId,
  formatOrcidUri,
  normalizeOrcidExpandedItem,
} from "../src/utils/orcidSearch.js";
import {
  HECTOR_VOCABULARY_INDEX,
  resolveTermUri,
} from "../src/utils/termResolver.js";

describe("ORCID search helpers & canonical vocabs.bcdh.uni-bonn.de HECTOR resolution", () => {
  it("extracts ORCID IDs from bare IDs or full URLs and normalizes expanded-search items including email & affiliation", () => {
    expect(extractOrcidId("0000-0003-3047-2722")).toBe("0000-0003-3047-2722");
    expect(extractOrcidId("https://orcid.org/0000-0003-3047-2722")).toBe(
      "0000-0003-3047-2722",
    );
    expect(formatOrcidUri("0000-0003-3047-2722")).toBe(
      "https://orcid.org/0000-0003-3047-2722",
    );

    const norm = normalizeOrcidExpandedItem({
      "orcid-id": "0000-0003-3047-2722",
      "given-names": "Matthias",
      "family-names": "Lang",
      "credit-name": null,
      email: ["matthias.lang@uni-bonn.de"],
      "institution-name": ["University of Bonn"],
    });
    expect(norm).toEqual({
      orcid: "0000-0003-3047-2722",
      id: "https://orcid.org/0000-0003-3047-2722",
      name: "Matthias Lang",
      email: "matthias.lang@uni-bonn.de",
      emails: ["matthias.lang@uni-bonn.de"],
      organization: "University of Bonn",
      institutions: ["University of Bonn"],
    });
  });

  it("contains zero dead hector.bcdh.uni-bonn.de URIs in HECTOR_VOCABULARY_INDEX and resolves materials/monuments to vocabs.bcdh.uni-bonn.de", () => {
    for (const [term, entry] of Object.entries(HECTOR_VOCABULARY_INDEX)) {
      expect(entry.uri, `Dead URI on term "${term}"`).not.toMatch(
        /hector\.bcdh\.uni-bonn\.de/i,
      );
      expect(entry.namespace, `Dead namespace on term "${term}"`).not.toMatch(
        /hector\.bcdh\.uni-bonn\.de/i,
      );
    }

    expect(resolveTermUri("Marmor")?.uri).toBe(
      "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_8c577840",
    );
    expect(resolveTermUri("Synagoge")?.uri).toBe(
      "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_afff848b",
    );
    expect(resolveTermUri("Bronze")?.uri).toBe(
      "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_ed90a8b2",
    );
  });
});
