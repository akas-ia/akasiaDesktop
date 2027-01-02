use crate::{
    chat,
    memory::{self, Draft, Note, Reference},
    Companion, PanelAction,
};
use tauri::{Manager, WebviewWindow};

fn panel(window: &WebviewWindow) -> Result<rusqlite::Connection, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    let db = chat::open(window.app_handle())?;
    memory::init(&db)?;
    Ok(db)
}

#[tauri::command]
pub async fn note_list(
    window: WebviewWindow,
    query: String,
    pinned: bool,
    offset: u32,
) -> Result<Vec<Note>, String> {
    memory::list(&panel(&window)?, &query, pinned, offset)
}
#[tauri::command]
pub async fn note_get(window: WebviewWindow, id: i64) -> Result<Note, String> {
    memory::get(&panel(&window)?, id)
}
#[tauri::command]
pub async fn note_save(
    window: WebviewWindow,
    target: Option<Reference>,
    draft: Draft,
) -> Result<Note, String> {
    memory::save(&mut panel(&window)?, target, draft)
}
#[tauri::command]
pub async fn note_delete(window: WebviewWindow, target: Reference) -> Result<(), String> {
    memory::remove(&panel(&window)?, target)
}

// The floating window can capture a short note, never read or replace one.
#[tauri::command]
pub async fn quick_note(window: WebviewWindow, text: String) -> Result<(), String> {
    if window.label() != "robot" || text.chars().count() > 4000 {
        return Err("Saisie rapide invalide.".into());
    }
    let mut db = chat::open(window.app_handle())?;
    memory::init(&db)?;
    memory::save(
        &mut db,
        None,
        Draft {
            title: String::new(),
            body: text,
            tags: String::new(),
            pinned: false,
            source: "Robot".into(),
        },
    )?;
    if let Ok(guard) = window.state::<Companion>().chat.lock() {
        if let Some(sink) = guard.as_ref() {
            let _ = sink.send(PanelAction::NotesChanged);
        }
    }
    Ok(())
}
