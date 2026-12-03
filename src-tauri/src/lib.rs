use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init());

    #[cfg(desktop)]
    {
        builder = builder
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_process::init());
    }

    builder
        .invoke_handler(tauri::generate_handler![app_version, download_library_file])
        .run(tauri::generate_context!())
        .expect("error while running Exposé AI");
}

#[tauri::command]
fn app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[tauri::command]
async fn download_library_file(
    app: tauri::AppHandle,
    url: String,
    file_name: String,
) -> Result<u64, String> {
    if !url.starts_with("https://") {
        return Err("invalid_url".to_string());
    }
    let safe: String = file_name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .collect();
    if safe.is_empty() || safe.contains("..") {
        return Err("invalid_file_name".to_string());
    }
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?
        .join("books");
    std::fs::create_dir_all(&dir).map_err(|error| error.to_string())?;
    let response = reqwest::get(&url).await.map_err(|error| error.to_string())?;
    if !response.status().is_success() {
        return Err(format!("http_{}", response.status().as_u16()));
    }
    let bytes = response.bytes().await.map_err(|error| error.to_string())?;
    std::fs::write(dir.join(&safe), &bytes).map_err(|error| error.to_string())?;
    Ok(bytes.len() as u64)
}
