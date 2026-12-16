# HERMES BonnData & RFC 8493 BagIt CLI Toolkit

Reusable, token-free Python tools distilled from production 3D cultural heritage publications on BonnData (*Ostia Synagogue*, *Ta-ir-kap*, *Pestjenfi*, *Tomb of Padiniset*).

See [docs/BonnData_CARARE_BagIt_SOP.md](../../docs/BonnData_CARARE_BagIt_SOP.md) for the complete Standard Operating Procedure.

## Prerequisites
- Python 3.10+
- `lxml` (for strict CARARE 2.0.6 XSD validation: `pip install lxml`)
- `curl` (built-in on Windows 10/11, macOS, Linux — used for low-memory multi-GB streaming uploads)
- Environment variable for BonnData operations (**never hardcode API tokens in scripts**):
  - PowerShell: `$env:BONNDATA_API_TOKEN = "<your-token>"`
  - Bash/Zsh: `export BONNDATA_API_TOKEN="<your-token>"`

## Tools

| Script | Purpose |
| --- | --- |
| `preflight_audit.py` | Forensic audit of a local 3D dataset directory or ZIP set (real OBJ/GLB face/vertex counts & bounding boxes, EXIF camera & capture dates, TIFF dimensions, `scale.txt` math verification, invisible Unicode character detection, 20 GB limit check). |
| `bagit_builder.py` | RFC 8493 `.tar.gz` BagIt builder & validator library: non-destructive OBJ `#` comment provenance injection, 4-byte-aligned GLB `asset.extras` injection with binary self-check, SHA-256/SHA-512/MD5 hashing, `fetch.txt` builder, and strict `carare-v2.0.6.xsd` validation. |
| `bonndata_client.py` | Hardened Dataverse/BonnData API client: Draft creation with top-level `metadataLanguage`, streaming multipart uploads (`--form-string` safe for semicolons), MD5 verification, in-place file replacement (`forceReplace`), metadata-only file updates, dataset thumbnail upload, lock inspection, and `HTTP 429` backoff. |
| `schemas/carare-v2.0.6.xsd` | Official CARARE 2.0.6 XML Schema for offline 0-error validation. |

## Quick Examples

```powershell
# 1. Pre-flight forensic audit of a local 3D object folder
python scripts/bonndata/preflight_audit.py "H:\My_3D_Project\Object_01"

# 2. Validate a CARARE 2.0.6 XML file strictly against XSD
python scripts/bonndata/bagit_builder.py validate-xml "path\to\CARARE.xml"

# 3. Verify an RFC 8493 BagIt .tar.gz archive (tagmanifests + fetch.txt)
python scripts/bonndata/bagit_builder.py verify-bag "path\to\CARARE_BagIt.tar.gz"

# 4. Inspect a BonnData dataset's live status, locks, files & contributor affiliations
$env:BONNDATA_API_TOKEN = "<your-token>"
python scripts/bonndata/bonndata_client.py status "doi:10.60507/FK2/XXXXXX"

# 5. Set a dataset thumbnail on BonnData
python scripts/bonndata/bonndata_client.py thumbnail "doi:10.60507/FK2/XXXXXX" "path\to\thumb.jpg"
```
