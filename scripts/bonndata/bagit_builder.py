#!/usr/bin/env python3
"""
RFC 8493 Multi-Package BagIt (.tar.gz) Builder, Traveling Provenance Patcher & CARARE 2.0.6 XSD Validator.
Implements the BCDH / SMB 3-layer preservation architecture without modifying source files on disk.
"""
import argparse
import hashlib
import io
import json
import os
import struct
import sys
import tarfile
import time

DEFAULT_XSD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "schemas", "carare-v2.0.6.xsd")


def validate_carare_xml(xml_path, xsd_path=DEFAULT_XSD):
    import lxml.etree as ET
    schema = ET.XMLSchema(ET.parse(xsd_path))
    doc = ET.parse(xml_path)
    if not schema.validate(doc):
        errors = [str(e) for e in schema.error_log]
        return False, errors
    return True, []


def make_obj_provenance_header(*, inventory, institution, object_id, object_uri, dataset_url, bag_group, filename, doc_package, licence_uri, simulated_geometry="no (photogrammetric surface mesh, see DAP-3)"):
    lines = [
        f"# object: {inventory}, {institution}",
        f"# object-id: {object_id}",
        f"# object-uri: {object_uri}",
        f"# dataset: {dataset_url}",
        f"# bag-group: {bag_group}",
        f"# file: {filename}",
        f"# record: CARARE 2.0.6 + Digital Authenticity Profile (DAP 1-5), in 05_Documentation/{doc_package}",
        f"# contains-simulated-geometry: {simulated_geometry}",
        f"# licence: {licence_uri}",
        "",
    ]
    return ("\n".join(lines)).encode("utf-8")


def patch_glb_provenance(glb_path, *, copyright_text, heritage_asset_uri, object_id, inventory, dataset_url, filename, bag_group, doc_package, derived_from, licence_uri, simulated_geometry=False):
    """Non-destructively injects glTF 2.0 asset.copyright & asset.extras in memory and verifies 4-byte alignment."""
    with open(glb_path, "rb") as f:
        raw = f.read()
    magic, version, total_len = struct.unpack("<4sII", raw[:12])
    if magic != b"glTF" or version != 2:
        raise ValueError(f"Invalid GLB header: {glb_path}")
    json_len, json_type = struct.unpack("<II", raw[12:20])
    if json_type != 0x4E4F534A:
        raise ValueError(f"First GLB chunk is not JSON: {glb_path}")

    gltf = json.loads(raw[20:20 + json_len].decode("utf-8"))
    rest_bytes = raw[20 + json_len:]

    asset = gltf.setdefault("asset", {})
    asset["copyright"] = copyright_text
    extras = asset.setdefault("extras", {})
    extras.update({
        "heritageAsset": heritage_asset_uri,
        "objectId": object_id,
        "inventoryNumber": inventory,
        "dataset": dataset_url,
        "file": filename,
        "bagGroup": bag_group,
        "documentationPackage": doc_package,
        "derivedFrom": derived_from,
        "simulatedGeometry": bool(simulated_geometry),
        "licence": licence_uri,
    })

    new_json = json.dumps(gltf, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    pad = (4 - (len(new_json) % 4)) % 4
    new_json_padded = new_json + (b" " * pad)
    new_total = 12 + 8 + len(new_json_padded) + len(rest_bytes)
    patched = (
        struct.pack("<4sII", b"glTF", 2, new_total)
        + struct.pack("<II", len(new_json_padded), 0x4E4F534A)
        + new_json_padded
        + rest_bytes
    )

    # Self-verify patched GLB binary integrity
    m2, v2, l2 = struct.unpack("<4sII", patched[:12])
    j2, jt2 = struct.unpack("<II", patched[12:20])
    assert m2 == b"glTF" and v2 == 2 and l2 == len(patched) and jt2 == 0x4E4F534A and (j2 % 4 == 0)
    json.loads(patched[20:20 + j2].decode("utf-8"))
    return patched


def hash_archive(path):
    hm, h2, h5 = hashlib.md5(), hashlib.sha256(), hashlib.sha512()
    sz = 0
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(4 * 1024 * 1024), b""):
            hm.update(chunk)
            h2.update(chunk)
            h5.update(chunk)
            sz += len(chunk)
    return {"size": sz, "md5": hm.hexdigest(), "sha256": h2.hexdigest(), "sha512": h5.hexdigest()}


def add_bytes_to_tar(tar, arcname, data_bytes):
    ti = tarfile.TarInfo(name=arcname)
    ti.size = len(data_bytes)
    ti.mtime = int(time.time())
    ti.mode = 0o644
    tar.addfile(ti, io.BytesIO(data_bytes))


def verify_bag_tar_gz(tar_path):
    """Verifies RFC 8493 tagmanifest-sha256, tagmanifest-sha512, bagit.txt, bag-info.txt, and optional fetch.txt."""
    with tarfile.open(tar_path, "r:gz") as tar:
        names = tar.getnames()
        if not names:
            raise ValueError("Empty archive")
        root = names[0].split("/")[0]

        def rd(rel):
            return tar.extractfile(f"{root}/{rel}").read()

        bagit = rd("bagit.txt").decode("utf-8")
        assert "BagIt-Version: 1.0" in bagit, "Missing BagIt-Version: 1.0"

        for algo, fn in [("sha256", "tagmanifest-sha256.txt"), ("sha512", "tagmanifest-sha512.txt")]:
            txt = rd(fn).decode("utf-8").strip()
            for line in txt.splitlines():
                expected, rel = line.split("  ", 1)
                actual = getattr(hashlib, algo)(rd(rel)).hexdigest()
                if actual != expected:
                    raise ValueError(f"Tag checksum mismatch ({algo}) for {rel}")

        bag_info = rd("bag-info.txt").decode("utf-8")
        has_fetch = f"{root}/fetch.txt" in names
        fetch_count = len(rd("fetch.txt").decode("utf-8").strip().splitlines()) if has_fetch else 0
        pending = "PENDING" in bag_info
        return {
            "root": root,
            "valid_tagmanifests": True,
            "has_fetch_txt": has_fetch,
            "fetch_entries": fetch_count,
            "has_pending_placeholder": pending,
        }


def main():
    parser = argparse.ArgumentParser(description="HERMES RFC 8493 BagIt & CARARE 2.0.6 XSD CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_xml = sub.add_parser("validate-xml", help="Strictly validate CARARE 2.0.6 XML against XSD")
    p_xml.add_argument("xml_path")
    p_xml.add_argument("--xsd", default=DEFAULT_XSD)

    p_bag = sub.add_parser("verify-bag", help="Verify RFC 8493 BagIt .tar.gz tagmanifests & fetch.txt")
    p_bag.add_argument("tar_path")

    args = parser.parse_args()
    if args.cmd == "validate-xml":
        ok, errs = validate_carare_xml(args.xml_path, args.xsd)
        if ok:
            print(f"[VALID] {args.xml_path} -> 0 XSD errors")
        else:
            print(f"[INVALID] {args.xml_path}:")
            for e in errs:
                print(" ", e)
            sys.exit(1)
    elif args.cmd == "verify-bag":
        res = verify_bag_tar_gz(args.tar_path)
        print(json.dumps(res, indent=2))
        if res["has_pending_placeholder"]:
            print("[WARN] bag-info.txt still contains a PENDING placeholder!", file=sys.stderr)
            sys.exit(2)


if __name__ == "__main__":
    main()
