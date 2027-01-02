use crate::{chat, connectors, routines};
use tauri::{Manager, WebviewWindow};

pub fn start(app: tauri::AppHandle) {
    std::thread::spawn(move || loop {
        if let Err(e) = chat::open(&app).and_then(|mut db| routines::poll(&mut db)) {
            eprintln!("Akasia · {e}");
        }
        std::thread::sleep(std::time::Duration::from_secs(30));
    });
}
#[tauri::command]
pub async fn unread(app: tauri::AppHandle) -> Result<bool, String> {
    tauri::async_runtime::spawn_blocking(move || routines::unseen(&chat::open(&app)?))
        .await
        .map_err(|_| "Lecture interrompue.")?
}
#[tauri::command]
pub async fn routine_action(
    window: WebviewWindow,
    action: routines::Action,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        routines::run(&chat::open(window.app_handle())?, action)
    })
    .await
    .map_err(|_| "Lecture interrompue.")?
}
#[tauri::command]
pub async fn external_action(
    window: WebviewWindow,
    url: String,
    action: connectors::Action,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    let url = connectors::endpoint(&url)?;
    let label = action.describe()?;
    let question=format!("{label} ?\n\nDestination : {url}\n\nAutoriser uniquement cette opération avec les données affichées dans Akasia ?");
    let answer = rfd::AsyncMessageDialog::new()
        .set_title("Akasia · Autorisation")
        .set_description(question)
        .set_buttons(rfd::MessageButtons::YesNo)
        .show()
        .await;
    if answer != rfd::MessageDialogResult::Yes {
        return Err("Action annulée.".into());
    }
    connectors::send(url, action).await
}
