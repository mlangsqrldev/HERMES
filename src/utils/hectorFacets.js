/**
 * Central HECTOR v2.0 (Unified 9-Facet SKOS Vocabulary) Facet URIs & Skosmos Search Helper
 *
 * Live Skosmos instance: https://vocabs.bcdh.uni-bonn.de/hector/de/
 * ConceptScheme: http://vocabs.bcdh.uni-bonn.de/hector/scheme
 */

export const HECTOR_SKOSMOS_API = "https://vocabs.bcdh.uni-bonn.de/rest/v1/hector";
export const HECTOR_WEB_BASE = "https://vocabs.bcdh.uni-bonn.de/hector";

export const HECTOR_FACETS = {
  // 9 Top-Level Facets (skos:hasTopConcept)
  OBJECT_TYPES: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_aeb4b812",
  TECHNIQUES_STYLES_WARES: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/facet_techniques_styles_wares",
  MATERIALS: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_b2501d30",
  AGENTS: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/facet_agents",
  ICONOGRAPHY: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/facet_iconography",
  CULTURES: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_7e6fc993",
  MEASUREMENTS: "http://vocabs.bcdh.uni-bonn.de/hector_heritage_assets/concept_3e5ba4d9",
  EPOCHS: "http://vocabs.bcdh.uni-bonn.de/hector_epochs/c_4a572b1e",
  TECH_DOC: "http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_f680c28a",

  // Fine-grained 3D Documentation sub-branches (under TECH_DOC)
  CAMERA: "http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_384cdcdd",
  SLS_SCANNER: "http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_4fb72ff3",
  TLS_SCANNER: "http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_199de53d",
  FILE_FORMAT: "http://vocabs.bcdh.uni-bonn.de/hector_3d_documentation/concept_4a346b1e",
};

/**
 * Builds a Skosmos REST `/search` URL against the unified `hector` vocabulary,
 * optionally scoped to a specific Top-Level Facet or sub-branch via `parent=`.
 */
export function buildHectorSearchUrl(query, lang = "de", { parent = "", maxhits = 0 } = {}) {
  const q = encodeURIComponent(String(query || "").trim());
  const l = encodeURIComponent(String(lang || "de").trim().toLowerCase().slice(0, 2));
  let url = `${HECTOR_SKOSMOS_API}/search?query=${q}*&lang=${l}`;
  if (parent) {
    url += `&parent=${encodeURIComponent(parent)}`;
  }
  if (maxhits > 0) {
    url += `&maxhits=${maxhits}`;
  }
  return url;
}
