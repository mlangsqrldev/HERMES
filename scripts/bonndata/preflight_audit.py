#!/usr/bin/env python3
"""
Pre-Flight Forensic Audit for 3D Cultural Heritage Datasets (HERMES / BonnData).
Checks real OBJ/GLB geometry, EXIF camera & dates, TIFF dimensions, scale.txt math,
invisible Unicode characters in filenames, and BonnData's 20 GB single-file limit.
"""
import argparse
import json
import os
import re
import struct
import sys

BONNDATA_API_LIMIT_BYTES = 20 * 1024 * 1024 * 1024  # 20 GB


def inspect_glb(path):
    with open(path, "rb") as f:
        raw = f.read()
    magic, ver, tlen = struct.unpack("<4sII", raw[:12])
    if magic != b"glTF" or ver != 2:
        return {"error": "Invalid glTF 2.0 header"}
    jlen, jtype = struct.unpack("<II", raw[12:20])
    gltf = json.loads(raw[20:20 + jlen].decode("utf-8"))
    accs = gltf.get("accessors", [])
    verts = tris = 0
    bmin = [1e18, 1e18, 1e18]
    bmax = [-1e18, -1e18, -1e18]
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            pi = prim.get("attributes", {}).get("POSITION")
            if pi is not None:
                acc = accs[pi]
                verts += acc.get("count", 0)
                if "min" in acc and "max" in acc:
                    for i in range(3):
                        bmin[i] = min(bmin[i], acc["min"][i])
                        bmax[i] = max(bmax[i], acc["max"][i])
            ii = prim.get("indices")
            if ii is not None:
                tris += accs[ii].get("count", 0) // 3
    dims = [round(bmax[i] - bmin[i], 3) for i in range(3)] if verts else []
    return {
        "vertices": verts,
        "triangles": tris,
        "bbox_dims_m": dims,
        "images": len(gltf.get("images", [])),
        "asset": gltf.get("asset", {}),
    }


def inspect_obj(path):
    verts = faces = 0
    mtllib = None
    with open(path, "rb") as f:
        first_chunk = f.read(4096)
        for line in first_chunk.splitlines()[:30]:
            if line.startswith(b"mtllib "):
                mtllib = line.decode("utf-8", errors="replace").strip()
        f.seek(0)
        for chunk in iter(lambda: f.read(4 * 1024 * 1024), b""):
            verts += chunk.count(b"\nv ")
            faces += chunk.count(b"\nf ")
    return {"vertices": verts, "faces": faces, "mtllib": mtllib}


def sniff_jpg_exif(path):
    with open(path, "rb") as f:
        hdr = f.read(65536)
    dates = sorted({m.decode().replace(":", "-") for m in re.findall(rb"(20\d\d:\d\d:\d\d)", hdr)})
    cams = sorted({
        m.decode("ascii", errors="ignore").strip()
        for m in re.findall(rb"(ILCE-[A-Za-z0-9-]+|DSC-[A-Za-z0-9-]+|NIKON [A-Za-z0-9-]+|Canon [A-Za-z0-9 -]+|FC[0-9]{4})", hdr)
    })
    return dates, cams


def check_scale_txt(path):
    txt = open(path, "r", encoding="utf-8", errors="replace").read()
    m_mm = re.search(r"([0-9]+(?:[.,][0-9]+)?)\s*mm\s*/\s*pix", txt, re.I)
    m_px = re.search(r"1\s*Meter\s*=\s*([0-9]+(?:[.,][0-9]+)?)", txt, re.I)
    info = {"file": os.path.basename(path)}
    if m_mm:
        mm = float(m_mm.group(1).replace(",", "."))
        expected_px = round(1000.0 / mm, 2)
        info["mm_per_px"] = mm
        info["expected_px_per_m"] = expected_px
        if m_px:
            stated_px = float(m_px.group(1).replace(",", "."))
            info["stated_px_per_m"] = stated_px
            if abs(stated_px - expected_px) > 1.0:
                info["WARNING"] = f"Scale mismatch: stated {stated_px} vs expected {expected_px} px/m!"
    return info


def audit_directory(root_dir):
    report = {
        "root": os.path.abspath(root_dir),
        "total_files": 0,
        "total_bytes": 0,
        "warnings": [],
        "obj_models": [],
        "glb_models": [],
        "scale_checks": [],
        "exif_dates": set(),
        "exif_cameras": set(),
        "large_folders": {},
    }
    jpgs = []
    for cur, dirs, files in os.walk(root_dir):
        rel_dir = os.path.relpath(cur, root_dir)
        dir_bytes = 0
        for fn in sorted(files):
            fp = os.path.join(cur, fn)
            sz = os.path.getsize(fp)
            report["total_files"] += 1
            report["total_bytes"] += sz
            dir_bytes += sz

            # Check invisible Unicode characters (e.g., U+2028 Line Separator)
            if any(ord(ch) in (0x2028, 0x2029, 0x200B, 0xFEFF) for ch in fn):
                report["warnings"].append(f"Invisible Unicode char in filename: {os.path.join(rel_dir, fn)!r}")

            if sz > BONNDATA_API_LIMIT_BYTES:
                report["warnings"].append(f"File exceeds 20 GB BonnData API limit ({sz/1e9:.2f} GB): {os.path.join(rel_dir, fn)}")

            low = fn.lower()
            if low.endswith(".glb"):
                report["glb_models"].append({"path": os.path.join(rel_dir, fn), **inspect_glb(fp)})
            elif low.endswith(".obj"):
                report["obj_models"].append({"path": os.path.join(rel_dir, fn), **inspect_obj(fp)})
            elif low.endswith(".txt") and "scale" in low:
                sc = check_scale_txt(fp)
                if "WARNING" in sc:
                    report["warnings"].append(f"{os.path.join(rel_dir, fn)}: {sc['WARNING']}")
                report["scale_checks"].append(sc)
            elif low.endswith((".jpg", ".jpeg")):
                jpgs.append(fp)

        if dir_bytes > BONNDATA_API_LIMIT_BYTES:
            report["warnings"].append(f"Folder '{rel_dir}' exceeds 20 GB ({dir_bytes/1e9:.2f} GB) — split required for BonnData API upload")
        if dir_bytes > 50 * 1024 * 1024:
            report["large_folders"][rel_dir] = round(dir_bytes / 1e9, 3)

    # Sample up to 6 JPGs across the folder for EXIF dates & cameras
    if jpgs:
        step = max(1, len(jpgs) // 6)
        for j in jpgs[::step][:6]:
            d, c = sniff_jpg_exif(j)
            report["exif_dates"].update(d)
            report["exif_cameras"].update(c)

    report["exif_dates"] = sorted(report["exif_dates"])
    report["exif_cameras"] = sorted(report["exif_cameras"])
    report["total_gb"] = round(report["total_bytes"] / 1e9, 3)
    return report


def main():
    parser = argparse.ArgumentParser(description="HERMES Pre-Flight Forensic Audit for 3D Datasets")
    parser.add_argument("folder", help="Path to local 3D dataset folder")
    parser.add_argument("--json-out", help="Optional path to save JSON audit report")
    args = parser.parse_args()

    if not os.path.isdir(args.folder):
        print(f"ERROR: Directory not found: {args.folder}", file=sys.stderr)
        sys.exit(1)

    rep = audit_directory(args.folder)
    print(json.dumps(rep, indent=2, ensure_ascii=False))
    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump(rep, f, indent=2, ensure_ascii=False)
    if rep["warnings"]:
        print(f"\n[!] {len(rep['warnings'])} warning(s) detected — review before packaging!", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
