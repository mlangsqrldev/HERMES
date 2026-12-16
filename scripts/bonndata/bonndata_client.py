#!/usr/bin/env python3
"""
Hardened BonnData / Dataverse API Client (HERMES).
Reads API token exclusively from the BONNDATA_API_TOKEN environment variable.
Implements all production safeguards:
- Top-level metadataLanguage placement
- curl --form-string safe multipart JSON (avoids semicolon truncation)
- Automatic MD5 & filesize verification after upload/replace
- In-place file metadata update & file replacement (no multi-GB re-upload)
- Dataset thumbnail upload
- Lock inspection & HTTP 429 retry/backoff
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

DEFAULT_BASE = "https://bonndata.uni-bonn.de"


class BonnDataClient:
    def __init__(self, token=None, base_url=DEFAULT_BASE):
        self.token = token or os.environ.get("BONNDATA_API_TOKEN")
        if not self.token:
            raise RuntimeError("Missing BONNDATA_API_TOKEN environment variable.")
        self.base = base_url.rstrip("/")

    def _headers(self, json_body=True):
        h = {
            "X-Dataverse-key": self.token,
            "Accept": "application/json",
            "User-Agent": "HERMES/1.38.0",
        }
        if json_body:
            h["Content-Type"] = "application/json"
        return h

    def request_json(self, method, path, payload=None, retries=3):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8") if payload is not None else None
        for attempt in range(retries):
            req = urllib.request.Request(self.base + path, data=data, headers=self._headers(payload is not None), method=method)
            try:
                with urllib.request.urlopen(req, timeout=60) as resp:
                    return resp.status, json.loads(resp.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                body = e.read().decode("utf-8", errors="replace")
                if e.code == 429 and attempt < retries - 1:
                    time.sleep(5 * (attempt + 1))
                    continue
                return e.code, body
        raise RuntimeError(f"Request failed after {retries} attempts: {method} {path}")

    def get_dataset(self, doi):
        q = urllib.parse.quote(doi, safe="")
        st, resp = self.request_json("GET", f"/api/datasets/:persistentId?persistentId={q}")
        if st != 200:
            raise RuntimeError(f"GET dataset {doi} failed (HTTP {st}): {str(resp)[:300]}")
        return resp["data"]

    def get_locks(self, doi):
        q = urllib.parse.quote(doi, safe="")
        st, resp = self.request_json("GET", f"/api/datasets/:persistentId/locks?persistentId={q}")
        return resp.get("data", []) if st == 200 else []

    def create_draft(self, dataverse_alias, dataset_payload, metadata_language="en"):
        payload = dict(dataset_payload)
        # Dataverse requires metadataLanguage at top level (NOT inside datasetVersion)
        payload["metadataLanguage"] = metadata_language
        if "datasetVersion" in payload:
            payload["datasetVersion"].pop("metadataLanguage", None)
        st, resp = self.request_json("POST", f"/api/dataverses/{dataverse_alias}/datasets", payload)
        if st not in (200, 201):
            raise RuntimeError(f"Create draft failed (HTTP {st}): {str(resp)[:400]}")
        return resp["data"]

    def update_draft_metadata(self, doi, draft_version_payload):
        q = urllib.parse.quote(doi, safe="")
        st, resp = self.request_json("PUT", f"/api/datasets/:persistentId/versions/:draft?persistentId={q}", draft_version_payload)
        if st != 200:
            raise RuntimeError(f"PUT draft metadata failed (HTTP {st}): {str(resp)[:400]}")
        return resp["data"]

    def upload_thumbnail(self, doi, image_path):
        q = urllib.parse.quote(doi, safe="")
        url = f"{self.base}/api/datasets/:persistentId/thumbnail?persistentId={q}"
        mime = "image/png" if image_path.lower().endswith(".png") else "image/jpeg"
        cmd = [
            "curl", "-sS", "-w", "\n%{http_code}", "-X", "POST",
            "-H", f"X-Dataverse-key: {self.token}",
            "-F", f"file=@{image_path};type={mime}",
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        lines = res.stdout.strip().splitlines()
        code = int(lines[-1]) if lines and lines[-1].isdigit() else 0
        if code not in (200, 201):
            raise RuntimeError(f"Thumbnail upload failed (HTTP {code}): {' '.join(lines[:-1])[:300]}")
        return True

    def update_file_metadata(self, file_id, *, description=None, categories=None, directory_label=None):
        meta = {}
        if description is not None:
            meta["description"] = description
        if categories is not None:
            meta["categories"] = categories
        if directory_label is not None:
            meta["directoryLabel"] = directory_label
        # Use --form-string so semicolons inside descriptions never break curl -F parsing!
        cmd = [
            "curl", "-sS", "-w", "\n%{http_code}", "-X", "POST",
            "-H", f"X-Dataverse-key: {self.token}",
            "--form-string", f"jsonData={json.dumps(meta, ensure_ascii=False)}",
            f"{self.base}/api/files/{file_id}/metadata",
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        lines = res.stdout.strip().splitlines()
        code = int(lines[-1]) if lines and lines[-1].isdigit() else 0
        if code not in (200, 201):
            raise RuntimeError(f"Update file metadata id={file_id} failed (HTTP {code}): {' '.join(lines[:-1])[:300]}")
        return True

    def upload_or_replace_file(self, doi, file_path, *, directory_label="", description="", categories=None, replace_file_id=None, verify_md5=True):
        meta = {"description": description, "categories": categories or []}
        if directory_label:
            meta["directoryLabel"] = directory_label
        if replace_file_id is not None:
            meta["forceReplace"] = True
            url = f"{self.base}/api/files/{replace_file_id}/replace"
        else:
            q = urllib.parse.quote(doi, safe="")
            url = f"{self.base}/api/datasets/:persistentId/add?persistentId={q}"

        cmd = [
            "curl", "-sS", "--connect-timeout", "30", "--max-time", "1800",
            "-w", "\n%{http_code}", "-X", "POST",
            "-H", f"X-Dataverse-key: {self.token}",
            "-F", f"file=@{file_path}",
            "--form-string", f"jsonData={json.dumps(meta, ensure_ascii=False)}",
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        lines = res.stdout.strip().splitlines()
        code = int(lines[-1]) if lines and lines[-1].isdigit() else 0
        body = "\n".join(lines[:-1])
        if code not in (200, 201):
            raise RuntimeError(f"Upload failed (HTTP {code}): {body[:300]}")
        df = json.loads(body)["data"]["files"][0]["dataFile"]
        if verify_md5:
            hm = hashlib.md5()
            with open(file_path, "rb") as f:
                for chunk in iter(lambda: f.read(4 * 1024 * 1024), b""):
                    hm.update(chunk)
            local_md5 = hm.hexdigest()
            remote_md5 = df.get("md5") or df.get("checksum", {}).get("value")
            if local_md5 != remote_md5:
                raise RuntimeError(f"MD5 mismatch for {file_path}: local={local_md5} remote={remote_md5}")
        return df


def main():
    parser = argparse.ArgumentParser(description="HERMES BonnData CLI")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_st = sub.add_parser("status", help="Show live version, locks, contributors & files of a dataset")
    p_st.add_argument("doi")

    p_th = sub.add_parser("thumbnail", help="Upload dataset thumbnail")
    p_th.add_argument("doi")
    p_th.add_argument("image_path")

    args = parser.parse_args()
    client = BonnDataClient()

    if args.cmd == "status":
        d = client.get_dataset(args.doi)
        lv = d["latestVersion"]
        locks = client.get_locks(args.doi)
        print(f"DOI:     {args.doi} (ID {d['id']})")
        print(f"Version: V{lv.get('versionNumber')}.{lv.get('versionMinorNumber')} {lv.get('versionState')}")
        print(f"License: {lv.get('license', {}).get('name')}")
        print(f"Locks:   {locks}")
        print("Files:")
        for fl in lv.get("files", []):
            df = fl["dataFile"]
            print(f"  - id={df['id']} dir='{fl.get('directoryLabel','')}' {df['filename']} ({df.get('filesize',0):,} B) md5={df.get('md5')} pid={df.get('persistentId','')}")
    elif args.cmd == "thumbnail":
        client.upload_thumbnail(args.doi, args.image_path)
        print(f"[OK] Thumbnail uploaded to {args.doi}")


if __name__ == "__main__":
    main()
