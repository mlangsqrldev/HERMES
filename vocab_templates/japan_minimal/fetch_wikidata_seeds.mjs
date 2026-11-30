/**
 * Helper script: Resolves real Wikidata QIDs via the Wikidata Search API
 * (`wbsearchentities`) using official Japanese terms, then fetches verified
 * JA/EN/DE labels plus Getty AAT (P1014) and Web NDL Authorities (P349) URIs
 * via SPARQL and writes an Excel-ready UTF-8 (BOM) CSV (`hector_japan_minimal.csv`).
 *
 * Usage:
 *   node vocab_templates/japan_minimal/fetch_wikidata_seeds.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outCsv = path.join(__dirname, "hector_japan_minimal.csv");
const UA = "HERMES-BCDH-VocabBuilder/1.0 (https://github.com/mlangsqrldev/HERMES)";

const TERMS = [
  // 1. Object Types (heritageAssetType)
  { id: "jp_jomon_pottery", cat: "heritageAssetType", ja: "縄文土器", en: "Jomon pottery", note: "Prehistoric cord-marked pottery of the Jōmon period" },
  { id: "jp_yayoi_pottery", cat: "heritageAssetType", ja: "弥生土器", en: "Yayoi pottery", note: "Earthenware pottery of the Yayoi period" },
  { id: "jp_haniwa", cat: "heritageAssetType", ja: "埴輪", en: "Haniwa", note: "Terracotta clay figures buried with the dead in the Kofun period" },
  { id: "jp_dogu", cat: "heritageAssetType", ja: "土偶", en: "Dogū", note: "Small humanoid and animal clay figurines of the Jōmon period" },
  { id: "jp_dotaku", cat: "heritageAssetType", ja: "銅鐸", en: "Dōtaku", note: "Ritual bronze bells of the Yayoi period" },
  { id: "jp_magatama", cat: "heritageAssetType", ja: "勾玉", en: "Magatama", note: "Curved comma-shaped ceremonial beads" },
  { id: "jp_kofun", cat: "heritageAssetType", ja: "古墳", en: "Kofun", note: "Megalithic tomb or tumulus in Japan" },
  { id: "jp_bronze_mirror", cat: "heritageAssetType", ja: "銅鏡", en: "bronze mirror", note: "Ancient cast bronze mirror (dōkyō)" },
  { id: "jp_stone_tool", cat: "heritageAssetType", ja: "石器", en: "stone tool", note: "Prehistoric lithic artifact / stone implement" },
  { id: "jp_buddhist_statue", cat: "heritageAssetType", ja: "仏像", en: "Buddhist sculpture", note: "Buddhist sculpture / statue (butsuzō)" },
  { id: "jp_shinto_shrine", cat: "heritageAssetType", ja: "神社", en: "Shinto shrine", note: "Historic Shinto shrine architecture (jinja)" },
  { id: "jp_buddhist_temple", cat: "heritageAssetType", ja: "仏教寺院", en: "Buddhist temple", note: "Historic Buddhist temple architecture (jiin)" },

  // 2. Materials (materials)
  { id: "mat_earthenware", cat: "materials", ja: "土器", en: "earthenware", note: "Low-fired unglazed ceramic / earthenware (doki)" },
  { id: "mat_stoneware", cat: "materials", ja: "炻器", en: "stoneware", note: "High-fired ceramic / stoneware (e.g. Sue ware)" },
  { id: "mat_stone", cat: "materials", ja: "岩石", en: "stone", note: "Natural stone material" },
  { id: "mat_obsidian", cat: "materials", ja: "黒曜石", en: "obsidian", note: "Volcanic glass used for lithic tools (kokuyōseki)" },
  { id: "mat_bronze", cat: "materials", ja: "青銅", en: "bronze", note: "Copper-tin alloy (seidō)" },
  { id: "mat_iron", cat: "materials", ja: "鉄", en: "iron", note: "Iron / ferrous metal (tetsu)" },
  { id: "mat_wood", cat: "materials", ja: "木材", en: "wood", note: "Timber / wood (e.g. hinoki cypress)" },
  { id: "mat_lacquer", cat: "materials", ja: "漆器", en: "lacquer", preferEn: true, note: "Natural Japanese lacquer (urushi)" },
  { id: "mat_jade", cat: "materials", ja: "ヒスイ", en: "jade", preferEn: true, note: "Jadeite / nephrite stone (hisui)" },

  // 3. Historical Periods (temporal)
  { id: "per_jomon", cat: "temporal", ja: "縄文時代", en: "Jōmon period", note: "ca. 14,000–300 BCE" },
  { id: "per_yayoi", cat: "temporal", ja: "弥生時代", en: "Yayoi period", note: "ca. 300 BCE–300 CE" },
  { id: "per_kofun", cat: "temporal", ja: "古墳時代", en: "Kofun period", note: "ca. 300–538 CE" },
  { id: "per_asuka", cat: "temporal", ja: "飛鳥時代", en: "Asuka period", note: "538–710 CE" },
  { id: "per_nara", cat: "temporal", ja: "奈良時代", en: "Nara period", note: "710–794 CE" },
  { id: "per_heian", cat: "temporal", ja: "平安時代", en: "Heian period", note: "794–1185 CE" },
  { id: "per_kamakura", cat: "temporal", ja: "鎌倉時代", en: "Kamakura period", note: "1185–1333 CE" },
  { id: "per_muromachi", cat: "temporal", ja: "室町時代", en: "Muromachi period", note: "1336–1573 CE" },
  { id: "per_edo", cat: "temporal", ja: "江戸時代", en: "Edo period", note: "1603–1868 CE" },

  // 4. 3D Documentation Methods (hector_3d_documentation)
  { id: "m3d_photogrammetry", cat: "hector_3d_documentation", ja: "写真測量法", en: "photogrammetry", note: "Image-based 3D reconstruction (SfM / MVS)" },
  { id: "m3d_3d_scanning", cat: "hector_3d_documentation", ja: "3Dスキャナ", en: "3D scanning", note: "Active 3D surface scanning (general)" },
  { id: "m3d_structured_light", cat: "hector_3d_documentation", ja: "構造化光3Dスキャナ", en: "structured-light 3D scanner", note: "Structured-light 3D scanning (SLS)" },
  { id: "m3d_lidar", cat: "hector_3d_documentation", ja: "LIDAR", en: "lidar", note: "Terrestrial or airborne laser scanning (TLS / LiDAR)" },
  { id: "m3d_3d_modeling", cat: "hector_3d_documentation", ja: "3次元コンピュータグラフィックス", en: "3D modeling", note: "3D mesh processing and modeling" },
];

const resolveQid = async (term) => {
  const trySearch = async (query, lang) => {
    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=${lang}&format=json&limit=5`;
    const r = await fetch(url, { headers: { "User-Agent": UA } });
    if (!r.ok) return null;
    const j = await r.json();
    const hits = j.search || [];
    // Prefer exact label match, skipping Wikimedia disambiguation pages
    const clean = hits.filter((h) => !/disambiguation|曖昧さ回避/i.test(h.description || ""));
    const exact = clean.find((h) => (h.label || "").toLowerCase() === query.toLowerCase());
    return (exact || clean[0] || hits[0])?.id || null;
  };
  if (term.preferEn) {
    return (await trySearch(term.en, "en")) || (await trySearch(term.ja, "ja"));
  }
  return (await trySearch(term.ja, "ja")) || (await trySearch(term.en, "en"));
};

const resolved = [];
for (const t of TERMS) {
  const qid = await resolveQid(t);
  resolved.push({ ...t, qid });
}

const qids = resolved.map((r) => r.qid).filter(Boolean);
const values = qids.map((q) => `wd:${q}`).join(" ");
const sparql = `
SELECT ?item ?labelEn ?labelJa ?labelDe ?aat ?ndl WHERE {
  VALUES ?item { ${values} }
  OPTIONAL { ?item rdfs:label ?labelEn FILTER(LANG(?labelEn) = "en") }
  OPTIONAL { ?item rdfs:label ?labelJa FILTER(LANG(?labelJa) = "ja") }
  OPTIONAL { ?item rdfs:label ?labelDe FILTER(LANG(?labelDe) = "de") }
  OPTIONAL { ?item wdt:P1014 ?aat }
  OPTIONAL { ?item wdt:P349 ?ndl }
}
`;

const spRes = await fetch(
  `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
  {
    headers: { Accept: "application/sparql-results+json", "User-Agent": UA },
  },
);
if (!spRes.ok) throw new Error(`SPARQL failed: HTTP ${spRes.status}`);
const spJson = await spRes.json();

const byQid = new Map();
for (const row of spJson.results.bindings) {
  const qid = row.item.value.split("/").pop();
  const entry = byQid.get(qid) || { en: "", ja: "", de: "", aat: new Set(), ndl: new Set() };
  if (row.labelEn) entry.en = row.labelEn.value;
  if (row.labelJa) entry.ja = row.labelJa.value;
  if (row.labelDe) entry.de = row.labelDe.value;
  if (row.aat) entry.aat.add(row.aat.value);
  if (row.ndl) entry.ndl.add(row.ndl.value);
  byQid.set(qid, entry);
}

const csvEsc = (v) => {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const header = [
  "concept_id",
  "category",
  "prefLabel_en",
  "prefLabel_ja",
  "prefLabel_de",
  "wikidata_uri",
  "getty_aat_uri",
  "web_ndl_uri",
  "scopeNote_en",
  "review_status",
];

const rows = [header.join(",")];
for (const s of resolved) {
  const info = byQid.get(s.qid) || { en: s.en, ja: s.ja, de: "", aat: new Set(), ndl: new Set() };
  const aatFirst = [...info.aat][0];
  const ndlFirst = [...info.ndl][0];
  rows.push(
    [
      s.id,
      s.cat,
      info.en || s.en,
      info.ja || s.ja,
      info.de || "",
      s.qid ? `https://www.wikidata.org/entity/${s.qid}` : "",
      aatFirst ? `http://vocab.getty.edu/aat/${aatFirst}` : "",
      ndlFirst ? `https://id.ndl.go.jp/auth/ndlsh/${ndlFirst}` : "",
      s.note,
      "draft_for_review",
    ]
      .map(csvEsc)
      .join(","),
  );
}

fs.writeFileSync(outCsv, "\uFEFF" + rows.join("\r\n") + "\r\n", "utf8");
console.log(`Wrote ${resolved.length} verified concepts to ${outCsv}`);
for (const r of rows.slice(1)) console.log(" ", r);
