/**
 * Public ORCID v3.0 Search & Profile Resolver
 *
 * Uses the official CORS-enabled ORCID Public API (`https://pub.orcid.org/v3.0/`)
 * to search researchers by name, affiliation, or exact ORCID ID and extract
 * full profile fields (full name, canonical ORCID URI, primary institution,
 * and publicly visible email address).
 */

const ORCID_API_BASE = "https://pub.orcid.org/v3.0";

export const extractOrcidId = (raw) => {
  const m = String(raw || "").match(/\b(\d{4}-\d{4}-\d{4}-\d{3}[\dX])\b/i);
  return m ? m[1].toUpperCase() : "";
};

export const formatOrcidUri = (orcidId) => {
  const clean = extractOrcidId(orcidId);
  return clean ? `https://orcid.org/${clean}` : "";
};

export const normalizeOrcidExpandedItem = (item) => {
  if (!item || typeof item !== "object") return null;
  const orcid = extractOrcidId(item["orcid-id"] || item.orcid || "");
  if (!orcid) return null;

  const credit = String(item["credit-name"] || "").trim();
  const given = String(item["given-names"] || "").trim();
  const family = String(item["family-names"] || "").trim();
  const name = credit || [given, family].filter(Boolean).join(" ").trim() || orcid;

  const emails = Array.isArray(item.email)
    ? item.email.map((e) => String(e || "").trim()).filter(Boolean)
    : [];
  const institutions = Array.isArray(item["institution-name"])
    ? item["institution-name"].map((i) => String(i || "").trim()).filter(Boolean)
    : [];

  return {
    orcid,
    id: `https://orcid.org/${orcid}`,
    name,
    email: emails[0] || "",
    emails,
    organization: institutions[0] || "",
    institutions,
  };
};

/**
 * Searches ORCID Public API v3.0 expanded-search endpoint.
 * Supports free-text queries ("Matthias Lang Bonn") and exact ORCID IDs/URLs.
 */
export async function searchOrcidPersons(query, { rows = 8, signal } = {}) {
  const trimmed = String(query || "").trim();
  if (trimmed.length < 2) return [];

  const exactId = extractOrcidId(trimmed);
  const qParam = exactId ? `orcid:${exactId}` : trimmed;
  const url = `${ORCID_API_BASE}/expanded-search/?q=${encodeURIComponent(qParam)}&rows=${rows}`;

  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new Error(`ORCID API HTTP ${res.status}`);
  }
  const data = await res.json();
  const rawList = Array.isArray(data?.["expanded-result"])
    ? data["expanded-result"]
    : [];

  return rawList.map(normalizeOrcidExpandedItem).filter(Boolean);
}

/**
 * Fetches full public ORCID record details to enrich email & latest employment
 * affiliation if they were not already returned in expanded-search.
 */
export async function fetchOrcidPersonDetails(orcidOrUri) {
  const orcid = extractOrcidId(orcidOrUri);
  if (!orcid) return null;

  const res = await fetch(`${ORCID_API_BASE}/${orcid}/record`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return null;
  const rec = await res.json();

  const nameObj = rec?.person?.name || {};
  const credit = String(nameObj["credit-name"]?.value || "").trim();
  const given = String(nameObj["given-names"]?.value || "").trim();
  const family = String(nameObj["family-name"]?.value || "").trim();
  const name = credit || [given, family].filter(Boolean).join(" ").trim();

  const emailList = Array.isArray(rec?.person?.emails?.email)
    ? rec.person.emails.email
    : [];
  const primaryEmail =
    emailList.find((e) => e?.primary && e?.email)?.email ||
    emailList.find((e) => e?.email)?.email ||
    "";

  const empGroups =
    rec?.["activities-summary"]?.employments?.["affiliation-group"] || [];
  let organization = "";
  for (const grp of empGroups) {
    const summaries = Array.isArray(grp?.summaries) ? grp.summaries : [];
    const emp = summaries[0]?.["employment-summary"];
    const orgName = String(emp?.organization?.name || "").trim();
    if (orgName) {
      organization = orgName;
      break;
    }
  }

  return {
    orcid,
    id: `https://orcid.org/${orcid}`,
    name,
    email: String(primaryEmail || "").trim(),
    organization,
  };
}
