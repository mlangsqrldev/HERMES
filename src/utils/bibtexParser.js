/**
 * Lightweight, zero-dependency BibTeX parser for HERMES CARARE 2.0.6 References.
 *
 * Parses one or more BibTeX entries (`@article`, `@book`, `@incollection`,
 * `@inproceedings`, `@phdthesis`, `@misc`, etc.) into HERMES reference objects:
 *   {
 *     "appellation.name": "Pathé, P. – Lang, M. – Feist, S. (2026): ...",
 *     "appellation.id": "10.14627/vdvmagazin-2026-5-3",
 *     link: "https://doi.org/10.14627/vdvmagazin-2026-5-3",
 *     relationType: "References",
 *     citationKey: "Pathe2026",
 *     entryType: "article",
 *   }
 */

const LATEX_REPLACEMENTS = [
  [/\\"a|\{\\"a\}|\\"{a}/g, "ä"],
  [/\\"o|\{\\"o\}|\\"{o}/g, "ö"],
  [/\\"u|\{\\"u\}|\\"{u}/g, "ü"],
  [/\\"A|\{\\"A\}|\\"{A}/g, "Ä"],
  [/\\"O|\{\\"O\}|\\"{O}/g, "Ö"],
  [/\\"U|\{\\"U\}|\\"{U}/g, "Ü"],
  [/\\ss\b|\{\\ss\}/g, "ß"],
  [/\\'e|\{\\'e\}|\\'{e}/g, "é"],
  [/\\'a|\{\\'a\}|\\'{a}/g, "á"],
  [/\\'o|\{\\'o\}|\\'{o}/g, "ó"],
  [/\\'i|\{\\'i\}|\\'{i}/g, "í"],
  [/\\`e|\{\\`e\}|\\`{e}/g, "è"],
  [/\\`a|\{\\`a\}|\\`{a}/g, "à"],
  [/\\c\{c\}/g, "ç"],
  [/\\~n|\{\\~n\}|\\~{n}/g, "ñ"],
  [/\\&/g, "&"],
  [/---/g, "—"],
  [/--/g, "–"],
  [/~/g, " "],
];

export function cleanLatex(raw) {
  let s = String(raw || "").trim();
  for (const [re, rep] of LATEX_REPLACEMENTS) {
    s = s.replace(re, rep);
  }
  // Strip protective BibTeX curly braces while preserving content
  s = s.replace(/[{}]/g, "");
  return s.replace(/\s+/g, " ").trim();
}

function formatAuthors(rawAuthor) {
  const raw = String(rawAuthor || "").trim();
  if (!raw) return "";
  const authors = raw
    .split(/\s+and\s+/i)
    .map((a) => {
      const trimmed = a.trim();
      if (!trimmed) return "";
      // Atomic braced name (e.g. "{Lang-Auinger Claudia}" or "{BCDH}") -> preserve without inverting
      if (trimmed.startsWith("{") && trimmed.endsWith("}") && !trimmed.slice(1, -1).includes("}")) {
        return cleanLatex(trimmed);
      }
      const t = cleanLatex(trimmed);
      if (t.includes(",")) {
        const [family, given] = t.split(",").map((p) => p.trim());
        const initials = (given || "")
          .split(/\s+/)
          .filter(Boolean)
          .map((w) => `${w[0]}.`)
          .join(" ");
        return initials ? `${family}, ${initials}` : family;
      }
      const parts = t.split(/\s+/);
      if (parts.length < 2) return t;
      const family = parts.pop();
      const initials = parts.map((w) => `${w[0]}.`).join(" ");
      return `${family}, ${initials}`;
    })
    .filter(Boolean);
  return authors.join(" – ");
}

function parseBibtexFields(body) {
  const fields = {};
  let i = 0;
  const len = body.length;

  while (i < len) {
    while (i < len && /[\s,]/.test(body[i])) i++;
    if (i >= len) break;

    // Read field name
    const nameStart = i;
    while (i < len && /[a-zA-Z0-9_-]/.test(body[i])) i++;
    const key = body.slice(nameStart, i).trim().toLowerCase();
    while (i < len && /\s/.test(body[i])) i++;
    if (!key || body[i] !== "=") {
      // Skip to next comma if malformed
      while (i < len && body[i] !== ",") i++;
      continue;
    }
    i++; // skip '='
    while (i < len && /\s/.test(body[i])) i++;

    let val = "";
    if (body[i] === "{") {
      let depth = 0;
      const valStart = i + 1;
      while (i < len) {
        if (body[i] === "{") depth++;
        else if (body[i] === "}") {
          depth--;
          if (depth === 0) {
            val = body.slice(valStart, i);
            i++;
            break;
          }
        }
        i++;
      }
    } else if (body[i] === '"') {
      i++;
      const valStart = i;
      while (i < len) {
        if (body[i] === '"' && body[i - 1] !== "\\") {
          val = body.slice(valStart, i);
          i++;
          break;
        }
        i++;
      }
    } else {
      const valStart = i;
      while (i < len && body[i] !== "," && body[i] !== "\n" && body[i] !== "\r") i++;
      val = body.slice(valStart, i).trim();
    }

    fields[key] = key === "author" || key === "editor" ? val.trim() : cleanLatex(val);
  }
  return fields;
}

/**
 * Parses a BibTeX string (single or multiple entries) into HERMES reference objects.
 */
export function parseBibtexToHermesReferences(bibtexText) {
  const text = String(bibtexText || "");
  const entries = [];
  const headerRe = /@([a-zA-Z]+)\s*[{(]\s*([^,\s{}]+)\s*,/g;
  let match;

  while ((match = headerRe.exec(text)) !== null) {
    const entryType = match[1].toLowerCase();
    if (entryType === "comment" || entryType === "preamble" || entryType === "string") {
      continue;
    }
    const citationKey = match[2].trim();
    const openChar = text[match.index + match[0].indexOf(entryType) + entryType.length] === "(" ? "(" : "{";
    const closeChar = openChar === "(" ? ")" : "}";

    let depth = 1;
    let i = match.index + match[0].length;
    const bodyStart = i;
    while (i < text.length && depth > 0) {
      if (text[i] === openChar) depth++;
      else if (text[i] === closeChar) depth--;
      i++;
    }
    const body = text.slice(bodyStart, Math.max(bodyStart, i - 1));
    headerRe.lastIndex = i;

    const f = parseBibtexFields(body);
    const authors = formatAuthors(f.author || f.editor || "");
    const yearMatch = String(f.year || f.date || "").match(/\b(1[5-9]\d{2}|20\d{2})\b/);
    const year = yearMatch ? yearMatch[1] : String(f.year || "").trim();
    const title = f.title || "";
    const venue = f.journal || f.journaltitle || f.booktitle || "";
    const volIssue = [f.volume, f.number ? `(${f.number})` : ""].filter(Boolean).join("");
    const pages = f.pages || "";
    const pubPlace = [f.address || f.location, f.publisher].filter(Boolean).join(": ");

    const parts = [];
    if (authors) parts.push(authors);
    if (year) parts.push(`(${year})`);
    let citation = parts.join(" ");
    if (title) citation = citation ? `${citation}: ${title}` : title;
    if (venue) {
      const inPrefix = entryType === "incollection" || entryType === "inproceedings" ? "in: " : "";
      citation += `. ${inPrefix}${venue}`;
    }
    if (volIssue) citation += ` ${volIssue}`;
    if (pages) citation += `, ${pages}`;
    if (!venue && pubPlace) citation += `. ${pubPlace}`;
    citation = citation.replace(/\.\./g, ".").trim();

    const rawDoi = String(f.doi || "")
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
      .trim();
    const rawIsbn = String(f.isbn || "").trim();
    const rawUrl = String(f.url || "").trim();

    const appellationId = rawDoi || rawIsbn || citationKey;
    const link = rawUrl || (rawDoi ? `https://doi.org/${rawDoi}` : "");

    if (!citation && !appellationId) continue;

    entries.push({
      "appellation.name": citation || citationKey,
      "appellation.id": appellationId,
      link,
      relationType: "References",
      citationKey,
      entryType,
    });
  }

  return entries;
}
