import { describe, it, expect } from "vitest";
import tooltipsData from "../src/assets/tooltips_translations.json";
import { getTooltipText } from "../src/utils/tooltips.js";
import { IPTC_AI_TERMS, CURATED_HECTOR_3D_TERMS } from "../src/utils/hector3dVocab.js";
import { HECTOR_SKOSMOS_API, HECTOR_FACETS, buildHectorSearchUrl } from "../src/utils/hectorFacets.js";
import { buildBonnDataJson } from "../src/utils/bonndataExporter.js";

describe("Central Tooltips Dictionary", () => {
  it("has zero missing DE or EN translations for all UI-active tooltips", () => {
    const modules = ["CollectionInformation", "HeritageAsset", "DigitalResource", "Activity", "Components"];
    const missing = [];
    for (const mod of modules) {
      for (const [key, entry] of Object.entries(tooltipsData[mod] || {})) {
        if (entry.used_in_ui) {
          if (!entry.de || !entry.de.trim()) missing.push(`${mod}.${key} (de)`);
          if (!entry.en || !entry.en.trim()) missing.push(`${mod}.${key} (en)`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("resolves DE and EN tooltip texts cleanly via getTooltipText", () => {
    expect(getTooltipText("CollectionInformation", "id", "de")).toContain("Kennung");
    expect(getTooltipText("CollectionInformation", "id", "en")).toContain("identifier");
    expect(getTooltipText("Components", "3d.fileSize", "de")).toContain("Dateigröße");
  });
});

describe("HECTOR 3D & IPTC AI Vocabulary", () => {
  it("exposes all 3 IPTC Digital Source Type terms with valid HECTOR 3D URIs", () => {
    expect(IPTC_AI_TERMS).toHaveLength(3);
    for (const item of IPTC_AI_TERMS) {
      expect(item.uri).toMatch(/^http:\/\/vocabs\.bcdh\.uni-bonn\.de\/hector_3d_documentation\/concept_/);
      expect(item.iptcUri).toMatch(/^http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\//);
    }
    expect(CURATED_HECTOR_3D_TERMS.length).toBeGreaterThanOrEqual(15);
  });

  it("exposes all 9 HECTOR v2.0 facets and builds valid Skosmos search URLs", () => {
    expect(HECTOR_SKOSMOS_API).toBe("https://vocabs.bcdh.uni-bonn.de/rest/v1/hector");
    expect(HECTOR_FACETS.OBJECT_TYPES).toContain("concept_aeb4b812");
    expect(HECTOR_FACETS.TECHNIQUES_STYLES_WARES).toContain("facet_techniques_styles_wares");
    expect(HECTOR_FACETS.MATERIALS).toContain("concept_b2501d30");
    expect(HECTOR_FACETS.AGENTS).toContain("facet_agents");
    expect(HECTOR_FACETS.ICONOGRAPHY).toContain("facet_iconography");
    expect(HECTOR_FACETS.CULTURES).toContain("concept_7e6fc993");
    expect(HECTOR_FACETS.MEASUREMENTS).toContain("concept_3e5ba4d9");
    expect(HECTOR_FACETS.EPOCHS).toContain("c_4a572b1e");
    expect(HECTOR_FACETS.TECH_DOC).toContain("concept_f680c28a");

    const facetUrl = buildHectorSearchUrl("Marmor", "de", { parent: HECTOR_FACETS.MATERIALS, maxhits: 15 });
    expect(facetUrl).toContain("rest/v1/hector/search?");
    expect(facetUrl).toContain("query=Marmor*");
    expect(facetUrl).toContain("lang=de");
    expect(facetUrl).toContain("maxhits=15");
    expect(facetUrl).toContain(encodeURIComponent(HECTOR_FACETS.MATERIALS));

    const globalUrl = buildHectorSearchUrl("Stele", "en");
    expect(globalUrl).not.toContain("parent=");
  });
});

describe("BonnData / Dataverse Payload Builder", () => {
  it("places metadataLanguage at top-level next to datasetVersion", () => {
    const payload = buildBonnDataJson({
      collectionForm: {
        id: "COL_1",
        title: [{ _value: "Test", "title#lang": "en" }],
        source: "BCDH",
      },
      heritageItems: [],
      digitalItems: [],
      activityItems: [],
      defaultMetadataLanguage: "en",
      metadataLanguage: "en",
    });
    expect(payload.metadataLanguage).toBe("en");
    expect(payload.datasetVersion).toBeDefined();
  });
});
