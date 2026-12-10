// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bagit;

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::path::Path;
use tauri::Emitter;
use tauri::Window;
use tokio::fs::File;
use tokio::io::AsyncReadExt;
use walkdir::WalkDir;

// 2. Your struct for progress tracking
#[derive(Clone, Serialize)]
struct ProgressPayload {
    filename: String,
    bytes_processed: u64,
    total_bytes: u64,
}

// 3. Your async commands and helper functions
#[tauri::command]
async fn generate_bag_hashes(
    window: Window,
    base_dir: String,
) -> Result<HashMap<String, String>, String> {
    let base_path = Path::new(&base_dir);
    if !base_path.is_dir() {
        return Err(format!(
            "Selected path is not an accessible directory: {}",
            base_dir
        ));
    }

    let mut file_hashes = HashMap::new();

    // Iterate through all files and folders in the base_dir recursively
    for entry_res in WalkDir::new(base_path).into_iter() {
        let entry = entry_res
            .map_err(|e| format!("Failed to traverse directory entry: {}", e))?;
        let path = entry.path();

        // We only want to hash files, skip directories
        if path.is_file() {
            let absolute_path_str = path.to_string_lossy().to_string();

            // Calculate the relative path for the BagIt manifest
            let relative_path = path
                .strip_prefix(base_path)
                .map_err(|e| {
                    format!(
                        "Failed to resolve relative path for {}: {}",
                        absolute_path_str, e
                    )
                })?
                .to_string_lossy()
                .replace("\\", "/");

            // Call hash function
            match hash_file_with_progress(&window, &absolute_path_str).await {
                Ok(hash) => {
                    file_hashes.insert(relative_path, hash);
                }
                Err(e) => {
                    return Err(format!("Failed to hash file {}: {}", relative_path, e));
                }
            }
        }
    }

    // Return the completed map to the Vue frontend
    Ok(file_hashes)
}

async fn hash_file_with_progress(window: &Window, path: &str) -> Result<String, std::io::Error> {
    let mut file = File::open(path).await?;
    let total_bytes = file.metadata().await?.len();

    let mut hasher = Sha256::new();
    let mut buffer = vec![0; 4 * 1024 * 1024];
    let mut bytes_processed: u64 = 0;

    let filename = Path::new(path)
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(path)
        .to_string();

    loop {
        let bytes_read = file.read(&mut buffer).await?;
        if bytes_read == 0 {
            break;
        }

        hasher.update(&buffer[..bytes_read]);
        bytes_processed += bytes_read as u64;

        let _ = window.emit(
            "hash-progress",
            ProgressPayload {
                filename: filename.clone(),
                bytes_processed,
                total_bytes,
            },
        );
    }

    let hash_result = hasher.finalize();
    Ok(format!("{:x}", hash_result))
}

#[tauri::command]
async fn read_portable_config() -> Result<Option<String>, String> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()));
    if let Some(dir) = exe_dir {
        let cfg_path = dir.join("hermes.config.json");
        if cfg_path.is_file() {
            let content = std::fs::read_to_string(&cfg_path)
                .map_err(|e| format!("Failed to read hermes.config.json: {}", e))?;
            return Ok(Some(content));
        }
    }
    Ok(None)
}

#[tauri::command]
async fn open_manual_window(app: tauri::AppHandle) -> Result<(), String> {
    use tauri::Manager;
    if let Some(window) = app.get_webview_window("manual") {
        let _ = window.show();
        let _ = window.set_focus();
    } else {
        tauri::WebviewWindowBuilder::new(&app, "manual", tauri::WebviewUrl::App("manual.html".into()))
            .title("HERMES — Wissenschaftliches Referenzhandbuch / Scholarly Manual")
            .inner_size(1280.0, 850.0)
            .build()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Appends a message to %LOCALAPPDATA%\de.uni-bonn.bcdh\hermes_crash.log.
/// Release builds have no console (windows_subsystem = "windows"), so startup
/// errors would otherwise be invisible.
fn write_crash_log(msg: &str) {
    use std::io::Write;
    let dir = std::env::var("LOCALAPPDATA")
        .map(|p| std::path::PathBuf::from(p).join("de.uni-bonn.bcdh"))
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = std::fs::create_dir_all(&dir);
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(dir.join("hermes_crash.log"))
    {
        let ts = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let _ = writeln!(f, "[unix {}] {}", ts, msg);
    }
}

fn main() {
    std::panic::set_hook(Box::new(|info| {
        let bt = std::backtrace::Backtrace::force_capture();
        write_crash_log(&format!("PANIC: {}\n{}", info, bt));
    }));

    let result = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            generate_bag_hashes,
            open_manual_window,
            read_portable_config,
            bagit::build_data_bag_targz,
            bagit::build_central_bag_targz,
            bagit::upload_file_to_bonndata_stream,
            bagit::upload_text_file_to_bonndata,
            bagit::upload_file_to_zenodo_stream,
            bagit::upload_text_file_to_zenodo,
            bagit::plan_source_split_chunks,
            bagit::inspect_existing_bag_targz,
            bagit::read_bagit_targz_xml
        ])
        .run(tauri::generate_context!());

    if let Err(e) = result {
        write_crash_log(&format!("Tauri run error: {:?}", e));
        std::process::exit(1);
    }
}
