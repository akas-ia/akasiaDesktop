use crate::{
    chat,
    documents::{self, Document, Hit, Key, Report},
    extract,
};
use tauri::{Manager, WebviewWindow};

fn check(window: &WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    Ok(())
}
fn open(window: &WebviewWindow) -> Result<rusqlite::Connection, String> {
    check(window)?;
    let db = chat::open(window.app_handle())?;
    documents::init(&db)?;
    Ok(db)
}

#[tauri::command]
pub async fn document_import(
    window: WebviewWindow,
    folder: bool,
) -> Result<Option<Report>, String> {
    check(&window)?;
    let picker = rfd::AsyncFileDialog::new();
    let roots = if folder {
        picker
            .set_title("Indexer les documents de ce dossier et de ses sous-dossiers")
            .pick_folder()
            .await
            .map(|dir| vec![dir.path().to_owned()])
    } else {
        picker
            .set_title("Choisir les documents à indexer")
            .add_filter("Documents", extract::TYPES)
            .pick_files()
            .await
            .map(|files| files.iter().map(|f| f.path().to_owned()).collect())
    };
    let Some(roots) = roots else { return Ok(None) };
    tauri::async_runtime::spawn_blocking(move || {
        documents::import(&mut chat::open(window.app_handle())?, roots).map(Some)
    })
    .await
    .map_err(|_| "Import interrompu.".to_string())?
}
#[tauri::command]
pub async fn document_list(window: WebviewWindow) -> Result<Vec<Document>, String> {
    documents::list(&open(&window)?)
}
#[tauri::command]
pub async fn document_search(
    window: WebviewWindow,
    query: String,
    doc: Option<i64>,
    offset: u32,
) -> Result<Vec<Hit>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        documents::search(&open(&window)?, &query, doc, offset)
    })
    .await
    .map_err(|_| "Recherche interrompue.".to_string())?
}
#[tauri::command]
pub async fn document_passage(window: WebviewWindow, key: Key) -> Result<Hit, String> {
    documents::get(&open(&window)?, &key)
}
#[tauri::command]
pub async fn document_remove(
    window: WebviewWindow,
    doc: Option<i64>,
    all: bool,
) -> Result<(), String> {
    if doc.is_none() != all {
        return Err("Sélection invalide.".into());
    }
    tauri::async_runtime::spawn_blocking(move || documents::remove(&open(&window)?, doc))
        .await
        .map_err(|_| "Suppression interrompue.".to_string())?
}
