use flate2::write::GzEncoder;
use flate2::Compression;
use md5::Md5;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256, Sha512};
use std::collections::BTreeMap;
use std::fs::{self, File};
use std::io::{self, Cursor, Read, Seek, SeekFrom, Write};
use std::path::{Component, Path, PathBuf};
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::task::{Context, Poll};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tar::{Builder, Header};
use tauri::{Emitter, Window};
use tokio::io::{AsyncRead, ReadBuf};
use walkdir::WalkDir;

const IO_BUF_SIZE: usize = 2 * 1024 * 1024; // 2 MiB streaming buffer

#[derive(Clone, Serialize)]
pub struct BagItProgressPayload {
    pub stage: String,
    pub package_name: String,
    pub filename: String,
    pub bytes_processed: u64,
    pub total_bytes: u64,
    pub package_bytes_processed: u64,
    pub package_total_bytes: u64,
    pub bytes_per_sec: f64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ProvenanceEmbedConfig {
    pub enabled: bool,
    pub obj_header_lines: Vec<String>,
    pub ply_comment_lines: Vec<String>,
    pub glb_copyright: Option<String>,
    pub glb_extras: Option<serde_json::Value>,
    pub normalize_single_obj_name: bool,
    pub package_object_name: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BuildDataBagRequest {
    pub source_paths: Vec<String>,
    pub output_dir: String,
    pub package_base_name: String,
    pub bag_info_template: String,
    pub provenance: Option<ProvenanceEmbedConfig>,
    #[serde(default)]
    pub include_rel_paths: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SplitChunkPlan {
    pub index: usize,
    pub file_count: u64,
    pub total_bytes: u64,
    pub label_hint: String,
    pub rel_paths: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct SourceSplitPlan {
    pub total_bytes: u64,
    pub total_files: u64,
    pub max_single_file_bytes: u64,
    pub max_single_file_rel: String,
    pub needs_split: bool,
    pub single_file_exceeds_limit: bool,
    pub chunks: Vec<SplitChunkPlan>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BonnDataTextUploadRequest {
    pub base_url: String,
    pub api_token: String,
    pub persistent_id: String,
    pub filename: String,
    pub content: String,
    pub directory_label: String,
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExternalDataPackageRef {
    pub repo_folder: String,
    pub archive_filename: String,
    pub local_archive_path: String,
    pub size_bytes: u64,
    pub sha256: String,
    pub sha512: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BuildCentralBagRequest {
    pub output_dir: String,
    pub package_base_name: String,
    pub mode: String, // "repository" | "standalone"
    pub xml_filename: String,
    pub xml_content: String,
    pub readme_content: String,
    pub bag_info_template: String,
    pub fetch_txt_content: Option<String>,
    pub data_packages: Vec<ExternalDataPackageRef>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BuiltPackageResult {
    pub archive_path: String,
    pub archive_filename: String,
    pub archive_size_bytes: u64,
    pub archive_sha256: String,
    pub archive_sha512: String,
    pub archive_md5: String,
    pub payload_bytes: u64,
    pub payload_file_count: u64,
    pub payload_oxum: String,
    pub bag_size_human: String,
    pub provenance_patched_files: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BonnDataUploadRequest {
    pub base_url: String,
    pub api_token: String,
    pub persistent_id: String,
    pub file_path: String,
    pub directory_label: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct BonnDataUploadResult {
    pub file_id: Option<u64>,
    pub persistent_id: String,
    pub filename: String,
    pub directory_label: String,
    pub filesize: u64,
    pub md5: String,
}

/// Wraps any `Write` sink and computes SHA-256, SHA-512, MD5, and exact byte count on the fly.
struct HashingWriter<W: Write> {
    inner: W,
    sha256: Sha256,
    sha512: Sha512,
    md5: Md5,
    bytes_written: u64,
}

impl<W: Write> HashingWriter<W> {
    fn new(inner: W) -> Self {
        Self {
            inner,
            sha256: Sha256::new(),
            sha512: Sha512::new(),
            md5: Md5::new(),
            bytes_written: 0,
        }
    }

    fn finalize(mut self) -> io::Result<(u64, String, String, String)> {
        self.inner.flush()?;
        let s256 = format!("{:x}", self.sha256.finalize());
        let s512 = format!("{:x}", self.sha512.finalize());
        let md5_hex = format!("{:x}", self.md5.finalize());
        Ok((self.bytes_written, s256, s512, md5_hex))
    }
}

impl<W: Write> Write for HashingWriter<W> {
    fn write(&mut self, buf: &[u8]) -> io::Result<usize> {
        let n = self.inner.write(buf)?;
        self.sha256.update(&buf[..n]);
        self.sha512.update(&buf[..n]);
        self.md5.update(&buf[..n]);
        self.bytes_written += n as u64;
        Ok(n)
    }

    fn flush(&mut self) -> io::Result<()> {
        self.inner.flush()
    }
}

/// Wraps any `Read` source and computes SHA-256 + SHA-512 + optional progress callback on the fly.
struct DualHashReader<R: Read, F: FnMut(u64)> {
    inner: R,
    sha256: Sha256,
    sha512: Sha512,
    bytes_read: u64,
    on_chunk: F,
}

impl<R: Read, F: FnMut(u64)> DualHashReader<R, F> {
    fn new(inner: R, on_chunk: F) -> Self {
        Self {
            inner,
            sha256: Sha256::new(),
            sha512: Sha512::new(),
            bytes_read: 0,
            on_chunk,
        }
    }

    fn finish(self) -> (u64, String, String) {
        (
            self.bytes_read,
            format!("{:x}", self.sha256.finalize()),
            format!("{:x}", self.sha512.finalize()),
        )
    }
}

impl<R: Read, F: FnMut(u64)> Read for DualHashReader<R, F> {
    fn read(&mut self, buf: &mut [u8]) -> io::Result<usize> {
        let n = self.inner.read(buf)?;
        if n > 0 {
            self.sha256.update(&buf[..n]);
            self.sha512.update(&buf[..n]);
            self.bytes_read += n as u64;
            (self.on_chunk)(self.bytes_read);
        }
        Ok(n)
    }
}

pub fn format_bag_size(bytes: u64) -> String {
    const KB: f64 = 1024.0;
    const MB: f64 = 1024.0 * 1024.0;
    const GB: f64 = 1024.0 * 1024.0 * 1024.0;
    let b = bytes as f64;
    if b >= GB {
        format!("{:.2} GB", b / GB)
    } else if b >= MB {
        format!("{:.2} MB", b / MB)
    } else if b >= KB {
        format!("{:.1} KB", b / KB)
    } else {
        format!("{} B", bytes)
    }
}

fn current_unix_ts() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn validate_safe_segment(name: &str, label: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(format!("{} must not be empty.", label));
    }
    if trimmed.contains("..") || trimmed.contains('/') || trimmed.contains('\\') || trimmed.contains('\0') {
        return Err(format!("Invalid characters in {}: '{}'", label, trimmed));
    }
    Ok(trimmed.to_string())
}

fn validate_safe_rel_path(rel: &str) -> Result<String, String> {
    let norm = rel.replace('\\', "/");
    let trimmed = norm.trim_matches('/');
    if trimmed.is_empty() {
        return Err("Relative path must not be empty.".to_string());
    }
    for comp in Path::new(trimmed).components() {
        match comp {
            Component::Normal(_) => {}
            _ => return Err(format!("Unsafe relative path segment: '{}'", rel)),
        }
    }
    Ok(trimmed.to_string())
}

fn hash_bytes_dual(data: &[u8]) -> (String, String) {
    let mut s256 = Sha256::new();
    s256.update(data);
    let mut s512 = Sha512::new();
    s512.update(data);
    (format!("{:x}", s256.finalize()), format!("{:x}", s512.finalize()))
}

fn append_bytes_to_tar<W: Write>(
    tar: &mut Builder<W>,
    tar_path: &str,
    data: &[u8],
    mtime: u64,
) -> Result<(), String> {
    let mut header = Header::new_gnu();
    header.set_size(data.len() as u64);
    header.set_mode(0o644);
    header.set_mtime(mtime);
    header.set_cksum();
    tar.append_data(&mut header, tar_path, Cursor::new(data))
        .map_err(|e| format!("Failed to write '{}' into tar archive: {}", tar_path, e))
}

fn build_manifest_string(entries: &BTreeMap<String, String>) -> String {
    let mut out = String::new();
    for (path, hex) in entries {
        // RFC 8493 Section 2.1.3: hex + two spaces + path (percent-encode CR/LF if present)
        let safe_path = path
            .replace('%', "%25")
            .replace('\r', "%0D")
            .replace('\n', "%0A");
        out.push_str(hex);
        out.push_str("  ");
        out.push_str(&safe_path);
        out.push('\n');
    }
    out
}

/// Scans an OBJ file in streaming fashion to detect whether it has exactly one `o ` object line.
/// Returns `Some((line_start_offset, line_end_offset_exclusive_of_newline))` only when count == 1.
fn find_single_obj_name_line(path: &Path) -> io::Result<Option<(u64, u64)>> {
    let mut file = File::open(path)?;
    let mut buf = vec![0u8; IO_BUF_SIZE];
    let mut offset: u64 = 0;
    let mut line_start: u64 = 0;
    let mut at_line_start = true;
    let mut pending_o = false;
    let mut in_o_line = false;
    let mut o_count: usize = 0;
    let mut first_span: Option<(u64, u64)> = None;

    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            if in_o_line && o_count == 1 {
                first_span = Some((line_start, offset));
            }
            break;
        }
        for &b in &buf[..n] {
            if at_line_start {
                line_start = offset;
                at_line_start = false;
                if b == b'o' {
                    pending_o = true;
                }
            } else if pending_o {
                pending_o = false;
                if b == b' ' || b == b'\t' {
                    o_count += 1;
                    if o_count > 1 {
                        return Ok(None);
                    }
                    in_o_line = true;
                }
            }
            if b == b'\n' {
                if in_o_line && o_count == 1 {
                    first_span = Some((line_start, offset));
                    in_o_line = false;
                }
                at_line_start = true;
                pending_o = false;
            }
            offset += 1;
        }
    }

    if o_count == 1 {
        Ok(first_span)
    } else {
        Ok(None)
    }
}

/// Builds a streaming reader + exact byte length for an OBJ file with provenance header comments
/// prepended (and optional safe single-mesh `o <name>` normalization). Never modifies the source file.
fn open_obj_with_provenance(
    path: &Path,
    header_lines: &[String],
    normalize_single_o: bool,
    target_obj_name: &str,
) -> Result<(u64, Box<dyn Read>), String> {
    let orig_len = fs::metadata(path)
        .map_err(|e| format!("Failed to stat OBJ '{}': {}", path.display(), e))?
        .len();

    let mut prefix = String::new();
    for line in header_lines {
        let clean = line.replace('\r', " ").replace('\n', " ");
        if clean.starts_with('#') {
            prefix.push_str(&clean);
        } else {
            prefix.push_str("# ");
            prefix.push_str(&clean);
        }
        prefix.push('\n');
    }
    let prefix_bytes = prefix.into_bytes();

    // Check UTF-8 BOM at file start so comments appear cleanly at top
    let mut f_check = File::open(path)
        .map_err(|e| format!("Failed to open OBJ '{}': {}", path.display(), e))?;
    let mut bom = [0u8; 3];
    let bom_read = f_check.read(&mut bom).unwrap_or(0);
    let bom_skip: u64 = if bom_read == 3 && bom == [0xEF, 0xBB, 0xBF] {
        3
    } else {
        0
    };

    if normalize_single_o && !target_obj_name.trim().is_empty() {
        if let Ok(Some((o_start, o_end))) = find_single_obj_name_line(path) {
            if o_start >= bom_skip && o_end >= o_start && o_end <= orig_len {
                let replacement = format!("o {}", target_obj_name.trim());
                let rep_bytes = replacement.into_bytes();

                let mut f_before = File::open(path)
                    .map_err(|e| format!("Failed to open OBJ '{}': {}", path.display(), e))?;
                f_before
                    .seek(SeekFrom::Start(bom_skip))
                    .map_err(|e| format!("Seek failed on OBJ: {}", e))?;
                let before_len = o_start - bom_skip;

                let mut f_after = File::open(path)
                    .map_err(|e| format!("Failed to open OBJ '{}': {}", path.display(), e))?;
                f_after
                    .seek(SeekFrom::Start(o_end))
                    .map_err(|e| format!("Seek failed on OBJ: {}", e))?;
                let after_len = orig_len - o_end;

                let total_len =
                    prefix_bytes.len() as u64 + before_len + rep_bytes.len() as u64 + after_len;
                let reader = Cursor::new(prefix_bytes)
                    .chain(f_before.take(before_len))
                    .chain(Cursor::new(rep_bytes))
                    .chain(f_after);
                return Ok((total_len, Box::new(reader)));
            }
        }
    }

    let mut f = File::open(path)
        .map_err(|e| format!("Failed to open OBJ '{}': {}", path.display(), e))?;
    if bom_skip > 0 {
        f.seek(SeekFrom::Start(bom_skip))
            .map_err(|e| format!("Seek failed on OBJ: {}", e))?;
    }
    let total_len = prefix_bytes.len() as u64 + (orig_len - bom_skip);
    let reader = Cursor::new(prefix_bytes).chain(f);
    Ok((total_len, Box::new(reader)))
}

/// Inserts PLY `comment ...` lines immediately after the `format ...` line in the ASCII header,
/// leaving any binary/ASCII vertex payload after `end_header` bit-for-bit untouched.
fn open_ply_with_provenance(
    path: &Path,
    comment_lines: &[String],
) -> Result<(u64, Box<dyn Read>), String> {
    let orig_len = fs::metadata(path)
        .map_err(|e| format!("Failed to stat PLY '{}': {}", path.display(), e))?
        .len();
    let mut f = File::open(path)
        .map_err(|e| format!("Failed to open PLY '{}': {}", path.display(), e))?;

    let probe_len = std::cmp::min(orig_len, 65536) as usize;
    let mut probe = vec![0u8; probe_len];
    f.read_exact(&mut probe)
        .map_err(|e| format!("Failed to read PLY header '{}': {}", path.display(), e))?;

    // Validate magic "ply" and find end of "format ..." line before "end_header"
    if !probe.starts_with(b"ply") {
        return Err(format!("'{}' is not a valid PLY file (missing 'ply' header).", path.display()));
    }
    let header_str = String::from_utf8_lossy(&probe);
    let mut insert_offset: Option<usize> = None;
    let mut pos: usize = 0;
    for line in header_str.split_inclusive('\n') {
        pos += line.len();
        let trimmed = line.trim();
        if trimmed.starts_with("format ") {
            insert_offset = Some(pos);
            break;
        }
        if trimmed == "end_header" {
            break;
        }
    }

    let split_pos = insert_offset.ok_or_else(|| {
        format!(
            "Could not locate 'format' line in PLY header of '{}'.",
            path.display()
        )
    })?;

    let mut inserted = String::new();
    for line in comment_lines {
        let clean = line.replace('\r', " ").replace('\n', " ");
        if clean.starts_with("comment ") {
            inserted.push_str(&clean);
        } else {
            inserted.push_str("comment ");
            inserted.push_str(&clean);
        }
        inserted.push('\n');
    }
    let inserted_bytes = inserted.into_bytes();
    let head_bytes = probe[..split_pos].to_vec();

    let mut f_rest = File::open(path)
        .map_err(|e| format!("Failed to reopen PLY '{}': {}", path.display(), e))?;
    f_rest
        .seek(SeekFrom::Start(split_pos as u64))
        .map_err(|e| format!("Seek failed on PLY: {}", e))?;

    let total_len =
        head_bytes.len() as u64 + inserted_bytes.len() as u64 + (orig_len - split_pos as u64);
    let reader = Cursor::new(head_bytes)
        .chain(Cursor::new(inserted_bytes))
        .chain(f_rest);
    Ok((total_len, Box::new(reader)))
}

/// Losslessly patches a glTF 2.0 binary (`.glb`) JSON chunk to inject `asset.copyright` and
/// `asset.extras`, preserving 4-byte alignment (0x20 space padding) and streaming the BIN chunk
/// completely untouched.
fn open_glb_with_provenance(
    path: &Path,
    copyright: Option<&str>,
    extras: Option<&serde_json::Value>,
) -> Result<(u64, Box<dyn Read>), String> {
    let orig_len = fs::metadata(path)
        .map_err(|e| format!("Failed to stat GLB '{}': {}", path.display(), e))?
        .len();
    if orig_len < 20 {
        return Err(format!("GLB '{}' is too small (< 20 bytes).", path.display()));
    }

    let mut f = File::open(path)
        .map_err(|e| format!("Failed to open GLB '{}': {}", path.display(), e))?;
    let mut header = [0u8; 20];
    f.read_exact(&mut header)
        .map_err(|e| format!("Failed to read GLB header '{}': {}", path.display(), e))?;

    if &header[0..4] != b"glTF" {
        return Err(format!("'{}' is not a valid GLB file (invalid magic).", path.display()));
    }
    let version = u32::from_le_bytes([header[4], header[5], header[6], header[7]]);
    if version != 2 {
        return Err(format!(
            "Unsupported GLB version {} in '{}' (expected glTF 2.0).",
            version,
            path.display()
        ));
    }
    let chunk0_len = u32::from_le_bytes([header[12], header[13], header[14], header[15]]) as u64;
    let chunk0_type = u32::from_le_bytes([header[16], header[17], header[18], header[19]]);
    if chunk0_type != 0x4E4F534A {
        return Err(format!(
            "First chunk in GLB '{}' is not a JSON chunk.",
            path.display()
        ));
    }
    if 20 + chunk0_len > orig_len {
        return Err(format!(
            "Corrupt GLB '{}': JSON chunk exceeds file length.",
            path.display()
        ));
    }

    let mut json_raw = vec![0u8; chunk0_len as usize];
    f.read_exact(&mut json_raw)
        .map_err(|e| format!("Failed to read GLB JSON chunk '{}': {}", path.display(), e))?;

    let mut root: serde_json::Value = serde_json::from_slice(&json_raw)
        .map_err(|e| format!("Failed to parse GLB JSON chunk '{}': {}", path.display(), e))?;

    let root_obj = root
        .as_object_mut()
        .ok_or_else(|| "GLB JSON root is not an object.".to_string())?;
    let asset_val = root_obj
        .entry("asset".to_string())
        .or_insert_with(|| serde_json::json!({ "version": "2.0" }));
    let asset_obj = asset_val
        .as_object_mut()
        .ok_or_else(|| "GLB 'asset' field is not a JSON object.".to_string())?;

    if let Some(cp) = copyright {
        let trimmed = cp.trim();
        if !trimmed.is_empty() {
            asset_obj.insert(
                "copyright".to_string(),
                serde_json::Value::String(trimmed.to_string()),
            );
        }
    }

    if let Some(ex) = extras {
        if let Some(new_map) = ex.as_object() {
            let target_extras = asset_obj
                .entry("extras".to_string())
                .or_insert_with(|| serde_json::json!({}));
            if let Some(existing_map) = target_extras.as_object_mut() {
                for (k, v) in new_map {
                    existing_map.insert(k.clone(), v.clone());
                }
            } else {
                *target_extras = ex.clone();
            }
        }
    }

    let mut patched_json = serde_json::to_vec(&root)
        .map_err(|e| format!("Failed to serialize patched GLB JSON: {}", e))?;
    // glTF 2.0 spec: JSON chunk must be padded with trailing spaces (0x20) to a 4-byte boundary
    while patched_json.len() % 4 != 0 {
        patched_json.push(0x20);
    }

    let bin_start = 20 + chunk0_len;
    let bin_len = orig_len - bin_start;
    let new_total_len = 20u64 + patched_json.len() as u64 + bin_len;
    if new_total_len > u32::MAX as u64 {
        return Err("Patched GLB exceeds 4 GiB glTF binary container limit.".to_string());
    }

    let mut new_prefix = Vec::with_capacity(20 + patched_json.len());
    new_prefix.extend_from_slice(b"glTF");
    new_prefix.extend_from_slice(&2u32.to_le_bytes());
    new_prefix.extend_from_slice(&(new_total_len as u32).to_le_bytes());
    new_prefix.extend_from_slice(&(patched_json.len() as u32).to_le_bytes());
    new_prefix.extend_from_slice(&0x4E4F534Au32.to_le_bytes());
    new_prefix.extend_from_slice(&patched_json);

    // `f` is already positioned right at `bin_start`!
    let reader = Cursor::new(new_prefix).chain(f);
    Ok((new_total_len, Box::new(reader)))
}

/// Collects `(relative_path_under_data, absolute_source_path)` pairs from directories and/or files.
fn collect_payload_files(source_paths: &[String]) -> Result<Vec<(String, PathBuf)>, String> {
    if source_paths.is_empty() {
        return Err("No source files or folders selected for this package.".to_string());
    }
    let mut collected: BTreeMap<String, PathBuf> = BTreeMap::new();

    for raw in source_paths {
        let p = PathBuf::from(raw);
        if !p.exists() {
            return Err(format!("Source path does not exist: '{}'", raw));
        }
        if p.is_file() {
            let fname = p
                .file_name()
                .and_then(|n| n.to_str())
                .ok_or_else(|| format!("Invalid filename: '{}'", raw))?;
            let rel = validate_safe_rel_path(fname)?;
            if collected.contains_key(&rel) {
                return Err(format!("Duplicate payload relative path: '{}'", rel));
            }
            collected.insert(rel, p);
        } else if p.is_dir() {
            for entry_res in WalkDir::new(&p).into_iter() {
                let entry = entry_res
                    .map_err(|e| format!("Failed to traverse '{}': {}", p.display(), e))?;
                let ep = entry.path();
                if ep.is_file() {
                    let rel_raw = ep
                        .strip_prefix(&p)
                        .map_err(|e| format!("Failed to resolve relative path: {}", e))?
                        .to_string_lossy()
                        .replace('\\', "/");
                    // Skip macOS / Windows junk metadata files
                    if rel_raw.ends_with("/.DS_Store")
                        || rel_raw == ".DS_Store"
                        || rel_raw.ends_with("/Thumbs.db")
                        || rel_raw == "Thumbs.db"
                    {
                        continue;
                    }
                    let rel = validate_safe_rel_path(&rel_raw)?;
                    if collected.contains_key(&rel) {
                        return Err(format!("Duplicate payload relative path: '{}'", rel));
                    }
                    collected.insert(rel, ep.to_path_buf());
                }
            }
        }
    }

    if collected.is_empty() {
        return Err("Selected source folder contains no files.".to_string());
    }

    Ok(collected.into_iter().collect())
}

fn build_data_bag_core<F>(
    req: &BuildDataBagRequest,
    mut emit_progress: F,
) -> Result<BuiltPackageResult, String>
where
    F: FnMut(&str, u64, u64, u64, u64, f64),
{
    let pkg_name = validate_safe_segment(&req.package_base_name, "package_base_name")?;
    let out_dir = PathBuf::from(&req.output_dir);
    fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Failed to create output directory '{}': {}", out_dir.display(), e))?;

    let mut payload_files = collect_payload_files(&req.source_paths)?;
    if let Some(ref subset) = req.include_rel_paths {
        let allowed: std::collections::HashSet<&str> = subset.iter().map(|s| s.as_str()).collect();
        payload_files.retain(|(rel, _)| allowed.contains(rel.as_str()));
        if payload_files.is_empty() {
            return Err("Selected split chunk contains no matching files.".to_string());
        }
    }
    let estimated_pkg_total: u64 = payload_files
        .iter()
        .map(|(_, p)| fs::metadata(p).map(|m| m.len()).unwrap_or(0))
        .sum();
    let archive_filename = format!("{}.tar.gz", pkg_name);
    let archive_path = out_dir.join(&archive_filename);

    let out_file = File::create(&archive_path).map_err(|e| {
        format!(
            "Failed to create archive '{}': {}",
            archive_path.display(),
            e
        )
    })?;
    let hashing_writer = HashingWriter::new(out_file);
    let gz = GzEncoder::new(hashing_writer, Compression::default());
    let mut tar = Builder::new(gz);
    let mtime = current_unix_ts();

    let mut manifest_256: BTreeMap<String, String> = BTreeMap::new();
    let mut manifest_512: BTreeMap<String, String> = BTreeMap::new();
    let mut payload_bytes: u64 = 0;
    let mut payload_file_count: u64 = 0;
    let mut provenance_patched_files: Vec<String> = Vec::new();
    let pkg_start = Instant::now();
    let mut pkg_bytes_done_before: u64 = 0;

    for (rel_under_data, src_path) in &payload_files {
        let ext = src_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();

        let (entry_size, reader): (u64, Box<dyn Read>) = match &req.provenance {
            Some(prov) if prov.enabled && ext == "obj" && !prov.obj_header_lines.is_empty() => {
                // Replace placeholder {{FILENAME}} with actual filename
                let fname = src_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or(rel_under_data);
                let resolved_lines: Vec<String> = prov
                    .obj_header_lines
                    .iter()
                    .map(|l| l.replace("{{FILENAME}}", fname))
                    .collect();
                let obj_name = prov
                    .package_object_name
                    .as_deref()
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or_else(|| {
                        Path::new(fname)
                            .file_stem()
                            .and_then(|s| s.to_str())
                            .unwrap_or(&pkg_name)
                    });
                let res = open_obj_with_provenance(
                    src_path,
                    &resolved_lines,
                    prov.normalize_single_obj_name,
                    obj_name,
                )?;
                provenance_patched_files.push(format!("data/{}", rel_under_data));
                res
            }
            Some(prov) if prov.enabled && ext == "ply" && !prov.ply_comment_lines.is_empty() => {
                let fname = src_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or(rel_under_data);
                let resolved_lines: Vec<String> = prov
                    .ply_comment_lines
                    .iter()
                    .map(|l| l.replace("{{FILENAME}}", fname))
                    .collect();
                let res = open_ply_with_provenance(src_path, &resolved_lines)?;
                provenance_patched_files.push(format!("data/{}", rel_under_data));
                res
            }
            Some(prov)
                if prov.enabled
                    && ext == "glb"
                    && (prov.glb_copyright.is_some() || prov.glb_extras.is_some()) =>
            {
                let fname = src_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or(rel_under_data);
                let mut extras_cloned = prov.glb_extras.clone();
                if let Some(serde_json::Value::Object(ref mut map)) = extras_cloned {
                    if let Some(serde_json::Value::String(ref mut fval)) = map.get_mut("file") {
                        if fval == "{{FILENAME}}" || fval.trim().is_empty() {
                            *fval = fname.to_string();
                        }
                    }
                }
                let res = open_glb_with_provenance(
                    src_path,
                    prov.glb_copyright.as_deref(),
                    extras_cloned.as_ref(),
                )?;
                provenance_patched_files.push(format!("data/{}", rel_under_data));
                res
            }
            _ => {
                let sz = fs::metadata(src_path)
                    .map_err(|e| format!("Failed to stat '{}': {}", src_path.display(), e))?
                    .len();
                let f = File::open(src_path)
                    .map_err(|e| format!("Failed to open '{}': {}", src_path.display(), e))?;
                (sz, Box::new(f))
            }
        };

        let mut last_emitted: u64 = 0;
        let mut last_emit_time = Instant::now() - Duration::from_secs(1);
        let mut hashing_reader = DualHashReader::new(reader, |processed| {
            let now = Instant::now();
            if processed == entry_size
                || processed.saturating_sub(last_emitted) >= (1024 * 1024)
                || now.duration_since(last_emit_time) >= Duration::from_millis(120)
            {
                last_emitted = processed;
                last_emit_time = now;
                let pkg_done = pkg_bytes_done_before + processed;
                let pkg_tot = std::cmp::max(estimated_pkg_total, pkg_done);
                let elapsed = pkg_start.elapsed().as_secs_f64().max(0.05);
                let speed = pkg_done as f64 / elapsed;
                emit_progress(rel_under_data, processed, entry_size, pkg_done, pkg_tot, speed);
            }
        });

        let tar_entry_path = format!("{}/data/{}", pkg_name, rel_under_data);
        let mut header = Header::new_gnu();
        header.set_size(entry_size);
        header.set_mode(0o644);
        header.set_mtime(mtime);
        header.set_cksum();

        tar.append_data(&mut header, &tar_entry_path, &mut hashing_reader)
            .map_err(|e| format!("Failed to archive '{}': {}", tar_entry_path, e))?;

        let (actual_bytes, h256, h512) = hashing_reader.finish();
        if actual_bytes != entry_size {
            return Err(format!(
                "Byte count mismatch while streaming '{}': expected {}, wrote {}",
                rel_under_data, entry_size, actual_bytes
            ));
        }

        let manifest_key = format!("data/{}", rel_under_data);
        manifest_256.insert(manifest_key.clone(), h256);
        manifest_512.insert(manifest_key, h512);
        payload_bytes += actual_bytes;
        pkg_bytes_done_before += actual_bytes;
        payload_file_count += 1;
        let pkg_tot = std::cmp::max(estimated_pkg_total, pkg_bytes_done_before);
        let elapsed = pkg_start.elapsed().as_secs_f64().max(0.05);
        emit_progress(
            rel_under_data,
            actual_bytes,
            entry_size,
            pkg_bytes_done_before,
            pkg_tot,
            pkg_bytes_done_before as f64 / elapsed,
        );
    }

    // Build RFC 8493 tag files
    let payload_oxum = format!("{}.{}", payload_bytes, payload_file_count);
    let bag_size_human = format_bag_size(payload_bytes);

    let bagit_txt = "BagIt-Version: 1.0\nTag-File-Character-Encoding: UTF-8\n";
    let bag_info_txt = req
        .bag_info_template
        .replace("{{PAYLOAD_OXUM}}", &payload_oxum)
        .replace("{{BAG_SIZE}}", &bag_size_human);
    let manifest_256_txt = build_manifest_string(&manifest_256);
    let manifest_512_txt = build_manifest_string(&manifest_512);

    let mut tag_256: BTreeMap<String, String> = BTreeMap::new();
    let mut tag_512: BTreeMap<String, String> = BTreeMap::new();

    for (tag_name, content) in [
        ("bagit.txt", bagit_txt.as_bytes()),
        ("bag-info.txt", bag_info_txt.as_bytes()),
        ("manifest-sha256.txt", manifest_256_txt.as_bytes()),
        ("manifest-sha512.txt", manifest_512_txt.as_bytes()),
    ] {
        let (h256, h512) = hash_bytes_dual(content);
        tag_256.insert(tag_name.to_string(), h256);
        tag_512.insert(tag_name.to_string(), h512);
        append_bytes_to_tar(&mut tar, &format!("{}/{}", pkg_name, tag_name), content, mtime)?;
    }

    let tagmanifest_256_txt = build_manifest_string(&tag_256);
    let tagmanifest_512_txt = build_manifest_string(&tag_512);
    append_bytes_to_tar(
        &mut tar,
        &format!("{}/tagmanifest-sha256.txt", pkg_name),
        tagmanifest_256_txt.as_bytes(),
        mtime,
    )?;
    append_bytes_to_tar(
        &mut tar,
        &format!("{}/tagmanifest-sha512.txt", pkg_name),
        tagmanifest_512_txt.as_bytes(),
        mtime,
    )?;

    let gz_finished = tar
        .into_inner()
        .map_err(|e| format!("Failed to finalize tar stream: {}", e))?;
    let hw = gz_finished
        .finish()
        .map_err(|e| format!("Failed to finalize gzip stream: {}", e))?;
    let (archive_size_bytes, archive_sha256, archive_sha512, archive_md5) = hw
        .finalize()
        .map_err(|e| format!("Failed to flush archive file: {}", e))?;

    Ok(BuiltPackageResult {
        archive_path: archive_path.to_string_lossy().to_string(),
        archive_filename,
        archive_size_bytes,
        archive_sha256,
        archive_sha512,
        archive_md5,
        payload_bytes,
        payload_file_count,
        payload_oxum,
        bag_size_human,
        provenance_patched_files,
    })
}

fn build_central_bag_core<F>(
    req: &BuildCentralBagRequest,
    mut emit_progress: F,
) -> Result<BuiltPackageResult, String>
where
    F: FnMut(&str, u64, u64),
{
    let pkg_name = validate_safe_segment(&req.package_base_name, "package_base_name")?;
    let xml_fname = validate_safe_segment(&req.xml_filename, "xml_filename")?;
    let is_standalone = req.mode == "standalone";

    let out_dir = PathBuf::from(&req.output_dir);
    fs::create_dir_all(&out_dir)
        .map_err(|e| format!("Failed to create output directory '{}': {}", out_dir.display(), e))?;

    let archive_filename = format!("{}.tar.gz", pkg_name);
    let archive_path = out_dir.join(&archive_filename);

    let out_file = File::create(&archive_path).map_err(|e| {
        format!(
            "Failed to create central archive '{}': {}",
            archive_path.display(),
            e
        )
    })?;
    let hashing_writer = HashingWriter::new(out_file);
    let gz = GzEncoder::new(hashing_writer, Compression::default());
    let mut tar = Builder::new(gz);
    let mtime = current_unix_ts();

    let mut manifest_256: BTreeMap<String, String> = BTreeMap::new();
    let mut manifest_512: BTreeMap<String, String> = BTreeMap::new();
    let mut payload_bytes: u64 = 0;
    let mut payload_file_count: u64 = 0;

    // 1. data/<xml_filename>
    let xml_bytes = req.xml_content.as_bytes();
    let (xml_256, xml_512) = hash_bytes_dual(xml_bytes);
    let xml_rel = format!("data/{}", xml_fname);
    append_bytes_to_tar(&mut tar, &format!("{}/{}", pkg_name, xml_rel), xml_bytes, mtime)?;
    manifest_256.insert(xml_rel.clone(), xml_256);
    manifest_512.insert(xml_rel, xml_512);
    payload_bytes += xml_bytes.len() as u64;
    payload_file_count += 1;

    // 2. data/README.txt
    let readme_bytes = req.readme_content.as_bytes();
    let (readme_256, readme_512) = hash_bytes_dual(readme_bytes);
    append_bytes_to_tar(
        &mut tar,
        &format!("{}/data/README.txt", pkg_name),
        readme_bytes,
        mtime,
    )?;
    manifest_256.insert("data/README.txt".to_string(), readme_256);
    manifest_512.insert("data/README.txt".to_string(), readme_512);
    payload_bytes += readme_bytes.len() as u64;
    payload_file_count += 1;

    // 3. Data packages (embedded in standalone mode, referenced via fetch.txt in repository mode)
    for dp in &req.data_packages {
        let folder = validate_safe_rel_path(&dp.repo_folder)?;
        let fname = validate_safe_segment(&dp.archive_filename, "archive_filename")?;
        let manifest_key = format!("data/{}/{}", folder, fname);

        if is_standalone {
            let dp_path = PathBuf::from(&dp.local_archive_path);
            let actual_size = fs::metadata(&dp_path)
                .map_err(|e| format!("Failed to stat data package '{}': {}", dp_path.display(), e))?
                .len();
            let f = File::open(&dp_path)
                .map_err(|e| format!("Failed to open data package '{}': {}", dp_path.display(), e))?;

            let mut last_emitted: u64 = 0;
            let mut hashing_reader = DualHashReader::new(f, |processed| {
                if processed == actual_size
                    || processed.saturating_sub(last_emitted) >= IO_BUF_SIZE as u64
                {
                    last_emitted = processed;
                    emit_progress(&fname, processed, actual_size);
                }
            });

            let tar_entry_path = format!("{}/{}", pkg_name, manifest_key);
            let mut header = Header::new_gnu();
            header.set_size(actual_size);
            header.set_mode(0o644);
            header.set_mtime(mtime);
            header.set_cksum();

            tar.append_data(&mut header, &tar_entry_path, &mut hashing_reader)
                .map_err(|e| format!("Failed to embed '{}': {}", tar_entry_path, e))?;

            let (written, h256, h512) = hashing_reader.finish();
            manifest_256.insert(manifest_key.clone(), h256);
            manifest_512.insert(manifest_key, h512);
            payload_bytes += written;
            payload_file_count += 1;
            emit_progress(&fname, written, actual_size);
        } else {
            // Repository mode: file is listed in manifest-* and fetch.txt, NOT embedded in data/.
            // Per RFC 8493 Section 2.2.2, Payload-Oxum still counts all manifest payload files!
            manifest_256.insert(manifest_key.clone(), dp.sha256.trim().to_lowercase());
            manifest_512.insert(manifest_key, dp.sha512.trim().to_lowercase());
            payload_bytes += dp.size_bytes;
            payload_file_count += 1;
        }
    }

    let payload_oxum = format!("{}.{}", payload_bytes, payload_file_count);
    let bag_size_human = format_bag_size(payload_bytes);

    let bagit_txt = "BagIt-Version: 1.0\nTag-File-Character-Encoding: UTF-8\n";
    let bag_info_txt = req
        .bag_info_template
        .replace("{{PAYLOAD_OXUM}}", &payload_oxum)
        .replace("{{BAG_SIZE}}", &bag_size_human);
    let manifest_256_txt = build_manifest_string(&manifest_256);
    let manifest_512_txt = build_manifest_string(&manifest_512);

    let mut tag_files: Vec<(&str, Vec<u8>)> = vec![
        ("bagit.txt", bagit_txt.as_bytes().to_vec()),
        ("bag-info.txt", bag_info_txt.as_bytes().to_vec()),
        ("manifest-sha256.txt", manifest_256_txt.as_bytes().to_vec()),
        ("manifest-sha512.txt", manifest_512_txt.as_bytes().to_vec()),
    ];

    if !is_standalone {
        if let Some(fetch_str) = &req.fetch_txt_content {
            if !fetch_str.trim().is_empty() {
                tag_files.push(("fetch.txt", fetch_str.as_bytes().to_vec()));
            }
        }
    }

    let mut tag_256: BTreeMap<String, String> = BTreeMap::new();
    let mut tag_512: BTreeMap<String, String> = BTreeMap::new();

    for (tag_name, bytes) in &tag_files {
        let (h256, h512) = hash_bytes_dual(bytes);
        tag_256.insert((*tag_name).to_string(), h256);
        tag_512.insert((*tag_name).to_string(), h512);
        append_bytes_to_tar(&mut tar, &format!("{}/{}", pkg_name, tag_name), bytes, mtime)?;
    }

    let tagmanifest_256_txt = build_manifest_string(&tag_256);
    let tagmanifest_512_txt = build_manifest_string(&tag_512);
    append_bytes_to_tar(
        &mut tar,
        &format!("{}/tagmanifest-sha256.txt", pkg_name),
        tagmanifest_256_txt.as_bytes(),
        mtime,
    )?;
    append_bytes_to_tar(
        &mut tar,
        &format!("{}/tagmanifest-sha512.txt", pkg_name),
        tagmanifest_512_txt.as_bytes(),
        mtime,
    )?;

    let gz_finished = tar
        .into_inner()
        .map_err(|e| format!("Failed to finalize central tar stream: {}", e))?;
    let hw = gz_finished
        .finish()
        .map_err(|e| format!("Failed to finalize central gzip stream: {}", e))?;
    let (archive_size_bytes, archive_sha256, archive_sha512, archive_md5) = hw
        .finalize()
        .map_err(|e| format!("Failed to flush central archive: {}", e))?;

    Ok(BuiltPackageResult {
        archive_path: archive_path.to_string_lossy().to_string(),
        archive_filename,
        archive_size_bytes,
        archive_sha256,
        archive_sha512,
        archive_md5,
        payload_bytes,
        payload_file_count,
        payload_oxum,
        bag_size_human,
        provenance_patched_files: vec![],
    })
}

#[tauri::command]
pub async fn build_data_bag_targz(
    window: Window,
    request: BuildDataBagRequest,
) -> Result<BuiltPackageResult, String> {
    let pkg_label = request.package_base_name.clone();
    tokio::task::spawn_blocking(move || {
        build_data_bag_core(
            &request,
            |filename, processed, total, pkg_done, pkg_tot, speed| {
                let _ = window.emit(
                    "bagit-progress",
                    BagItProgressPayload {
                        stage: "data-bag".to_string(),
                        package_name: pkg_label.clone(),
                        filename: filename.to_string(),
                        bytes_processed: processed,
                        total_bytes: total,
                        package_bytes_processed: pkg_done,
                        package_total_bytes: pkg_tot,
                        bytes_per_sec: speed,
                    },
                );
            },
        )
    })
    .await
    .map_err(|e| format!("Background bag builder task failed: {}", e))?
}

#[tauri::command]
pub async fn build_central_bag_targz(
    window: Window,
    request: BuildCentralBagRequest,
) -> Result<BuiltPackageResult, String> {
    let pkg_label = request.package_base_name.clone();
    tokio::task::spawn_blocking(move || {
        let start = Instant::now();
        build_central_bag_core(&request, |filename, processed, total| {
            let speed = processed as f64 / start.elapsed().as_secs_f64().max(0.05);
            let _ = window.emit(
                "bagit-progress",
                BagItProgressPayload {
                    stage: "central-bag".to_string(),
                    package_name: pkg_label.clone(),
                    filename: filename.to_string(),
                    bytes_processed: processed,
                    total_bytes: total,
                    package_bytes_processed: processed,
                    package_total_bytes: total,
                    bytes_per_sec: speed,
                },
            );
        })
    })
    .await
    .map_err(|e| format!("Background central bag builder task failed: {}", e))?
}

/// AsyncRead wrapper that emits live byte-stream upload progress & throughput to the frontend.
struct ProgressAsyncRead<R: AsyncRead + Unpin> {
    inner: R,
    filename: String,
    total_bytes: u64,
    bytes_sent: u64,
    last_emit_bytes: u64,
    last_emit_time: Instant,
    start_time: Instant,
    callback: Arc<Mutex<Box<dyn FnMut(&str, u64, u64, f64) + Send>>>,
}

impl<R: AsyncRead + Unpin> AsyncRead for ProgressAsyncRead<R> {
    fn poll_read(
        mut self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<io::Result<()>> {
        let before = buf.filled().len();
        let res = Pin::new(&mut self.inner).poll_read(cx, buf);
        if let Poll::Ready(Ok(())) = &res {
            let read_now = (buf.filled().len() - before) as u64;
            if read_now > 0 {
                self.bytes_sent += read_now;
                let now = Instant::now();
                if self.bytes_sent >= self.total_bytes
                    || self.bytes_sent.saturating_sub(self.last_emit_bytes) >= (1024 * 1024)
                    || now.duration_since(self.last_emit_time) >= Duration::from_millis(120)
                {
                    self.last_emit_bytes = self.bytes_sent;
                    self.last_emit_time = now;
                    let speed = self.bytes_sent as f64 / self.start_time.elapsed().as_secs_f64().max(0.05);
                    if let Ok(mut cb) = self.callback.lock() {
                        cb(&self.filename, self.bytes_sent, self.total_bytes, speed);
                    }
                }
            }
        }
        res
    }
}

async fn upload_file_to_bonndata_core<F>(
    request: &BonnDataUploadRequest,
    emit_progress: F,
) -> Result<BonnDataUploadResult, String>
where
    F: FnMut(&str, u64, u64, f64) + Send + 'static,
{
    let base = request.base_url.trim().trim_end_matches('/');
    if !base.starts_with("https://") && !base.starts_with("http://localhost") {
        return Err("BonnData base URL must use https://".to_string());
    }
    let token = request.api_token.trim();
    if token.is_empty() {
        return Err("BonnData API token is required.".to_string());
    }

    let file_path = PathBuf::from(&request.file_path);
    let filename = file_path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| format!("Invalid upload file path: '{}'", request.file_path))?
        .to_string();

    let total_bytes = tokio::fs::metadata(&file_path)
        .await
        .map_err(|e| format!("Failed to read file metadata '{}': {}", request.file_path, e))?
        .len();

    let file = tokio::fs::File::open(&file_path)
        .await
        .map_err(|e| format!("Failed to open '{}' for upload: {}", request.file_path, e))?;

    let cb: Arc<Mutex<Box<dyn FnMut(&str, u64, u64, f64) + Send>>> =
        Arc::new(Mutex::new(Box::new(emit_progress)));
    if let Ok(mut guard) = cb.lock() {
        guard(&filename, 0, total_bytes, 0.0);
    }

    let start_time = Instant::now();
    let progress_reader = ProgressAsyncRead {
        inner: file,
        filename: filename.clone(),
        total_bytes,
        bytes_sent: 0,
        last_emit_bytes: 0,
        last_emit_time: start_time,
        start_time,
        callback: cb.clone(),
    };

    let stream = tokio_util::io::ReaderStream::with_capacity(progress_reader, 256 * 1024);
    let body = reqwest::Body::wrap_stream(stream);

    let mime = if filename.ends_with(".tar.gz") || filename.ends_with(".tgz") {
        "application/gzip"
    } else if filename.ends_with(".glb") {
        "model/gltf-binary"
    } else {
        "application/octet-stream"
    };

    let file_part = reqwest::multipart::Part::stream_with_length(body, total_bytes)
        .file_name(filename.clone())
        .mime_str(mime)
        .map_err(|e| format!("Invalid MIME type: {}", e))?;

    let mut json_meta = serde_json::json!({
        "description": request.description,
        "categories": ["Data"],
    });
    if !request.directory_label.trim().is_empty() {
        json_meta["directoryLabel"] =
            serde_json::Value::String(request.directory_label.trim().to_string());
    }

    let form = reqwest::multipart::Form::new()
        .part("file", file_part)
        .text("jsonData", json_meta.to_string());

    let url = format!(
        "{}/api/datasets/:persistentId/add?persistentId={}",
        base,
        urlencoding_pid(&request.persistent_id)
    );

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(1800))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {}", e))?;

    let resp = client
        .post(&url)
        .header("X-Dataverse-key", token)
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Upload request failed for '{}': {}", filename, e))?;

    let status = resp.status();
    let resp_text = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read BonnData response: {}", e))?;

    let resp_json: serde_json::Value = serde_json::from_str(&resp_text).unwrap_or_default();
    if !status.is_success() || resp_json.get("status").and_then(|v| v.as_str()) != Some("OK") {
        let msg = resp_json
            .get("message")
            .and_then(|v| v.as_str())
            .unwrap_or(&resp_text);
        return Err(format!(
            "BonnData upload failed for '{}' (HTTP {}): {}",
            filename,
            status.as_u16(),
            msg.chars().take(400).collect::<String>()
        ));
    }

    let final_speed = total_bytes as f64 / start_time.elapsed().as_secs_f64().max(0.05);
    if let Ok(mut guard) = cb.lock() {
        guard(&filename, total_bytes, total_bytes, final_speed);
    }

    let first_entry = resp_json
        .pointer("/data/files/0")
        .ok_or_else(|| "BonnData response did not include uploaded file metadata.".to_string())?;
    let df = first_entry
        .get("dataFile")
        .ok_or_else(|| "BonnData response missing 'dataFile'.".to_string())?;

    Ok(BonnDataUploadResult {
        file_id: df.get("id").and_then(|v| v.as_u64()),
        persistent_id: df
            .get("persistentId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        filename: df
            .get("filename")
            .and_then(|v| v.as_str())
            .unwrap_or(&filename)
            .to_string(),
        directory_label: first_entry
            .get("directoryLabel")
            .and_then(|v| v.as_str())
            .unwrap_or(&request.directory_label)
            .to_string(),
        filesize: df.get("filesize").and_then(|v| v.as_u64()).unwrap_or(0),
        md5: df
            .get("md5")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
    })
}

#[tauri::command]
pub async fn upload_file_to_bonndata_stream(
    window: Window,
    request: BonnDataUploadRequest,
) -> Result<BonnDataUploadResult, String> {
    upload_file_to_bonndata_core(&request, move |filename, processed, total, speed| {
        let _ = window.emit(
            "bagit-progress",
            BagItProgressPayload {
                stage: "upload".to_string(),
                package_name: filename.to_string(),
                filename: filename.to_string(),
                bytes_processed: processed,
                total_bytes: total,
                package_bytes_processed: processed,
                package_total_bytes: total,
                bytes_per_sec: speed,
            },
        );
    })
    .await
}

fn urlencoding_pid(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.trim().bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' | b':' | b'/' => {
                out.push(b as char);
            }
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

/// Plans deterministic directory splitting into RFC 8493 BagIt chunks each <= `max_chunk_bytes`
/// (e.g. 18 GB to stay safely under BonnData's 20 GB API upload limit).
pub fn plan_source_split_core(
    source_paths: &[String],
    max_chunk_bytes: u64,
) -> Result<SourceSplitPlan, String> {
    let limit = max_chunk_bytes.max(1024 * 1024); // at least 1 MiB
    let payload_files = collect_payload_files(source_paths)?;

    let mut total_bytes: u64 = 0;
    let mut max_single_file_bytes: u64 = 0;
    let mut max_single_file_rel = String::new();
    let mut sized: Vec<(String, u64)> = Vec::with_capacity(payload_files.len());

    for (rel, path) in &payload_files {
        let sz = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
        total_bytes += sz;
        if sz > max_single_file_bytes {
            max_single_file_bytes = sz;
            max_single_file_rel = rel.clone();
        }
        sized.push((rel.clone(), sz));
    }

    let mut chunks: Vec<SplitChunkPlan> = Vec::new();
    let mut cur_paths: Vec<String> = Vec::new();
    let mut cur_bytes: u64 = 0;

    let flush_chunk = |chunks: &mut Vec<SplitChunkPlan>, paths: &mut Vec<String>, bytes: &mut u64| {
        if paths.is_empty() {
            return;
        }
        let first_top = paths[0].split('/').next().unwrap_or("").to_string();
        let all_same_top = !first_top.is_empty()
            && paths[0].contains('/')
            && paths.iter().all(|p| p.starts_with(&format!("{}/", first_top)));
        let idx = chunks.len() + 1;
        let label_hint = if all_same_top {
            first_top
        } else {
            format!("part{:02}", idx)
        };
        chunks.push(SplitChunkPlan {
            index: idx,
            file_count: paths.len() as u64,
            total_bytes: *bytes,
            label_hint,
            rel_paths: std::mem::take(paths),
        });
        *bytes = 0;
    };

    for (rel, sz) in sized {
        if !cur_paths.is_empty() && cur_bytes.saturating_add(sz) > limit {
            flush_chunk(&mut chunks, &mut cur_paths, &mut cur_bytes);
        }
        cur_paths.push(rel);
        cur_bytes = cur_bytes.saturating_add(sz);
    }
    flush_chunk(&mut chunks, &mut cur_paths, &mut cur_bytes);

    Ok(SourceSplitPlan {
        total_bytes,
        total_files: payload_files.len() as u64,
        max_single_file_bytes,
        max_single_file_rel,
        needs_split: total_bytes > limit && chunks.len() > 1,
        single_file_exceeds_limit: max_single_file_bytes > limit,
        chunks,
    })
}

#[tauri::command]
pub async fn plan_source_split_chunks(
    source_paths: Vec<String>,
    max_chunk_bytes: u64,
) -> Result<SourceSplitPlan, String> {
    tokio::task::spawn_blocking(move || plan_source_split_core(&source_paths, max_chunk_bytes))
        .await
        .map_err(|e| format!("Failed to plan split chunks: {}", e))?
}

/// Computes SHA-256, SHA-512, MD5 and size of an already-built local `.tar.gz` BagIt archive
/// so the user can reuse existing archives (e.g. after partial/SFTP upload) without re-packing.
pub fn inspect_existing_bag_targz_core<F>(
    archive_path: &str,
    mut emit_progress: F,
) -> Result<BuiltPackageResult, String>
where
    F: FnMut(&str, u64, u64, f64),
{
    let path = PathBuf::from(archive_path);
    if !path.is_file() {
        return Err(format!("Archive file does not exist: '{}'", archive_path));
    }
    let meta = fs::metadata(&path)
        .map_err(|e| format!("Failed to stat '{}': {}", archive_path, e))?;
    let total_bytes = meta.len();
    let archive_filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("package.tar.gz")
        .to_string();

    let mut f = File::open(&path)
        .map_err(|e| format!("Failed to open '{}': {}", archive_path, e))?;
    let mut sha256 = Sha256::new();
    let mut sha512 = Sha512::new();
    let mut md5 = Md5::new();
    let mut buf = vec![0u8; IO_BUF_SIZE];
    let mut processed: u64 = 0;
    let started = Instant::now();
    let mut last_emit = Instant::now();

    loop {
        let n = f
            .read(&mut buf)
            .map_err(|e| format!("Failed reading '{}': {}", archive_path, e))?;
        if n == 0 {
            break;
        }
        sha256.update(&buf[..n]);
        sha512.update(&buf[..n]);
        md5.update(&buf[..n]);
        processed += n as u64;
        if last_emit.elapsed() >= Duration::from_millis(120) {
            let elapsed = started.elapsed().as_secs_f64().max(0.001);
            emit_progress(&archive_filename, processed, total_bytes, processed as f64 / elapsed);
            last_emit = Instant::now();
        }
    }
    let elapsed = started.elapsed().as_secs_f64().max(0.001);
    emit_progress(&archive_filename, total_bytes, total_bytes, total_bytes as f64 / elapsed);

    Ok(BuiltPackageResult {
        archive_path: path.to_string_lossy().to_string(),
        archive_filename,
        archive_size_bytes: total_bytes,
        archive_sha256: format!("{:x}", sha256.finalize()),
        archive_sha512: format!("{:x}", sha512.finalize()),
        archive_md5: format!("{:x}", md5.finalize()),
        payload_bytes: total_bytes,
        payload_file_count: 1,
        payload_oxum: format!("{}.1", total_bytes),
        bag_size_human: format_bag_size(total_bytes),
        provenance_patched_files: vec![],
    })
}

#[tauri::command]
pub async fn inspect_existing_bag_targz(
    window: Window,
    archive_path: String,
) -> Result<BuiltPackageResult, String> {
    tokio::task::spawn_blocking(move || {
        inspect_existing_bag_targz_core(&archive_path, |fname, done, total, speed| {
            let _ = window.emit(
                "bagit-progress",
                BagItProgressPayload {
                    stage: "inspect".to_string(),
                    package_name: fname.to_string(),
                    filename: fname.to_string(),
                    bytes_processed: done,
                    total_bytes: total,
                    package_bytes_processed: done,
                    package_total_bytes: total,
                    bytes_per_sec: speed,
                },
            );
        })
    })
    .await
    .map_err(|e| format!("Failed to inspect archive: {}", e))?
}

/// Uploads an in-memory UTF-8 text file (such as BonnData's compulsory root `README.txt`)
/// directly to a Dataverse dataset draft via Native API.
#[tauri::command]
pub async fn upload_text_file_to_bonndata(
    request: BonnDataTextUploadRequest,
) -> Result<BonnDataUploadResult, String> {
    let base = request.base_url.trim().trim_end_matches('/');
    let url = format!(
        "{}/api/datasets/:persistentId/add?persistentId={}",
        base,
        urlencoding_pid(&request.persistent_id)
    );
    let mut json_meta = serde_json::Map::new();
    if !request.description.trim().is_empty() {
        json_meta.insert(
            "description".to_string(),
            serde_json::Value::String(request.description.trim().to_string()),
        );
    }
    if !request.directory_label.trim().is_empty() {
        json_meta.insert(
            "directoryLabel".to_string(),
            serde_json::Value::String(request.directory_label.trim().to_string()),
        );
    }
    let json_data_str = serde_json::Value::Object(json_meta).to_string();
    let bytes = request.content.into_bytes();

    let file_part = reqwest::multipart::Part::bytes(bytes)
        .file_name(request.filename.clone())
        .mime_str("text/plain; charset=utf-8")
        .map_err(|e| format!("Invalid MIME type: {}", e))?;

    let form = reqwest::multipart::Form::new()
        .part("file", file_part)
        .text("jsonData", json_data_str);

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {}", e))?;

    let resp = client
        .post(&url)
        .header("X-Dataverse-key", request.api_token.trim())
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("BonnData text upload failed for '{}': {}", request.filename, e))?;

    let status = resp.status();
    let body_text = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read BonnData response: {}", e))?;

    if !status.is_success() {
        return Err(format!(
            "BonnData upload failed for '{}' (HTTP {}): {}",
            request.filename,
            status.as_u16(),
            body_text
        ));
    }

    let parsed: serde_json::Value = serde_json::from_str(&body_text)
        .map_err(|e| format!("Invalid BonnData JSON response: {} ({})", e, body_text))?;
    let first_entry = parsed
        .pointer("/data/files/0")
        .ok_or_else(|| format!("Unexpected BonnData response payload: {}", body_text))?;
    let df = first_entry
        .get("dataFile")
        .ok_or_else(|| format!("Missing dataFile in BonnData response: {}", body_text))?;

    Ok(BonnDataUploadResult {
        file_id: df.get("id").and_then(|v| v.as_u64()),
        persistent_id: df
            .get("persistentId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        filename: df
            .get("filename")
            .and_then(|v| v.as_str())
            .unwrap_or(&request.filename)
            .to_string(),
        directory_label: first_entry
            .get("directoryLabel")
            .and_then(|v| v.as_str())
            .unwrap_or(&request.directory_label)
            .to_string(),
        filesize: df.get("filesize").and_then(|v| v.as_u64()).unwrap_or(0),
        md5: df
            .get("md5")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
    })
}

#[derive(Debug, Deserialize)]
pub struct ZenodoUploadRequest {
    pub bucket_url: String,
    pub api_token: String,
    pub file_path: String,
    #[serde(default)]
    pub filename: String,
}

#[derive(Debug, Deserialize)]
pub struct ZenodoTextUploadRequest {
    pub bucket_url: String,
    pub api_token: String,
    pub filename: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ZenodoUploadResult {
    pub key: String,
    pub filesize: u64,
    pub md5: String,
    pub self_url: String,
}

fn urlencoding_filename(name: &str) -> String {
    let mut out = String::with_capacity(name.len() + 8);
    for b in name.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

/// Streams a local file (multi-GB `.tar.gz`) directly into a Zenodo Deposition Bucket via HTTP PUT
/// with live `"bagit-progress"` events (MB/s & byte counters) and returns Zenodo's MD5 checksum.
#[tauri::command]
pub async fn upload_file_to_zenodo_stream(
    window: Window,
    request: ZenodoUploadRequest,
) -> Result<ZenodoUploadResult, String> {
    let bucket = request.bucket_url.trim().trim_end_matches('/');
    if bucket.is_empty() {
        return Err("Zenodo bucket URL is required.".to_string());
    }
    let token = request.api_token.trim();
    if token.is_empty() {
        return Err("Zenodo API token is required.".to_string());
    }

    let file_path = PathBuf::from(&request.file_path);
    let filename = if !request.filename.trim().is_empty() {
        request.filename.trim().to_string()
    } else {
        file_path
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| format!("Invalid upload file path: '{}'", request.file_path))?
            .to_string()
    };

    let total_bytes = tokio::fs::metadata(&file_path)
        .await
        .map_err(|e| format!("Failed to read file metadata '{}': {}", request.file_path, e))?
        .len();

    let file = tokio::fs::File::open(&file_path)
        .await
        .map_err(|e| format!("Failed to open '{}' for Zenodo upload: {}", request.file_path, e))?;

    let win = window.clone();
    let pkg_label = filename.clone();
    let cb: Arc<Mutex<Box<dyn FnMut(&str, u64, u64, f64) + Send>>> =
        Arc::new(Mutex::new(Box::new(move |fname: &str, sent: u64, total: u64, speed: f64| {
            let _ = win.emit(
                "bagit-progress",
                BagItProgressPayload {
                    stage: "upload".to_string(),
                    package_name: pkg_label.clone(),
                    filename: fname.to_string(),
                    bytes_processed: sent,
                    total_bytes: total,
                    package_bytes_processed: sent,
                    package_total_bytes: total,
                    bytes_per_sec: speed,
                },
            );
        })));
    if let Ok(mut guard) = cb.lock() {
        guard(&filename, 0, total_bytes, 0.0);
    }

    let start_time = Instant::now();
    let progress_reader = ProgressAsyncRead {
        inner: file,
        filename: filename.clone(),
        total_bytes,
        bytes_sent: 0,
        last_emit_bytes: 0,
        last_emit_time: start_time,
        start_time,
        callback: cb.clone(),
    };

    let stream = tokio_util::io::ReaderStream::with_capacity(progress_reader, 256 * 1024);
    let body = reqwest::Body::wrap_stream(stream);
    let url = format!("{}/{}", bucket, urlencoding_filename(&filename));

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(3600))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {}", e))?;

    let resp = client
        .put(&url)
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "application/octet-stream")
        .header("Content-Length", total_bytes.to_string())
        .body(body)
        .send()
        .await
        .map_err(|e| format!("Zenodo upload failed for '{}': {}", filename, e))?;

    let status = resp.status();
    let resp_text = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read Zenodo response: {}", e))?;

    if !status.is_success() {
        return Err(format!(
            "Zenodo upload failed for '{}' (HTTP {}): {}",
            filename,
            status.as_u16(),
            resp_text.chars().take(400).collect::<String>()
        ));
    }

    let final_speed = total_bytes as f64 / start_time.elapsed().as_secs_f64().max(0.05);
    if let Ok(mut guard) = cb.lock() {
        guard(&filename, total_bytes, total_bytes, final_speed);
    }

    let parsed: serde_json::Value = serde_json::from_str(&resp_text)
        .map_err(|e| format!("Invalid Zenodo JSON response: {} ({})", e, resp_text))?;
    let raw_checksum = parsed
        .get("checksum")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let md5 = raw_checksum
        .strip_prefix("md5:")
        .unwrap_or(raw_checksum)
        .to_string();

    Ok(ZenodoUploadResult {
        key: parsed
            .get("key")
            .and_then(|v| v.as_str())
            .unwrap_or(&filename)
            .to_string(),
        filesize: parsed
            .get("size")
            .and_then(|v| v.as_u64())
            .unwrap_or(total_bytes),
        md5,
        self_url: parsed
            .pointer("/links/self")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
    })
}

/// Uploads an in-memory UTF-8 text file (such as `README.txt`) directly to a Zenodo Deposition Bucket.
#[tauri::command]
pub async fn upload_text_file_to_zenodo(
    request: ZenodoTextUploadRequest,
) -> Result<ZenodoUploadResult, String> {
    let bucket = request.bucket_url.trim().trim_end_matches('/');
    let token = request.api_token.trim();
    let url = format!("{}/{}", bucket, urlencoding_filename(&request.filename));
    let bytes = request.content.into_bytes();
    let total_bytes = bytes.len() as u64;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {}", e))?;

    let resp = client
        .put(&url)
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "text/plain; charset=utf-8")
        .body(bytes)
        .send()
        .await
        .map_err(|e| format!("Zenodo text upload failed for '{}': {}", request.filename, e))?;

    let status = resp.status();
    let resp_text = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read Zenodo response: {}", e))?;

    if !status.is_success() {
        return Err(format!(
            "Zenodo upload failed for '{}' (HTTP {}): {}",
            request.filename,
            status.as_u16(),
            resp_text.chars().take(400).collect::<String>()
        ));
    }

    let parsed: serde_json::Value = serde_json::from_str(&resp_text).unwrap_or_default();
    let raw_checksum = parsed
        .get("checksum")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let md5 = raw_checksum
        .strip_prefix("md5:")
        .unwrap_or(raw_checksum)
        .to_string();

    Ok(ZenodoUploadResult {
        key: parsed
            .get("key")
            .and_then(|v| v.as_str())
            .unwrap_or(&request.filename)
            .to_string(),
        filesize: parsed
            .get("size")
            .and_then(|v| v.as_u64())
            .unwrap_or(total_bytes),
        md5,
        self_url: parsed
            .pointer("/links/self")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
    })
}

/// Reads the first `.xml` file inside a `.tar.gz` BagIt archive (used for loading `.tar.gz` bags in HERMES).
#[tauri::command]
pub async fn read_bagit_targz_xml(path: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let f = File::open(&path)
            .map_err(|e| format!("Failed to open '{}': {}", path, e))?;
        let gz = flate2::read::GzDecoder::new(f);
        let mut archive = tar::Archive::new(gz);
        for entry_res in archive
            .entries()
            .map_err(|e| format!("Failed to read tar entries: {}", e))?
        {
            let mut entry =
                entry_res.map_err(|e| format!("Failed to read tar entry: {}", e))?;
            let entry_path = entry
                .path()
                .map_err(|e| format!("Invalid tar entry path: {}", e))?
                .to_string_lossy()
                .to_lowercase();
            if entry_path.ends_with(".xml") {
                let mut content = String::new();
                entry
                    .read_to_string(&mut content)
                    .map_err(|e| format!("Failed to read XML from tar.gz: {}", e))?;
                return Ok(content);
            }
        }
        Err("No CARARE XML file found inside the .tar.gz BagIt archive.".to_string())
    })
    .await
    .map_err(|e| format!("Failed to read tar.gz archive: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::read::GzDecoder;
    use std::collections::HashMap;
    use tar::Archive;

    fn make_temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "hermes_bagit_test_{}_{}",
            name,
            current_unix_ts()
        ));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn read_targz_entries(archive_path: &Path) -> HashMap<String, Vec<u8>> {
        let f = File::open(archive_path).unwrap();
        let gz = GzDecoder::new(f);
        let mut archive = Archive::new(gz);
        let mut map = HashMap::new();
        for entry in archive.entries().unwrap() {
            let mut e = entry.unwrap();
            let p = e.path().unwrap().to_string_lossy().replace('\\', "/");
            let mut buf = Vec::new();
            e.read_to_end(&mut buf).unwrap();
            map.insert(p, buf);
        }
        map
    }

    fn build_minimal_glb(json_str: &str, bin_chunk: &[u8]) -> Vec<u8> {
        let mut jb = json_str.as_bytes().to_vec();
        while jb.len() % 4 != 0 {
            jb.push(0x20);
        }
        let mut bb = bin_chunk.to_vec();
        while bb.len() % 4 != 0 {
            bb.push(0x00);
        }
        let total = 12 + 8 + jb.len() + 8 + bb.len();
        let mut out = Vec::with_capacity(total);
        out.extend_from_slice(b"glTF");
        out.extend_from_slice(&2u32.to_le_bytes());
        out.extend_from_slice(&(total as u32).to_le_bytes());
        out.extend_from_slice(&(jb.len() as u32).to_le_bytes());
        out.extend_from_slice(&0x4E4F534Au32.to_le_bytes());
        out.extend_from_slice(&jb);
        out.extend_from_slice(&(bb.len() as u32).to_le_bytes());
        out.extend_from_slice(&0x004E4942u32.to_le_bytes());
        out.extend_from_slice(&bb);
        out
    }

    #[test]
    fn test_glb_provenance_patching_preserves_bin_chunk_and_alignment() {
        let tmp = make_temp_dir("glb");
        let glb_path = tmp.join("SK_740_Nikarete.glb");
        let bin_payload = b"\x01\x02\x03\x04\xDE\xAD\xBE\xEF";
        let orig_glb = build_minimal_glb(
            r#"{"asset":{"generator":"Blender","version":"2.0"}}"#,
            bin_payload,
        );
        fs::write(&glb_path, &orig_glb).unwrap();

        let extras = serde_json::json!({
            "heritageAsset": "https://id.smb.museum/object/699203",
            "inventoryNumber": "SK 740",
            "dataset": "https://doi.org/10.60507/FK2/MHT0HM",
            "bagGroup": "SK740_Nikarete",
            "simulatedGeometry": true
        });
        let (patched_len, mut reader) = open_glb_with_provenance(
            &glb_path,
            Some("SMB / BCDH, 2026. CC BY-SA 4.0"),
            Some(&extras),
        )
        .unwrap();

        let mut patched = Vec::new();
        reader.read_to_end(&mut patched).unwrap();
        assert_eq!(patched.len() as u64, patched_len);
        assert_eq!(&patched[0..4], b"glTF");
        assert_eq!(u32::from_le_bytes(patched[8..12].try_into().unwrap()) as usize, patched.len());

        let jlen = u32::from_le_bytes(patched[12..16].try_into().unwrap()) as usize;
        assert_eq!(jlen % 4, 0);
        let parsed: serde_json::Value = serde_json::from_slice(&patched[20..20 + jlen]).unwrap();
        assert_eq!(parsed["asset"]["generator"], "Blender");
        assert_eq!(parsed["asset"]["copyright"], "SMB / BCDH, 2026. CC BY-SA 4.0");
        assert_eq!(parsed["asset"]["extras"]["inventoryNumber"], "SK 740");
        assert_eq!(parsed["asset"]["extras"]["simulatedGeometry"], true);

        // Verify BIN chunk is bit-for-bit untouched
        let bin_chunk_start = 20 + jlen;
        assert_eq!(&patched[bin_chunk_start + 4..bin_chunk_start + 8], b"BIN\0");
        assert_eq!(&patched[bin_chunk_start + 8..], bin_payload);

        // Source file must remain completely unmodified
        assert_eq!(fs::read(&glb_path).unwrap(), orig_glb);
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_obj_provenance_single_vs_multimesh_rename() {
        let tmp = make_temp_dir("obj");
        let single_path = tmp.join("single.obj");
        fs::write(&single_path, "mtllib model.mtl\no Smart_fusion_1\nv 0 0 0\n").unwrap();

        let (len, mut r) = open_obj_with_provenance(
            &single_path,
            &["object: SK 740".to_string(), "file: SK_740_LP.obj".to_string()],
            true,
            "SK_740_LP",
        )
        .unwrap();
        let mut out = String::new();
        r.read_to_string(&mut out).unwrap();
        assert_eq!(out.len() as u64, len);
        assert!(out.starts_with("# object: SK 740\n# file: SK_740_LP.obj\nmtllib model.mtl\no SK_740_LP\n"));

        // Multi-mesh OBJ must NOT have its `o` lines overwritten
        let multi_path = tmp.join("multi.obj");
        fs::write(&multi_path, "o MeshA\nv 0 0 0\no MeshB\nv 1 1 1\n").unwrap();
        let (_, mut r2) = open_obj_with_provenance(
            &multi_path,
            &["object: SK 740".to_string()],
            true,
            "SK_740_LP",
        )
        .unwrap();
        let mut out2 = String::new();
        r2.read_to_string(&mut out2).unwrap();
        assert!(out2.contains("o MeshA\n") && out2.contains("o MeshB\n"));

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_end_to_end_data_bag_and_central_bag_repo_and_standalone() {
        let tmp = make_temp_dir("e2e");
        let lp_src = tmp.join("lp_src");
        fs::create_dir_all(lp_src.join("textures")).unwrap();
        fs::write(lp_src.join("SK_740_LP.obj"), "mtllib SK_740_LP.mtl\no Smart_fusion_1\nv 0 0 0\n").unwrap();
        fs::write(lp_src.join("SK_740_LP.mtl"), "newmtl mat\n").unwrap();
        fs::write(lp_src.join("textures").join("albedo.jpg"), b"\xff\xd8\xff\xe0JPGDATA").unwrap();

        let out_dir = tmp.join("out");
        let data_req = BuildDataBagRequest {
            source_paths: vec![lp_src.to_string_lossy().to_string()],
            output_dir: out_dir.to_string_lossy().to_string(),
            package_base_name: "SK_740_Nikarete_LP".to_string(),
            bag_info_template: "Bag-Group-Identifier: SK740_Nikarete\nBag-Count: 2 of 2\nPayload-Oxum: {{PAYLOAD_OXUM}}\nBag-Size: {{BAG_SIZE}}\n".to_string(),
            provenance: Some(ProvenanceEmbedConfig {
                enabled: true,
                obj_header_lines: vec!["object: SK 740".to_string(), "file: {{FILENAME}}".to_string()],
                ply_comment_lines: vec![],
                glb_copyright: None,
                glb_extras: None,
                normalize_single_obj_name: true,
                package_object_name: Some("SK_740_LP".to_string()),
            }),
            include_rel_paths: None,
        };

        let lp_res = build_data_bag_core(&data_req, |_, _, _, _, _, _| {}).unwrap();
        assert_eq!(lp_res.payload_file_count, 3);
        assert_eq!(lp_res.provenance_patched_files, vec!["data/SK_740_LP.obj"]);

        // Verify outer archive MD5 & SHA256 match actual file on disk
        let raw_arc = fs::read(&lp_res.archive_path).unwrap();
        assert_eq!(raw_arc.len() as u64, lp_res.archive_size_bytes);
        let (disk_256, disk_512) = hash_bytes_dual(&raw_arc);
        assert_eq!(disk_256, lp_res.archive_sha256);
        assert_eq!(disk_512, lp_res.archive_sha512);

        // Verify internal BagIt structure & manifest hashes
        let entries = read_targz_entries(Path::new(&lp_res.archive_path));
        assert!(entries.contains_key("SK_740_Nikarete_LP/bagit.txt"));
        assert!(entries.contains_key("SK_740_Nikarete_LP/bag-info.txt"));
        assert!(entries.contains_key("SK_740_Nikarete_LP/manifest-sha256.txt"));
        assert!(entries.contains_key("SK_740_Nikarete_LP/manifest-sha512.txt"));
        assert!(entries.contains_key("SK_740_Nikarete_LP/tagmanifest-sha256.txt"));
        assert!(entries.contains_key("SK_740_Nikarete_LP/tagmanifest-sha512.txt"));
        let obj_in_tar = String::from_utf8(entries["SK_740_Nikarete_LP/data/SK_740_LP.obj"].clone()).unwrap();
        assert!(obj_in_tar.starts_with("# object: SK 740\n# file: SK_740_LP.obj\n"));
        assert!(obj_in_tar.contains("o SK_740_LP\n"));

        // Verify every line of manifest-sha256 matches actual bytes inside tar
        let m256 = String::from_utf8(entries["SK_740_Nikarete_LP/manifest-sha256.txt"].clone()).unwrap();
        for line in m256.lines() {
            let (hex, rel) = line.split_once("  ").unwrap();
            let key = format!("SK_740_Nikarete_LP/{}", rel);
            let (actual_256, _) = hash_bytes_dual(&entries[&key]);
            assert_eq!(hex, actual_256);
        }

        // Now test Central Bag in REPOSITORY mode (with fetch.txt)
        let central_repo_req = BuildCentralBagRequest {
            output_dir: out_dir.to_string_lossy().to_string(),
            package_base_name: "CARARE_SK740_Repo".to_string(),
            mode: "repository".to_string(),
            xml_filename: "20261209_CARARE_SK740_v1.xml".to_string(),
            xml_content: "<carare/>".to_string(),
            readme_content: "README text\n".to_string(),
            bag_info_template: "Payload-Oxum: {{PAYLOAD_OXUM}}\nBag-Size: {{BAG_SIZE}}\n".to_string(),
            fetch_txt_content: Some(format!(
                "https://bonndata.uni-bonn.de/api/access/datafile/:persistentId?persistentId=doi:10.60507/FK2/TEST/ABC {} data/01_3D_Models/{}\n",
                lp_res.archive_size_bytes, lp_res.archive_filename
            )),
            data_packages: vec![ExternalDataPackageRef {
                repo_folder: "01_3D_Models".to_string(),
                archive_filename: lp_res.archive_filename.clone(),
                local_archive_path: lp_res.archive_path.clone(),
                size_bytes: lp_res.archive_size_bytes,
                sha256: lp_res.archive_sha256.clone(),
                sha512: lp_res.archive_sha512.clone(),
            }],
        };
        let repo_res = build_central_bag_core(&central_repo_req, |_, _, _| {}).unwrap();
        // RFC 8493: Payload-Oxum includes XML + README + referenced tar.gz!
        assert_eq!(repo_res.payload_file_count, 3);
        assert_eq!(repo_res.payload_bytes, 9 + 12 + lp_res.archive_size_bytes);
        let repo_entries = read_targz_entries(Path::new(&repo_res.archive_path));
        assert!(repo_entries.contains_key("CARARE_SK740_Repo/fetch.txt"));
        assert!(!repo_entries.contains_key("CARARE_SK740_Repo/data/01_3D_Models/SK_740_Nikarete_LP.tar.gz"));

        // Now test Central Bag in STANDALONE mode (embeds data package tar.gz, no fetch.txt)
        let mut central_standalone_req = central_repo_req;
        central_standalone_req.package_base_name = "CARARE_SK740_Standalone".to_string();
        central_standalone_req.mode = "standalone".to_string();
        let st_res = build_central_bag_core(&central_standalone_req, |_, _, _| {}).unwrap();
        let st_entries = read_targz_entries(Path::new(&st_res.archive_path));
        assert!(!st_entries.contains_key("CARARE_SK740_Standalone/fetch.txt"));
        assert!(st_entries.contains_key("CARARE_SK740_Standalone/data/01_3D_Models/SK_740_Nikarete_LP.tar.gz"));
        assert_eq!(st_res.payload_file_count, 3);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_ply_provenance_patching_preserves_binary_payload() {
        let tmp = make_temp_dir("ply");
        let ply_path = tmp.join("scan.ply");
        let binary_tail: &[u8] = &[0x00, 0xFF, 0x10, 0x20, 0xDE, 0xAD, 0xBE, 0xEF];
        let mut orig = b"ply\nformat binary_little_endian 1.0\nelement vertex 1\nend_header\n".to_vec();
        orig.extend_from_slice(binary_tail);
        fs::write(&ply_path, &orig).unwrap();

        let (len, mut r) = open_ply_with_provenance(
            &ply_path,
            &["object: SK 740".to_string(), "dataset: https://doi.org/10.60507/FK2/MHT0HM".to_string()],
        )
        .unwrap();
        let mut patched = Vec::new();
        r.read_to_end(&mut patched).unwrap();
        assert_eq!(patched.len() as u64, len);

        let header_end = b"end_header\n";
        let pos = patched
            .windows(header_end.len())
            .position(|w| w == header_end)
            .unwrap();
        let header_str = std::str::from_utf8(&patched[..pos + header_end.len()]).unwrap();
        assert!(header_str.contains("format binary_little_endian 1.0\ncomment object: SK 740\ncomment dataset: https://doi.org/10.60507/FK2/MHT0HM\n"));
        assert_eq!(&patched[pos + header_end.len()..], binary_tail);
        assert_eq!(fs::read(&ply_path).unwrap(), orig);

        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn test_split_chunks_and_existing_archive_inspection() {
        let tmp = make_temp_dir("split_inspect");
        let img_dir = tmp.join("images");
        fs::create_dir_all(img_dir.join("20mm")).unwrap();
        fs::create_dir_all(img_dir.join("24mm")).unwrap();
        // Create 4 files of 600 KiB each (~2.4 MiB total) so a 1 MiB limit yields deterministic chunks
        let blob = vec![0x42u8; 600 * 1024];
        fs::write(img_dir.join("20mm").join("a1.jpg"), &blob).unwrap();
        fs::write(img_dir.join("20mm").join("a2.jpg"), &blob).unwrap();
        fs::write(img_dir.join("24mm").join("b1.jpg"), &blob).unwrap();
        fs::write(img_dir.join("24mm").join("b2.jpg"), &blob).unwrap();

        let plan = plan_source_split_core(
            &[img_dir.to_string_lossy().to_string()],
            1024 * 1024, // 1 MiB limit -> 1 file per chunk (4 chunks)
        )
        .unwrap();
        assert!(plan.needs_split);
        assert!(!plan.single_file_exceeds_limit);
        assert_eq!(plan.total_files, 4);
        assert_eq!(plan.chunks.len(), 4);
        assert_eq!(plan.chunks[0].label_hint, "20mm");
        assert_eq!(plan.chunks[2].label_hint, "24mm");

        // Build only chunk 0 and verify only its file is inside data/
        let out_dir = tmp.join("out");
        let req = BuildDataBagRequest {
            source_paths: vec![img_dir.to_string_lossy().to_string()],
            output_dir: out_dir.to_string_lossy().to_string(),
            package_base_name: "Ostia_Photo_Part01".to_string(),
            bag_info_template: "Payload-Oxum: {{PAYLOAD_OXUM}}\nBag-Size: {{BAG_SIZE}}\n".to_string(),
            provenance: None,
            include_rel_paths: Some(plan.chunks[0].rel_paths.clone()),
        };
        let built = build_data_bag_core(&req, |_, _, _, _, _, _| {}).unwrap();
        assert_eq!(built.payload_file_count, 1);

        // Inspect existing archive and verify hashes match 1:1
        let inspected = inspect_existing_bag_targz_core(&built.archive_path, |_, _, _, _| {}).unwrap();
        assert_eq!(inspected.archive_size_bytes, built.archive_size_bytes);
        assert_eq!(inspected.archive_sha256, built.archive_sha256);
        assert_eq!(inspected.archive_sha512, built.archive_sha512);
        assert_eq!(inspected.archive_md5, built.archive_md5);

        let _ = fs::remove_dir_all(&tmp);
    }

    /// Optional real-world stress test invoked via:
    /// `HERMES_TEST_SOURCE_DIR=... HERMES_TEST_OUTPUT_DIR=... cargo test --release --bin hermes test_real_directory_from_env -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn test_real_directory_from_env() {
        let src_dir = std::env::var("HERMES_TEST_SOURCE_DIR")
            .expect("Set HERMES_TEST_SOURCE_DIR to run this test");
        let out_dir = std::env::var("HERMES_TEST_OUTPUT_DIR")
            .expect("Set HERMES_TEST_OUTPUT_DIR to run this test");
        let pkg_name = std::env::var("HERMES_TEST_PKG_NAME")
            .unwrap_or_else(|_| "MTP_S1_PL1_Data".to_string());

        let t0 = std::time::Instant::now();
        let req = BuildDataBagRequest {
            source_paths: vec![src_dir.clone()],
            output_dir: out_dir.clone(),
            package_base_name: pkg_name.clone(),
            bag_info_template: format!(
                "Source-Organization: Bonn Center for Digital Humanities (BCDH), University of Bonn\n\
                 External-Identifier: doi:10.60507/FK2/METAPONTO_TEST\n\
                 External-Description: Excavation GIS/3D raster dataset for MTP_S1_PL1.\n\
                 Bagging-Date: 2026-12-09\n\
                 Bag-Group-Identifier: MTP_S1_PL1\n\
                 Bag-Count: 2 of 2\n\
                 Payload-Oxum: {{{{PAYLOAD_OXUM}}}}\n\
                 Bag-Size: {{{{BAG_SIZE}}}}\n\
                 Bag-Software-Agent: HERMES (Heritage Metadata Entry System) v1.38.0\n\
                 Object-Inventory-Number: MTP_S1_PL1\n\
                 Package-Role: excavation raster / 3D elevation dataset\n\
                 Documentation-Package: CARARE_MTP_S1_PL1_BagIt.tar.gz\n"
            ),
            provenance: None,
            include_rel_paths: None,
        };

        let mut last_file = String::new();
        let data_res = build_data_bag_core(&req, |fname, processed, total, _, _, _| {
            if fname != last_file {
                println!("  [streaming] {} ({} bytes)", fname, total);
                last_file = fname.to_string();
            } else if processed == total {
                println!("  [done]      {} ({} bytes)", fname, processed);
            }
        })
        .expect("build_data_bag_core failed");
        let data_secs = t0.elapsed().as_secs_f64();

        println!("\n=== DATA PACKAGE BUILT in {:.2}s ===", data_secs);
        println!("Archive:      {}", data_res.archive_path);
        println!("Archive Size: {} bytes ({})", data_res.archive_size_bytes, format_bag_size(data_res.archive_size_bytes));
        println!("Payload Oxum: {} ({})", data_res.payload_oxum, data_res.bag_size_human);
        println!("Archive MD5:  {}", data_res.archive_md5);
        println!("Archive S256: {}", data_res.archive_sha256);
        println!("Archive S512: {}", data_res.archive_sha512);

        let t1 = std::time::Instant::now();
        let central_req = BuildCentralBagRequest {
            output_dir: out_dir.clone(),
            package_base_name: "CARARE_MTP_S1_PL1_BagIt".to_string(),
            mode: "repository".to_string(),
            xml_filename: "20261209_CARARE_MTP_S1_PL1_v1.xml".to_string(),
            xml_content: "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<carare xmlns=\"http://www.carare.eu/carareSchema\"><!-- Test record for MTP_S1_PL1 --></carare>\n".to_string(),
            readme_content: format!(
                "MTP_S1_PL1 Test Documentation Package\n1 of 2: CARARE_MTP_S1_PL1_BagIt.tar.gz\n2 of 2: data/01_3D_Models/{}\nSHA-256: {}\n",
                data_res.archive_filename, data_res.archive_sha256
            ),
            bag_info_template: format!(
                "Source-Organization: Bonn Center for Digital Humanities (BCDH), University of Bonn\n\
                 External-Identifier: doi:10.60507/FK2/METAPONTO_TEST\n\
                 Bagging-Date: 2026-12-09\n\
                 Bag-Group-Identifier: MTP_S1_PL1\n\
                 Bag-Count: 1 of 2\n\
                 Payload-Oxum: {{{{PAYLOAD_OXUM}}}}\n\
                 Bag-Size: {{{{BAG_SIZE}}}}\n\
                 Bag-Software-Agent: HERMES (Heritage Metadata Entry System) v1.38.0\n\
                 Object-Inventory-Number: MTP_S1_PL1\n\
                 Package-Role: documentation\n\
                 Group-Member: {} (excavation raster / 3D elevation dataset)\n\
                 Metadata-Standard: CARARE 2.0.6\n\
                 Documentation-Profile: Digital Authenticity Profile (5 dimensions)\n\
                 Dataset-Version: 1\n",
                data_res.archive_filename
            ),
            fetch_txt_content: Some(format!(
                "https://bonndata.uni-bonn.de/api/access/datafile/:persistentId?persistentId=doi:10.60507/FK2/METAPONTO_TEST/DATA1 {} data/01_3D_Models/{}\n",
                data_res.archive_size_bytes, data_res.archive_filename
            )),
            data_packages: vec![ExternalDataPackageRef {
                repo_folder: "01_3D_Models".to_string(),
                archive_filename: data_res.archive_filename.clone(),
                local_archive_path: data_res.archive_path.clone(),
                size_bytes: data_res.archive_size_bytes,
                sha256: data_res.archive_sha256.clone(),
                sha512: data_res.archive_sha512.clone(),
            }],
        };

        let central_res = build_central_bag_core(&central_req, |_, _, _| {})
            .expect("build_central_bag_core failed");
        let central_secs = t1.elapsed().as_secs_f64();

        println!("\n=== CENTRAL PACKAGE BUILT in {:.3}s ===", central_secs);
        println!("Archive:      {}", central_res.archive_path);
        println!("Archive Size: {} bytes", central_res.archive_size_bytes);
        println!("Payload Oxum: {} ({})", central_res.payload_oxum, central_res.bag_size_human);
        println!("Archive MD5:  {}", central_res.archive_md5);
        println!("Archive S256: {}", central_res.archive_sha256);
    }

    /// Full live BonnData Draft E2E test using HERMES's exact Rust builders and streaming uploader.
    #[test]
    #[ignore]
    fn test_bonndata_live_e2e_from_env() {
        let rt = tokio::runtime::Runtime::new().unwrap();
        rt.block_on(async {
            let src_dir = std::env::var("HERMES_TEST_SOURCE_DIR").expect("HERMES_TEST_SOURCE_DIR");
            let out_dir = std::env::var("HERMES_TEST_OUTPUT_DIR").expect("HERMES_TEST_OUTPUT_DIR");
            let token = std::env::var("HERMES_BONNDATA_TOKEN").expect("HERMES_BONNDATA_TOKEN");
            let alias = std::env::var("HERMES_BONNDATA_ALIAS").unwrap_or_else(|_| "bcdh".to_string());
            let base_url = "https://bonndata.uni-bonn.de";

            let client = reqwest::Client::builder()
                .timeout(Duration::from_secs(120))
                .build()
                .unwrap();

            // 1. Create BonnData Draft -> get real Dataset-DOI immediately
            let draft_payload = serde_json::json!({
                "metadataLanguage": "en",
                "datasetVersion": {
                    "license": {
                        "name": "CC BY-SA 4.0",
                        "uri": "http://creativecommons.org/licenses/by-sa/4.0"
                    },
                    "metadataBlocks": {
                        "citation": {
                            "displayName": "Citation Metadata",
                            "fields": [
                                {"typeName": "title", "typeClass": "primitive", "multiple": false, "value": "Metaponto 2026 — Excavation S1 Planum 1 (MTP_S1_PL1) [HERMES Multi-Bag Test Draft]"},
                                {"typeName": "author", "typeClass": "compound", "multiple": true, "value": [
                                    {"authorName": {"typeName": "authorName", "typeClass": "primitive", "multiple": false, "value": "Bonn Center for Digital Humanities (BCDH)"}}
                                ]},
                                {"typeName": "datasetContact", "typeClass": "compound", "multiple": true, "value": [
                                    {
                                        "datasetContactName": {"typeName": "datasetContactName", "typeClass": "primitive", "multiple": false, "value": "BCDH, University of Bonn"},
                                        "datasetContactEmail": {"typeName": "datasetContactEmail", "typeClass": "primitive", "multiple": false, "value": "bcdh@uni-bonn.de"}
                                    }
                                ]},
                                {"typeName": "dsDescription", "typeClass": "compound", "multiple": true, "value": [
                                    {"dsDescriptionValue": {"typeName": "dsDescriptionValue", "typeClass": "primitive", "multiple": false, "value": "Unpublished test draft generated end-to-end by HERMES v1.38.0 using RFC 8493 Multi-Package BagIt (.tar.gz) with SHA-256, SHA-512, MD5 verification, and fetch.txt."}}
                                ]},
                                {"typeName": "subject", "typeClass": "controlledVocabulary", "multiple": true, "value": ["Arts and Humanities"]},
                                {"typeName": "freeKeyword", "typeClass": "compound", "multiple": true, "value": [
                                    {"freeKeywordValue": {"typeName": "freeKeywordValue", "typeClass": "primitive", "multiple": false, "value": "Metaponto"}},
                                    {"freeKeywordValue": {"typeName": "freeKeywordValue", "typeClass": "primitive", "multiple": false, "value": "HERMES BagIt"}}
                                ]}
                            ]
                        }
                    }
                }
            });

            let create_resp = client
                .post(format!("{}/api/dataverses/{}/datasets", base_url, alias))
                .header("X-Dataverse-key", &token)
                .json(&draft_payload)
                .send()
                .await
                .expect("create draft request failed");
            let create_status = create_resp.status();
            let create_json: serde_json::Value = create_resp.json().await.unwrap();
            assert!(
                create_status.is_success() && create_json["status"] == "OK",
                "Failed to create BonnData draft: HTTP {} {:?}",
                create_status,
                create_json
            );
            let dataset_pid = create_json["data"]["persistentId"].as_str().unwrap().to_string();
            let dataset_doi_url = format!("https://doi.org/{}", dataset_pid.trim_start_matches("doi:"));
            println!("\n[1/5] CREATED BONNDATA DRAFT: {} ({})", dataset_pid, dataset_doi_url);

            // 2. Build Data Package 2 of 2 (.tar.gz) with REAL Dataset-DOI in bag-info.txt
            let t0 = std::time::Instant::now();
            let data_req = BuildDataBagRequest {
                source_paths: vec![src_dir.clone()],
                output_dir: out_dir.clone(),
                package_base_name: "MTP_S1_PL1".to_string(),
                bag_info_template: format!(
                    "Source-Organization: Bonn Center for Digital Humanities (BCDH), University of Bonn\n\
                     Contact-Name: BCDH, University of Bonn\n\
                     Contact-Email: bcdh@uni-bonn.de\n\
                     External-Identifier: {}\n\
                     External-Description: Excavation GIS/3D elevation & orthophoto dataset for MTP_S1_PL1 (5 GeoTIFF/XML files). Full CARARE 2.0.6 record: CARARE_MTP_S1_PL1_BagIt.tar.gz.\n\
                     Bagging-Date: 2026-12-09\n\
                     Bag-Group-Identifier: MTP_S1_PL1\n\
                     Bag-Count: 2 of 2\n\
                     Payload-Oxum: {{{{PAYLOAD_OXUM}}}}\n\
                     Bag-Size: {{{{BAG_SIZE}}}}\n\
                     Bag-Software-Agent: HERMES (Heritage Metadata Entry System) v1.38.0\n\
                     Object-Inventory-Number: MTP_S1_PL1\n\
                     Package-Role: excavation raster / 3D elevation dataset\n\
                     Documentation-Package: CARARE_MTP_S1_PL1_BagIt.tar.gz\n",
                    dataset_pid
                ),
                provenance: None,
                include_rel_paths: None,
            };
            let data_res = build_data_bag_core(&data_req, |_, _, _, _, _, _| {})
                .expect("build_data_bag_core failed");
            println!(
                "[2/5] BUILT DATA BAG in {:.2}s: {} ({} bytes, MD5={})",
                t0.elapsed().as_secs_f64(),
                data_res.archive_filename,
                data_res.archive_size_bytes,
                data_res.archive_md5
            );

            // 3. Stream-upload 2.98 GB .tar.gz directly via HERMES Rust uploader
            let t_up = std::time::Instant::now();
            let up_data = upload_file_to_bonndata_core(
                &BonnDataUploadRequest {
                    base_url: base_url.to_string(),
                    api_token: token.clone(),
                    persistent_id: dataset_pid.clone(),
                    file_path: data_res.archive_path.clone(),
                    directory_label: "01_3D_Models".to_string(),
                    description: "RFC 8493 BagIt data package (2 of 2) for MTP_S1_PL1 (DEM, Hillshade, Orthophoto GeoTIFFs).".to_string(),
                },
                |fname, done, total, _speed| {
                    if done == 0 {
                        println!("[3/5] STREAM-UPLOADING {} ({} bytes) to BonnData...", fname, total);
                    }
                },
            )
            .await
            .expect("upload data package failed");
            println!(
                "[3/5] UPLOADED DATA BAG in {:.2}s: File-DOI={} | size={} | MD5={}",
                t_up.elapsed().as_secs_f64(),
                up_data.persistent_id,
                up_data.filesize,
                up_data.md5
            );

            // 4. Fetch Draft files from BonnData API & strictly verify size + MD5 + File-DOI
            let files_resp: serde_json::Value = client
                .get(format!(
                    "{}/api/datasets/:persistentId/versions/:draft/files?persistentId={}",
                    base_url,
                    urlencoding_pid(&dataset_pid)
                ))
                .header("X-Dataverse-key", &token)
                .send()
                .await
                .expect("draft files fetch failed")
                .json()
                .await
                .unwrap();
            let remote_df = &files_resp["data"][0]["dataFile"];
            let remote_pid = remote_df["persistentId"].as_str().unwrap().to_string();
            let remote_size = remote_df["filesize"].as_u64().unwrap();
            let remote_md5 = remote_df["md5"].as_str().unwrap().to_lowercase();
            assert_eq!(remote_size, data_res.archive_size_bytes, "Size mismatch!");
            assert_eq!(remote_md5, data_res.archive_md5.to_lowercase(), "MD5 mismatch!");
            assert!(!remote_pid.is_empty(), "Missing File-DOI in Draft!");
            println!("[4/5] VERIFIED AGAINST BONNDATA DRAFT API: Size & MD5 100% MATCH | File-DOI={}", remote_pid);

            // 5. Build Central Package 1 of 2 (.tar.gz) with real fetch.txt + File-DOI + CARARE XML & upload to 03_Documentation
            let file_doi_url = format!("https://doi.org/{}", remote_pid.trim_start_matches("doi:"));
            let direct_download_url = format!(
                "{}/api/access/datafile/:persistentId?persistentId={}",
                base_url, remote_pid
            );
            let xml_content = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n\
                 <carare xmlns=\"http://www.carare.eu/carareSchema\">\n\
                   <collectionInformation>\n\
                     <title xml:lang=\"en\">Metaponto 2026 — Excavation S1 Planum 1 (MTP_S1_PL1)</title>\n\
                     <recordInformation>\n\
                       <id>MTP_S1_PL1_COL</id>\n\
                       <source>Bonn Center for Digital Humanities (BCDH), University of Bonn</source>\n\
                     </recordInformation>\n\
                   </collectionInformation>\n\
                   <digitalResource>\n\
                     <appellation>\n\
                       <name xml:lang=\"en\">MTP_S1_PL1 DEM / Hillshade / Orthophoto BagIt Package</name>\n\
                       <id>MTP_S1_PL1_DR</id>\n\
                     </appellation>\n\
                     <link>{}</link>\n\
                     <object>{}</object>\n\
                   </digitalResource>\n\
                 </carare>\n",
                file_doi_url, file_doi_url
            );
            let readme_content = format!(
                "================================================================================\n\
                 3D / GIS CULTURAL HERITAGE DOCUMENTATION PACKAGE (RFC 8493 BagIt)\n\
                 ================================================================================\n\n\
                 Object / Trench:        MTP_S1_PL1 (Metaponto 2026, Excavation S1, Planum 1)\n\
                 Dataset DOI:            {}\n\
                 Bag Group Identifier:   MTP_S1_PL1\n\
                 Metadata Standard:      CARARE 2.0.6 + Digital Authenticity Profile (5 dimensions)\n\
                 Generated:              2026-12-09 by HERMES v1.38.0\n\n\
                 1 of 2  CARARE_MTP_S1_PL1_BagIt.tar.gz (documentation)\n\
                 2 of 2  data/01_3D_Models/MTP_S1_PL1.tar.gz\n\
                         File DOI: {}\n\
                         Size:     {} bytes ({})\n\
                         SHA-256:  {}\n",
                dataset_doi_url,
                file_doi_url,
                data_res.archive_size_bytes,
                format_bag_size(data_res.archive_size_bytes),
                data_res.archive_sha256
            );

            let central_res = build_central_bag_core(
                &BuildCentralBagRequest {
                    output_dir: out_dir.clone(),
                    package_base_name: "CARARE_MTP_S1_PL1_BagIt".to_string(),
                    mode: "repository".to_string(),
                    xml_filename: "20261209_CARARE_MTP_S1_PL1_v1.xml".to_string(),
                    xml_content,
                    readme_content,
                    bag_info_template: format!(
                        "Source-Organization: Bonn Center for Digital Humanities (BCDH), University of Bonn\n\
                         Contact-Name: BCDH, University of Bonn\n\
                         Contact-Email: bcdh@uni-bonn.de\n\
                         External-Identifier: {}\n\
                         External-Description: CARARE 2.0.6 record for MTP_S1_PL1. Data package is archived in BonnData and listed in fetch.txt with SHA-256 and SHA-512.\n\
                         Bagging-Date: 2026-12-09\n\
                         Bag-Group-Identifier: MTP_S1_PL1\n\
                         Bag-Count: 1 of 2\n\
                         Payload-Oxum: {{{{PAYLOAD_OXUM}}}}\n\
                         Bag-Size: {{{{BAG_SIZE}}}}\n\
                         Bag-Software-Agent: HERMES (Heritage Metadata Entry System) v1.38.0\n\
                         Object-Inventory-Number: MTP_S1_PL1\n\
                         Package-Role: documentation\n\
                         Group-Member: MTP_S1_PL1.tar.gz (excavation raster / 3D elevation dataset)\n\
                         Metadata-Standard: CARARE 2.0.6\n\
                         Documentation-Profile: Digital Authenticity Profile (5 dimensions)\n\
                         Dataset-Version: 1\n",
                        dataset_pid
                    ),
                    fetch_txt_content: Some(format!(
                        "{} {} data/01_3D_Models/MTP_S1_PL1.tar.gz\n",
                        direct_download_url, data_res.archive_size_bytes
                    )),
                    data_packages: vec![ExternalDataPackageRef {
                        repo_folder: "01_3D_Models".to_string(),
                        archive_filename: data_res.archive_filename.clone(),
                        local_archive_path: data_res.archive_path.clone(),
                        size_bytes: data_res.archive_size_bytes,
                        sha256: data_res.archive_sha256.clone(),
                        sha512: data_res.archive_sha512.clone(),
                    }],
                },
                |_, _, _| {},
            )
            .expect("build_central_bag_core failed");

            let up_central = upload_file_to_bonndata_core(
                &BonnDataUploadRequest {
                    base_url: base_url.to_string(),
                    api_token: token.clone(),
                    persistent_id: dataset_pid.clone(),
                    file_path: central_res.archive_path.clone(),
                    directory_label: "03_Documentation".to_string(),
                    description: "Central RFC 8493 BagIt documentation package (1 of 2) with CARARE 2.0.6 XML, README.txt, fetch.txt & SHA-256/512 manifests.".to_string(),
                },
                |_, _, _, _| {},
            )
            .await
            .expect("upload central package failed");

            assert_eq!(up_central.filesize, central_res.archive_size_bytes);
            assert_eq!(up_central.md5.to_lowercase(), central_res.archive_md5.to_lowercase());

            println!(
                "[5/5] UPLOADED CENTRAL BAG (1 of 2): File-DOI={} | size={} | MD5={} (VERIFIED)",
                up_central.persistent_id, up_central.filesize, up_central.md5
            );
            println!(
                "\n=== LIVE BONNDATA DRAFT READY (UNPUBLISHED) ===\nURL: {}/dataset.xhtml?persistentId={}&version=DRAFT\n",
                base_url,
                urlencoding_pid(&dataset_pid)
            );
        });
    }
}
