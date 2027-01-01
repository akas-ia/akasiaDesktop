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
pub fn terminal_info(window: WebviewWindow) -> Result<(&'static str, PathBuf), String> {
    check(&window)?;
    Ok((
        std::env::consts::OS,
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
    kind: String,
    folder: PathBuf,
    cols: u16,
    rows: u16,
    output: Channel<Vec<u8>>,
) -> Result<u32, String> {
    check(&window)?;
    let handle = pool.inner().clone();
    tauri::async_runtime::spawn_blocking(move || {
        handle.start(&kind, &folder, cols, rows, move |chunk| {
            output.send(chunk).is_ok()
        })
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
