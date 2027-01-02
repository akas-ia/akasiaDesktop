use crate::pty::Sessions;
use std::path::PathBuf;
use tauri::{ipc::Channel, Manager, State, WebviewWindow};

fn check(window: &WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Fenêtre non autorisée".into());
    }
    Ok(())
}
#[tauri::command]
pub fn terminal_info(window: WebviewWindow) -> Result<crate::cli::Catalog, String> {
    check(&window)?;
    Ok(crate::cli::catalog(
        window.path().home_dir().map_err(|e| e.to_string())?,
    ))
}
#[tauri::command]
pub async fn project_folder(window: WebviewWindow) -> Result<Option<PathBuf>, String> {
    check(&window)?;
    Ok(rfd::AsyncFileDialog::new()
        .set_title("Choisir un projet")
        .pick_folder()
        .await
        .map(|p| p.path().to_owned()))
}
#[tauri::command]
pub async fn terminal_start(
    window: WebviewWindow,
    pool: State<'_, Sessions>,
    shell: String,
    agent: Option<String>,
    folder: PathBuf,
    cols: u16,
    rows: u16,
    output: Channel<Vec<u8>>,
) -> Result<u32, String> {
    check(&window)?;
    let handle = pool.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        let _activity = crate::vault::activity()?;
        handle.start(
            &shell,
            agent.as_deref(),
            &folder,
            cols,
            rows,
            move |chunk| output.send(chunk).is_ok(),
        )
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub fn terminal_write(
    window: WebviewWindow,
    pool: State<Sessions>,
    id: u32,
    data: String,
) -> Result<(), String> {
    check(&window)?;
    pool.write(id, data)
}
#[tauri::command]
pub fn terminal_resize(
    window: WebviewWindow,
    pool: State<Sessions>,
    id: u32,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    check(&window)?;
    pool.resize(id, cols, rows)
}
#[tauri::command]
pub fn terminal_close(window: WebviewWindow, pool: State<Sessions>, id: u32) -> Result<(), String> {
    check(&window)?;
    pool.close(id);
    Ok(())
}
