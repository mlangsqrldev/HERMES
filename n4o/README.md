# NFDI4Objects Knowledge Graph Linked Open Data Feed (BCDH / BonnData)

This directory contains the automatically harvested **CIDOC CRM (ISO 21127) + CRMdig + DCAT/VoID** Linked Open Data feed of all published 3D cultural heritage datasets in the **Bonn Center for Digital Humanities (BCDH)** collection on [BonnData](https://bonndata.uni-bonn.de/dataverse/bcdh) (University of Bonn).

## Live Feed Endpoints (Updated Daily via GitHub Actions)

- **VoID / DCAT Collection Descriptor:** `https://raw.githubusercontent.com/mlangsqrldev/HERMES/main/n4o/void.ttl`
- **RDF Turtle Dump (CIDOC CRM + CRMdig):** `https://raw.githubusercontent.com/mlangsqrldev/HERMES/main/n4o/bcdh-n4o-graph.ttl`
- **JSON-LD Dump:** `https://raw.githubusercontent.com/mlangsqrldev/HERMES/main/n4o/bcdh-n4o-graph.jsonld`
- **Harvest Statistics (JSON):** `https://raw.githubusercontent.com/mlangsqrldev/HERMES/main/n4o/harvest_stats.json`

## Semantic Model

- **Cultural Heritage Objects:** `crm:E22_Human-Made_Object` with `crm:E42_Identifier` (inventory numbers, MuseumPlus `obj-ha:*`), `owl:sameAs` / `rdfs:seeAlso` (`https://id.smb.museum/object/...`), Getty AAT `crm:E55_Type`, spatial `crm:E53_Place`, literature `crm:E31_Document` (DOI/ISBN), and `crm:E78_Curated_Holding` collection links.
- **3D Digitization Events:** `crmdig:D2_Digitization_Process` linked to `crm:E21_Person` / `crm:E74_Group` (ORCID, GND, ISIL/lobid), `crmdig:D14_Software`, `crm:E52_Time-Span`, and DFG GEPRIS project URIs.
- **Digital Objects & Provenance Chains:** `crmdig:D1_Digital_Object` / `crmdig:D9_Data_Object` / `dcat:Distribution` carrying BonnData Dataset-DOIs, File-DOIs, MD5 checksums (`spdx:Checksum`), licences, DAP 1–5 notes, and `crmdig:D3_Formal_Derivation` derivation chains (Images + References → High-Poly → Low-Poly GLB & Orthophotos).

## Metadata Licence
The RDF metadata feed itself is published under **CC0 1.0 Universal** (`https://creativecommons.org/publicdomain/zero/1.0/`). Individual 3D research datasets carry their respective Creative Commons licences (`CC BY 4.0`, `CC BY-NC 4.0`, `CC BY-NC-SA 4.0`) recorded via `dcterms:license`.
