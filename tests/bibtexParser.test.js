import { describe, it, expect } from "vitest";
import { parseBibtexToHermesReferences, cleanLatex } from "../src/utils/bibtexParser.js";

describe("HERMES BibTeX Reference Importer (bibtexParser.js)", () => {
  it("cleans LaTeX umlauts, accents, and protective braces", () => {
    expect(cleanLatex('Path{\\\'e} -- R{\\"u}ggemeier & {Ostia Antica}')).toBe(
      "Pathé – Rüggemeier & Ostia Antica",
    );
  });

  it("parses multiple BibTeX entries (article + incollection) into HERMES reference objects", () => {
    const bib = `
@article{Pathe2026,
  author = {Path{\\'e}, Philippe and Lang, Matthias and Feist, Sabine},
  title = {3D-Dokumentation der {Synagoge von Ostia Antica}},
  journal = {VDVmagazin},
  year = {2026},
  volume = {5},
  pages = {3--12},
  doi = {https://doi.org/10.14627/vdvmagazin-2026-5-3}
}

@article{Squarciapino1961,
  author = {Floriani Squarciapino, Maria},
  title = {La sinagoga di Ostia},
  journal = {Bollettino d'Arte},
  volume = {46},
  year = {1961},
  pages = {326--337}
}
`;
    const refs = parseBibtexToHermesReferences(bib);
    expect(refs).toHaveLength(2);

    expect(refs[0]["appellation.name"]).toContain("Pathé, P. – Lang, M. – Feist, S. (2026)");
    expect(refs[0]["appellation.name"]).toContain("3D-Dokumentation der Synagoge von Ostia Antica");
    expect(refs[0]["appellation.name"]).toContain("VDVmagazin 5, 3–12");
    expect(refs[0]["appellation.id"]).toBe("10.14627/vdvmagazin-2026-5-3");
    expect(refs[0].link).toBe("https://doi.org/10.14627/vdvmagazin-2026-5-3");
    expect(refs[0].relationType).toBe("References");

    expect(refs[1]["appellation.name"]).toContain("Floriani Squarciapino, M. (1961)");
    expect(refs[1]["appellation.name"]).toContain("Bollettino d'Arte 46, 326–337");
    expect(refs[1]["appellation.id"]).toBe("Squarciapino1961");
    expect(refs[1].link).toBe("");
  });

  it("handles Citavi German DD.MM.YYYY dates and atomic braced author names cleanly", () => {
    const citaviBib = `
@misc{Lang.1.4.2026,
 author = {Lang, Matthias and {Salcedo Paparoni}, Valentina},
 date = {1.4.2026},
 title = {We have already digitized them},
 address = {Wien},
 doi = {10.5281/zenodo.21786047}
}

@book{LangAuingerClaudia.2019,
 author = {{Lang-Auinger Claudia} and Karl, Stephan},
 year = {2019},
 title = {Corpus Vasorum Antiquorum},
 doi = {10.1553/0x003a9c94}
}
`;
    const refs = parseBibtexToHermesReferences(citaviBib);
    expect(refs).toHaveLength(2);
    expect(refs[0]["appellation.name"]).toContain("Lang, M. – Salcedo Paparoni, V. (2026):");
    expect(refs[1]["appellation.name"]).toContain("Lang-Auinger Claudia – Karl, S. (2019):");
  });
});
