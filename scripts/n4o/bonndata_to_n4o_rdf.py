#!/usr/bin/env python3
"""
Automatic BonnData -> NFDI4Objects Knowledge Graph (CIDOC CRM + CRMdig + DCAT/VoID) Harvester.
Queries the public BonnData Dataverse API (no API token required for published datasets),
transforms all published datasets under the configured dataverse subtrees (default: bcdh)
into validated RDF Turtle (.ttl), JSON-LD (.jsonld), and a VoID/DCAT collection descriptor (void.ttl)
ready for automated harvesting by the NFDI4Objects Knowledge Graph (n4o-graph-importer).
"""
import argparse
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from rdflib import BNode, Graph, Literal, Namespace, URIRef
from rdflib.namespace import DCAT, DCTERMS, FOAF, OWL, RDF, RDFS, SKOS, VOID, XSD

BONNDATA_BASE = "https://bonndata.uni-bonn.de"
USER_AGENT = "HERMES-N4O-Harvester/1.0 (+https://github.com/mlangsqrldev/HERMES)"

CRM = Namespace("http://www.cidoc-crm.org/cidoc-crm/")
CRMDIG = Namespace("http://www.ics.forth.gr/isl/CRMdig/")
SCHEMA = Namespace("https://schema.org/")
SPDX = Namespace("http://spdx.org/rdf/terms#")
N4O_LOCAL = Namespace("https://bcdh.uni-bonn.de/n4o/")

AAT_MAP = {
    "coffin": "http://vocab.getty.edu/aat/300197585",
    "anthropoid coffin": "http://vocab.getty.edu/aat/300197585",
    "mummy": "http://vocab.getty.edu/aat/300262951",
    "human remains": "http://vocab.getty.edu/aat/300262951",
    "canopic chest": "http://vocab.getty.edu/aat/300197585",
    "tomb": "http://vocab.getty.edu/aat/300005926",
    "tombs": "http://vocab.getty.edu/aat/300005926",
    "synagogue": "http://vocab.getty.edu/aat/300007590",
    "wood": "http://vocab.getty.edu/aat/300011914",
    "photogrammetry": "http://vocab.getty.edu/aat/300053580",
    "limestone": "http://vocab.getty.edu/aat/300011286",
    "marble": "http://vocab.getty.edu/aat/300011443",
    "terracotta": "http://vocab.getty.edu/aat/300010669",
    "amphora": "http://vocab.getty.edu/aat/300148696",
    "skyphos": "http://vocab.getty.edu/aat/300264989",
    "lekythos": "http://vocab.getty.edu/aat/300264935",
    "krater": "http://vocab.getty.edu/aat/300198855",
}

KNOWN_ORGS = {
    "bcdh": ("Bonn Center for Digital Humanities (BCDH), University of Bonn", "https://d-nb.info/gnd/36150-1"),
    "university of bonn": ("University of Bonn", "https://d-nb.info/gnd/36150-1"),
    "staatliche museen zu berlin": ("Staatliche Museen zu Berlin, Stiftung Preußischer Kulturbesitz", "https://lobid.org/organisations/DE-MUS-710014"),
    "ägyptisches museum und papyrussammlung": ("Ägyptisches Museum und Papyrussammlung, Staatliche Museen zu Berlin", "https://lobid.org/organisations/DE-MUS-015418"),
    "eberhard karls universität tübingen": ("Eberhard Karls Universität Tübingen", "https://d-nb.info/gnd/36187-2"),
    "university of tübingen": ("Eberhard Karls Universität Tübingen", "https://d-nb.info/gnd/36187-2"),
}


def fetch_json(url, retries=4):
    for attempt in range(1, retries + 1):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (429, 502, 503, 504) and attempt < retries:
                time.sleep(3 * attempt)
                continue
            raise
        except Exception:
            if attempt < retries:
                time.sleep(2 * attempt)
                continue
            raise


def discover_datasets(subtrees):
    seen = {}
    for tree in subtrees:
        start = 0
        per_page = 100
        while True:
            q = urllib.parse.urlencode({"q": "*", "subtree": tree, "type": "dataset", "per_page": per_page, "start": start})
            data = fetch_json(f"{BONNDATA_BASE}/api/search?{q}")["data"]
            items = data.get("items", [])
            for it in items:
                gid = it.get("global_id")
                if gid and gid not in seen:
                    seen[gid] = {
                        "doi": gid,
                        "dataverse_alias": it.get("identifier_of_dataverse", tree),
                        "dataverse_name": it.get("name_of_dataverse", tree),
                        "name": it.get("name", ""),
                    }
            start += len(items)
            if not items or start >= data.get("total_count", 0):
                break
            time.sleep(0.3)
    return list(seen.values())


def strip_html(text):
    if not text:
        return ""
    s = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    s = re.sub(r"</p>|</li>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\n{3,}", "\n\n", html.unescape(s)).strip()


def slug_uri(prefix, raw):
    h = hashlib.sha1(raw.strip().lower().encode("utf-8")).hexdigest()[:12]
    return URIRef(f"{N4O_LOCAL}{prefix}/{h}")


def normalize_orcid(val):
    if not val:
        return None
    m = re.search(r"(\d{4}-\d{4}-\d{4}-\d{3}[0-9X])", val)
    return f"https://orcid.org/{m.group(1)}" if m else None


def normalize_gnd(val):
    if not val:
        return None
    m = re.search(r"(?:gnd[:/\s]+)([0-9]+-?[0-9X])", val, re.I)
    return f"https://d-nb.info/gnd/{m.group(1)}" if m else None


def add_person_or_org(g, name, *, orcid=None, gnd=None, affiliation=None):
    orcid_uri = normalize_orcid(orcid or name)
    gnd_uri = normalize_gnd(gnd or name)
    clean_name = re.sub(r"\s*\([^)]*GND[^)]*\)", "", name).strip()
    if orcid_uri:
        uri = URIRef(orcid_uri)
    elif gnd_uri:
        uri = URIRef(gnd_uri)
    else:
        uri = slug_uri("agent", clean_name)

    is_org = any(k in clean_name.lower() for k in ["museum", "universit", "center", "institut", "parco", "stiftung", "sammlung", "bcdh"])
    g.add((uri, RDF.type, CRM.E74_Group if is_org else CRM.E21_Person))
    g.add((uri, RDFS.label, Literal(clean_name)))
    g.add((uri, FOAF.name, Literal(clean_name)))
    if orcid_uri and gnd_uri and str(uri) != gnd_uri:
        g.add((uri, OWL.sameAs, URIRef(gnd_uri)))

    if affiliation:
        aff_low = affiliation.lower()
        aff_uri = None
        for key, (canon_name, canon_uri) in KNOWN_ORGS.items():
            if key in aff_low:
                aff_uri = URIRef(canon_uri)
                g.add((aff_uri, RDF.type, CRM.E74_Group))
                g.add((aff_uri, RDFS.label, Literal(canon_name)))
                break
        if aff_uri is None:
            aff_uri = slug_uri("org", affiliation)
            g.add((aff_uri, RDF.type, CRM.E74_Group))
            g.add((aff_uri, RDFS.label, Literal(affiliation)))
        g.add((aff_uri, CRM.P107_has_current_or_former_member, uri))
    return uri


def field_map(block):
    out = {}
    for f in block.get("fields", []):
        out[f["typeName"]] = f["value"]
    return out


def add_dataset_to_graph(g, item_meta, ds_json, collection_uri):
    doi = item_meta["doi"]
    doi_url = f"https://doi.org/{doi.replace('doi:', '')}"
    ds_uri = URIRef(doi_url)
    obj_uri = URIRef(f"{doi_url}#object")
    act_uri = URIRef(f"{doi_url}#digitization")

    lv = ds_json.get("latestVersion", {})
    blocks = lv.get("metadataBlocks", {})
    cit = field_map(blocks.get("citation", {}))
    geo = field_map(blocks.get("geospatial", {}))

    title = cit.get("title") or item_meta["name"] or doi
    sub_alias = item_meta["dataverse_alias"]
    sub_name = item_meta["dataverse_name"]
    sub_uri = URIRef(f"{BONNDATA_BASE}/dataverse/{sub_alias}")

    # Sub-dataverse as Curated Holding / Collection
    g.add((sub_uri, RDF.type, CRM.E78_Curated_Holding))
    g.add((sub_uri, RDF.type, URIRef("http://www.w3.org/ns/dcat#DatasetSeries")))
    g.add((sub_uri, RDFS.label, Literal(sub_name)))
    g.add((collection_uri, DCAT.dataset, ds_uri))

    # 1. Cultural Heritage Object (E22_Human-Made_Object)
    g.add((obj_uri, RDF.type, CRM.E22_Human_Made_Object))
    g.add((obj_uri, RDFS.label, Literal(title, lang="en")))
    g.add((obj_uri, CRM.P46i_forms_part_of, sub_uri))

    # Identifiers (Inventory No., MuseumPlus HA ID, SMB Permalink)
    for oid in cit.get("otherId", []):
        agency = oid.get("otherIdAgency", {}).get("value", "")
        val = oid.get("otherIdValue", {}).get("value", "")
        if val:
            id_node = BNode()
            g.add((id_node, RDF.type, CRM.E42_Identifier))
            g.add((id_node, RDFS.label, Literal(f"{agency}: {val}" if agency else val)))
            g.add((id_node, CRM.P190_has_symbolic_content, Literal(val)))
            g.add((obj_uri, CRM.P1_is_identified_by, id_node))

    for ref in cit.get("otherReferences", []):
        m_smb = re.search(r"(https://id\.smb\.museum/object/\d+)", str(ref))
        if m_smb:
            smb_uri = URIRef(m_smb.group(1))
            g.add((obj_uri, OWL.sameAs, smb_uri))
            g.add((obj_uri, RDFS.seeAlso, smb_uri))

    # Topics, Keywords & Authority Alignment (HECTOR, Kerameikos.org, iDAI.chronontology, Getty AAT)
    for tc in cit.get("topicClassification", []):
        val = tc.get("topicClassValue", {}).get("value", "").strip()
        vocab = tc.get("topicClassVocab", {}).get("value", "").strip()
        vurl = (tc.get("topicClassVocabURI") or tc.get("topicClassVocabURL") or {}).get("value", "").strip()
        if not val:
            continue
        if vurl.startswith("http"):
            page_url = None
            rdf_url = vurl
            if "vocabs.bcdh.uni-bonn.de/hector/" in vurl and "uri=" in vurl:
                qs = urllib.parse.parse_qs(urllib.parse.urlparse(vurl).query)
                if qs.get("uri"):
                    rdf_url = qs["uri"][0]
                    page_url = vurl
            t_uri = URIRef(rdf_url)
            if "chronontology.dainst.org" in rdf_url or "hector_epochs" in rdf_url:
                g.add((t_uri, RDF.type, CRM.E4_Period))
                g.add((t_uri, RDFS.label, Literal(val, lang="en")))
                g.add((obj_uri, CRM.P10_falls_within, t_uri))
                g.add((ds_uri, DCTERMS.temporal, t_uri))
            else:
                g.add((t_uri, RDF.type, CRM.E55_Type))
                g.add((t_uri, RDFS.label, Literal(val, lang="en")))
                g.add((obj_uri, CRM.P2_has_type, t_uri))
            if page_url:
                g.add((t_uri, FOAF.page, URIRef(page_url)))
            if vocab:
                g.add((t_uri, SKOS.inScheme, Literal(vocab)))
        else:
            aat = AAT_MAP.get(val.lower())
            if aat:
                t_uri = URIRef(aat)
                g.add((t_uri, RDF.type, CRM.E55_Type))
                g.add((t_uri, RDFS.label, Literal(val, lang="en")))
                g.add((obj_uri, CRM.P2_has_type, t_uri))
            else:
                t_uri = slug_uri("type", val)
                g.add((t_uri, RDF.type, CRM.E55_Type))
                g.add((t_uri, RDFS.label, Literal(val)))
                g.add((obj_uri, CRM.P2_has_type, t_uri))
        g.add((ds_uri, DCAT.keyword, Literal(val)))

    for fk in cit.get("freeKeyword", []):
        raw_kw = fk.get("freeKeywordValue", {}).get("value", "")
        for kw in [x.strip() for x in raw_kw.split(",") if x.strip()]:
            g.add((ds_uri, DCAT.keyword, Literal(kw)))
            aat = AAT_MAP.get(kw.lower())
            if aat:
                g.add((obj_uri, CRM.P2_has_type, URIRef(aat)))

    for sr in cit.get("subjectRefinement", []):
        sv = sr.get("subjectRefinementValue", {}).get("value", "")
        if sv:
            g.add((ds_uri, DCTERMS.subject, Literal(sv)))

    # Spatial Coverage
    for gc in geo.get("geographicCoverage", []):
        parts = [gc.get(k, {}).get("value", "") for k in ("otherGeographicCoverage", "city", "state", "country")]
        label = ", ".join(p for p in parts if p)
        if label:
            pl_uri = slug_uri("place", label)
            g.add((pl_uri, RDF.type, CRM.E53_Place))
            g.add((pl_uri, RDFS.label, Literal(label)))
            g.add((obj_uri, CRM.P53_has_former_or_current_location, pl_uri))
            g.add((ds_uri, DCTERMS.spatial, pl_uri))

    for crs in geo.get("coordinateReferenceSystem", []):
        code = crs.get("crsCode", {}).get("value", "")
        space = crs.get("crsCodeSpace", {}).get("value", "EPSG")
        if code:
            g.add((ds_uri, DCTERMS.conformsTo, URIRef(f"http://www.opengis.net/def/crs/{space}/0/{code}")))

    # 2. Digitization Process (crmdig:D2_Digitization_Process)
    g.add((act_uri, RDF.type, CRMDIG.D2_Digitization_Process))
    g.add((act_uri, RDFS.label, Literal(f"3D Digitization of {title}", lang="en")))
    g.add((act_uri, CRMDIG.L1_digitized, obj_uri))
    g.add((act_uri, CRMDIG.L11_had_output, ds_uri))

    # Time-span
    prod_date = cit.get("productionDate")
    col_dates = cit.get("dateOfCollection", [])
    start_d = col_dates[0].get("dateOfCollectionStart", {}).get("value") if col_dates else prod_date
    end_d = col_dates[0].get("dateOfCollectionEnd", {}).get("value") if col_dates else prod_date
    if start_d or end_d:
        ts_node = BNode()
        g.add((ts_node, RDF.type, CRM.E52_Time_Span))
        if start_d:
            g.add((ts_node, CRM.P82a_begin_of_the_begin, Literal(str(start_d))))
        if end_d:
            g.add((ts_node, CRM.P82b_end_of_the_end, Literal(str(end_d))))
        g.add((act_uri, CRM.P4_has_time_span, ts_node))

    if cit.get("productionPlace"):
        pp_uri = slug_uri("place", cit["productionPlace"])
        g.add((pp_uri, RDF.type, CRM.E53_Place))
        g.add((pp_uri, RDFS.label, Literal(cit["productionPlace"])))
        g.add((act_uri, CRM.P7_took_place_at, pp_uri))

    # Authors & Contributors (with ORCID / GND / Affiliations)
    for a in cit.get("author", []):
        aname = a.get("authorName", {}).get("value", "")
        aaff = a.get("authorAffiliation", {}).get("value", "")
        aid = a.get("authorIdentifier", {}).get("value", "")
        if aname:
            p_uri = add_person_or_org(g, aname, orcid=aid, affiliation=aaff)
            g.add((act_uri, CRM.P14_carried_out_by, p_uri))
            g.add((ds_uri, DCTERMS.creator, p_uri))

    for c in cit.get("contributor", []):
        cname = c.get("contributorName", {}).get("value", "")
        ctype = c.get("contributorType", {}).get("value", "")
        if cname:
            # Extract parenthetical affiliation if present
            m_aff = re.search(r"\(([^)]+)\)", cname)
            aff = m_aff.group(1) if m_aff else None
            p_uri = add_person_or_org(g, cname, gnd=cname, affiliation=aff)
            g.add((act_uri, CRM.P14_carried_out_by, p_uri))
            g.add((ds_uri, DCTERMS.contributor, p_uri))
            if ctype:
                g.add((p_uri, SKOS.note, Literal(ctype)))

    # Software
    for sw in cit.get("software", []):
        sname = sw.get("softwareName", {}).get("value", "")
        sver = sw.get("softwareVersion", {}).get("value", "")
        if sname:
            label = f"{sname} {sver}".strip()
            sw_uri = slug_uri("software", label)
            g.add((sw_uri, RDF.type, CRMDIG.D14_Software))
            g.add((sw_uri, RDFS.label, Literal(label)))
            g.add((act_uri, CRMDIG.L23_used_software_or_firmware, sw_uri))

    # Grants (DFG GEPRIS)
    for gr in cit.get("grantNumber", []):
        agency = gr.get("grantNumberAgency", {}).get("value", "")
        val = gr.get("grantNumberValue", {}).get("value", "")
        if val:
            if "dfg" in agency.lower() and re.fullmatch(r"\d+", val.strip()):
                gr_uri = URIRef(f"https://gepris.dfg.de/gepris/projekt/{val.strip()}")
            else:
                gr_uri = slug_uri("grant", f"{agency}:{val}")
            g.add((gr_uri, RDF.type, CRM.E7_Activity))
            g.add((gr_uri, RDFS.label, Literal(f"{agency} {val}".strip())))
            g.add((act_uri, CRM.P17_was_motivated_by, gr_uri))

    # Related Publications
    for pub in cit.get("publication", []):
        pcit = pub.get("publicationCitation", {}).get("value", "")
        pid_type = pub.get("publicationIDType", {}).get("value", "")
        pid_num = pub.get("publicationIDNumber", {}).get("value", "")
        purl = pub.get("publicationURL", {}).get("value", "")
        if purl and purl.startswith("http"):
            pub_uri = URIRef(purl)
        elif pid_type.lower() == "doi" and pid_num:
            pub_uri = URIRef(f"https://doi.org/{pid_num.replace('doi:', '').strip()}")
        else:
            pub_uri = slug_uri("publication", pcit or pid_num or doi)
        g.add((pub_uri, RDF.type, CRM.E31_Document))
        if pcit:
            g.add((pub_uri, RDFS.label, Literal(pcit)))
        g.add((obj_uri, CRM.P70i_is_documented_in, pub_uri))
        g.add((ds_uri, DCTERMS.isReferencedBy, pub_uri))

    # 3. Digital Dataset (crmdig:D1_Digital_Object + dcat:Dataset)
    g.add((ds_uri, RDF.type, CRMDIG.D1_Digital_Object))
    g.add((ds_uri, RDF.type, DCAT.Dataset))
    g.add((ds_uri, DCTERMS.identifier, Literal(doi)))
    g.add((ds_uri, DCTERMS.title, Literal(title, lang="en")))
    g.add((ds_uri, CRM.P138_represents, obj_uri))
    g.add((ds_uri, DCAT.landingPage, URIRef(f"{BONNDATA_BASE}/dataset.xhtml?persistentId={doi}")))
    g.add((ds_uri, DCTERMS.publisher, URIRef("https://d-nb.info/gnd/36150-1")))

    pub_date = ds_json.get("publicationDate") or lv.get("publicationDate")
    if pub_date:
        g.add((ds_uri, DCTERMS.issued, Literal(pub_date, datatype=XSD.date)))

    lic = lv.get("license", {})
    if lic.get("uri"):
        g.add((ds_uri, DCTERMS.license, URIRef(lic["uri"].replace("http://", "https://"))))

    descs = cit.get("dsDescription", [])
    if descs:
        clean_desc = strip_html(descs[0].get("dsDescriptionValue", {}).get("value", ""))
        if clean_desc:
            g.add((ds_uri, DCTERMS.description, Literal(clean_desc, lang="en")))
            g.add((ds_uri, CRM.P3_has_note, Literal(clean_desc, lang="en")))

    # 4. Datafiles (crmdig:D9_Data_Object + dcat:Distribution + Derivation Chain!)
    role_uris = {}
    for fl in lv.get("files", []):
        df = fl.get("dataFile", {})
        fn = df.get("filename", "")
        fpid = df.get("persistentId", "")
        fid = df.get("id")
        f_uri = URIRef(f"https://doi.org/{fpid.replace('doi:', '')}") if fpid else URIRef(f"{BONNDATA_BASE}/file.xhtml?fileId={fid}")
        dl_url = f"{BONNDATA_BASE}/api/access/datafile/:persistentId?persistentId={fpid}" if fpid else f"{BONNDATA_BASE}/api/access/datafile/{fid}"

        g.add((f_uri, RDF.type, CRMDIG.D9_Data_Object))
        g.add((f_uri, RDF.type, DCAT.Distribution))
        g.add((f_uri, RDFS.label, Literal(fn)))
        g.add((f_uri, DCTERMS.title, Literal(fn)))
        if fl.get("description"):
            g.add((f_uri, DCTERMS.description, Literal(fl["description"])))
        if df.get("contentType"):
            g.add((f_uri, DCAT.mediaType, Literal(df["contentType"])))
        if df.get("filesize") is not None:
            g.add((f_uri, DCAT.byteSize, Literal(int(df["filesize"]), datatype=XSD.nonNegativeInteger)))
        g.add((f_uri, DCAT.downloadURL, URIRef(dl_url)))
        if df.get("md5"):
            cs = BNode()
            g.add((cs, RDF.type, SPDX.Checksum))
            g.add((cs, SPDX.algorithm, SPDX.checksumAlgorithm_md5))
            g.add((cs, SPDX.checksumValue, Literal(df["md5"], datatype=XSD.hexBinary)))
            g.add((f_uri, SPDX.checksum, cs))

        g.add((ds_uri, DCAT.distribution, f_uri))
        g.add((ds_uri, CRM.P106_is_composed_of, f_uri))

        low = fn.lower()
        if "highpoly" in low or "_model." in low:
            role_uris["highpoly"] = f_uri
        elif "gameready" in low or "lowpoly" in low or low.endswith(".glb"):
            role_uris["lowpoly"] = f_uri
        elif "ortho" in low:
            role_uris["orthos"] = f_uri
        elif "image" in low or "photo" in low:
            role_uris["images"] = f_uri
        elif "reference" in low or "geodetic" in low:
            role_uris["references"] = f_uri

    # Model CRMdig D3_Formal_Derivation chain (Images + References -> High-Poly -> Low-Poly & Orthos)
    if "highpoly" in role_uris and ("images" in role_uris or "references" in role_uris):
        d_hp = URIRef(f"{doi_url}#derivation-highpoly")
        g.add((d_hp, RDF.type, CRMDIG.D3_Formal_Derivation))
        g.add((d_hp, RDFS.label, Literal(f"3D Surface Reconstruction of {title}", lang="en")))
        if "images" in role_uris:
            g.add((d_hp, CRMDIG.L21_used_as_derivation_source, role_uris["images"]))
        if "references" in role_uris:
            g.add((d_hp, CRMDIG.L21_used_as_derivation_source, role_uris["references"]))
        g.add((d_hp, CRMDIG.L22_created_derivative, role_uris["highpoly"]))

    if "highpoly" in role_uris and "lowpoly" in role_uris:
        d_lp = URIRef(f"{doi_url}#derivation-lowpoly")
        g.add((d_lp, RDF.type, CRMDIG.D3_Formal_Derivation))
        g.add((d_lp, RDFS.label, Literal(f"Game-Ready / Low-Poly Derivation of {title}", lang="en")))
        g.add((d_lp, CRMDIG.L21_used_as_derivation_source, role_uris["highpoly"]))
        g.add((d_lp, CRMDIG.L22_created_derivative, role_uris["lowpoly"]))

    if "highpoly" in role_uris and "orthos" in role_uris:
        d_or = URIRef(f"{doi_url}#derivation-orthos")
        g.add((d_or, RDF.type, CRMDIG.D3_Formal_Derivation))
        g.add((d_or, RDFS.label, Literal(f"True-Scale Orthophoto Derivation of {title}", lang="en")))
        g.add((d_or, CRMDIG.L21_used_as_derivation_source, role_uris["highpoly"]))
        g.add((d_or, CRMDIG.L22_created_derivative, role_uris["orthos"]))


def build_void_graph(collection_uri, feed_base_url, dataset_count, triple_count, timestamp):
    vg = Graph()
    vg.bind("void", VOID)
    vg.bind("dcat", DCAT)
    vg.bind("dcterms", DCTERMS)
    vg.bind("foaf", FOAF)
    vg.bind("xsd", XSD)

    vg.add((collection_uri, RDF.type, VOID.Dataset))
    vg.add((collection_uri, RDF.type, DCAT.Catalog))
    vg.add((collection_uri, DCTERMS.title, Literal("Bonn Center for Digital Humanities (BCDH) – 3D Cultural Heritage Collection on BonnData (N4O Knowledge Graph Feed)", lang="en")))
    vg.add((collection_uri, DCTERMS.description, Literal(
        f"Automatically harvested CIDOC CRM & CRMdig Linked Open Data feed of {dataset_count} published 3D cultural heritage datasets from the BCDH collection on BonnData (University of Bonn), including collaborations with Ägyptisches Museum und Papyrussammlung (SMB), Museum Alte Kulturen Tübingen (MUT), Akademisches Kunstmuseum Bonn (AKM), Saqqara Saite Tombs Project (SSTP), and Ostia Antica.",
        lang="en"
    )))
    vg.add((collection_uri, DCTERMS.publisher, URIRef("https://d-nb.info/gnd/36150-1")))
    vg.add((collection_uri, DCTERMS.license, URIRef("https://creativecommons.org/publicdomain/zero/1.0/")))
    vg.add((collection_uri, DCTERMS.modified, Literal(timestamp, datatype=XSD.dateTime)))
    vg.add((collection_uri, FOAF.homepage, URIRef(f"{BONNDATA_BASE}/dataverse/bcdh")))
    vg.add((collection_uri, VOID.dataDump, URIRef(f"{feed_base_url}/bcdh-n4o-graph.ttl")))
    vg.add((collection_uri, VOID.dataDump, URIRef(f"{feed_base_url}/bcdh-n4o-graph.jsonld")))
    vg.add((collection_uri, VOID.triples, Literal(triple_count, datatype=XSD.integer)))
    vg.add((collection_uri, VOID.vocabulary, URIRef("http://www.cidoc-crm.org/cidoc-crm/")))
    vg.add((collection_uri, VOID.vocabulary, URIRef("http://www.ics.forth.gr/isl/CRMdig/")))
    vg.add((collection_uri, VOID.vocabulary, URIRef("http://www.w3.org/ns/dcat#")))
    return vg


def main():
    parser = argparse.ArgumentParser(description="Harvest public BonnData 3D collections into N4O CIDOC-CRM/CRMdig RDF")
    parser.add_argument("--subtrees", nargs="+", default=["bcdh"], help="BonnData dataverse subtrees to harvest")
    parser.add_argument("--out-dir", default="n4o", help="Output directory for .ttl, .jsonld, void.ttl, and summary")
    parser.add_argument("--feed-base-url", default="https://raw.githubusercontent.com/mlangsqrldev/HERMES/main/n4o", help="Public base URL where feed files are hosted")
    parser.add_argument("--delay", type=float, default=0.35, help="Delay between BonnData metadata calls (seconds)")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    collection_uri = URIRef(f"{args.feed_base_url}/void.ttl#bcdh-bonndata-collection")

    print(f"Discovering published datasets in subtrees: {args.subtrees} ...")
    items = discover_datasets(args.subtrees)
    print(f"Found {len(items)} published datasets.")

    g = Graph()
    g.bind("crm", CRM)
    g.bind("crmdig", CRMDIG)
    g.bind("dcat", DCAT)
    g.bind("dcterms", DCTERMS)
    g.bind("foaf", FOAF)
    g.bind("owl", OWL)
    g.bind("rdfs", RDFS)
    g.bind("skos", SKOS)
    g.bind("spdx", SPDX)
    g.bind("xsd", XSD)

    ok_count = 0
    errors = []
    sub_counts = {}

    for idx, it in enumerate(items, 1):
        doi = it["doi"]
        q = urllib.parse.quote(doi, safe="")
        try:
            ds_json = fetch_json(f"{BONNDATA_BASE}/api/datasets/:persistentId?persistentId={q}")["data"]
            add_dataset_to_graph(g, it, ds_json, collection_uri)
            ok_count += 1
            sub = it["dataverse_alias"]
            sub_counts[sub] = sub_counts.get(sub, 0) + 1
            if idx % 20 == 0 or idx == len(items):
                print(f"  [{idx}/{len(items)}] harvested {ok_count} datasets ({len(g):,} triples so far)...")
        except Exception as e:
            print(f"  [WARN] skipped {doi}: {e}")
            errors.append({"doi": doi, "error": str(e)})
        time.sleep(args.delay)

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    ttl_path = os.path.join(args.out_dir, "bcdh-n4o-graph.ttl")
    jsonld_path = os.path.join(args.out_dir, "bcdh-n4o-graph.jsonld")
    void_path = os.path.join(args.out_dir, "void.ttl")
    stats_path = os.path.join(args.out_dir, "harvest_stats.json")

    g.serialize(destination=ttl_path, format="turtle")
    g.serialize(destination=jsonld_path, format="json-ld", indent=2)

    vg = build_void_graph(collection_uri, args.feed_base_url, ok_count, len(g), now_iso)
    vg.serialize(destination=void_path, format="turtle")

    # Round-trip RDF syntax verification!
    verify_g = Graph()
    verify_g.parse(ttl_path, format="turtle")
    assert len(verify_g) == len(g), f"Turtle round-trip mismatch: {len(verify_g)} != {len(g)}"
    verify_v = Graph()
    verify_v.parse(void_path, format="turtle")

    stats = {
        "harvested_at": now_iso,
        "subtrees": args.subtrees,
        "datasets_harvested": ok_count,
        "datasets_failed": len(errors),
        "triples_total": len(g),
        "by_subdataverse": dict(sorted(sub_counts.items(), key=lambda kv: -kv[1])),
        "outputs": {
            "turtle": f"{args.feed_base_url}/bcdh-n4o-graph.ttl",
            "jsonld": f"{args.feed_base_url}/bcdh-n4o-graph.jsonld",
            "void": f"{args.feed_base_url}/void.ttl",
        },
        "errors": errors,
    }
    with open(stats_path, "w", encoding="utf-8") as f:
        json.dump(stats, f, indent=2, ensure_ascii=False)

    print(f"\n[N4O HARVEST COMPLETE] {ok_count} datasets -> {len(g):,} CIDOC-CRM/CRMdig triples (Turtle round-trip verified!)")
    print("Sub-dataverses:", json.dumps(stats["by_subdataverse"], ensure_ascii=False))
    if errors:
        print(f"Warnings: {len(errors)} dataset(s) skipped")


if __name__ == "__main__":
    main()
