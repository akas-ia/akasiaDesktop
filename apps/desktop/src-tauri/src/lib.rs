mod backup;
mod vault;
mod automation;
mod chat;
mod cli;
mod commands;
mod connectors;
mod credentials;
mod documents;
mod extract;
mod gateway;
mod hub;
mod launcher;
mod library;
mod memory;
mod notes;
mod projects;
mod pty;
mod recall;
mod routines;
mod terminal;
use std::sync::Mutex;
use tauri::{ipc::Channel, Manager, WindowEvent};

#[derive(Default)]
struct Companion {
    anchor: Mutex<Option<tauri::PhysicalPosition<i32>>>,
    chat: Mutex<Option<Channel<PanelAction>>>,
}

#[derive(Clone, serde::Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
enum PanelAction {
    Draft { text: String },
    Agents,
    TerminalPicker,
    NotesChanged,
}
#[tauri::command]
fn connect_chat(
    window: tauri::WebviewWindow,
    state: tauri::State<Companion>,
    sink: Channel<PanelAction>,
) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Panneau requis".into());
    }
    *state.chat.lock().map_err(|_| "Chat indisponible")? = Some(sink);
    Ok(())
}

#[tauri::command]
fn quick_draft(
    window: tauri::WebviewWindow,
    state: tauri::State<Companion>,
    text: String,
) -> Result<(), String> {
    if window.label() != "robot" || text.trim().is_empty() || text.chars().count() > 4000 {
        return Err("Message invalide".into());
    }
    let sink = state
        .chat
        .lock()
        .map_err(|_| "Chat indisponible")?
        .clone()
        .ok_or("Chat en préparation")?;
    show_panel(window.app_handle().clone())?;
    sink.send(PanelAction::Draft { text })
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn show_agents(app: tauri::AppHandle, state: tauri::State<Companion>) -> Result<(), String> {
    let sink = state
        .chat
        .lock()
        .map_err(|_| "Panneau indisponible")?
        .clone()
        .ok_or("Panneau en préparation")?;
    show_panel(app)?;
    sink.send(PanelAction::Agents).map_err(|e| e.to_string())
}

#[tauri::command]
fn show_terminal_picker(app: tauri::AppHandle, state: tauri::State<Companion>) -> Result<(), String> {
    let sink = state
        .chat
        .lock()
        .map_err(|_| "Panneau indisponible")?
        .clone()
        .ok_or("Panneau en préparation")?;
    show_panel(app)?;
    sink.send(PanelAction::TerminalPicker).map_err(|e| e.to_string())
}

#[tauri::command]
fn quick_size(
    window: tauri::WebviewWindow,
    state: tauri::State<Companion>,
    expanded: bool,
) -> Result<(), String> {
    if window.label() != "robot" {
        return Err("Compagnon requis".into());
    }
    let mut anchor = state.anchor.lock().map_err(|_| "Position indisponible")?;
    if anchor.is_some() == expanded {
        return Ok(());
    }
    let mut pos = window.outer_position().map_err(|e| e.to_string())?;
    let scale = window.scale_factor().map_err(|e| e.to_string())?;
    let width = if expanded { 320.0 } else { 140.0 };
    let size = tauri::LogicalSize::new(width, 176.0);
    let screen = window.current_monitor().ok().flatten();
    let original = pos;
    if expanded {
        pos.x -= (90.0 * scale).round() as i32;
    } else if let Some(saved) = *anchor {
        pos = saved;
    }
    if let Some(screen) = screen {
        let area = screen.work_area();
        let limit = (area.size.width as i32 - (width * scale).round() as i32).max(0);
        pos.x = pos.x.clamp(area.position.x, area.position.x + limit);
    }
    window.set_size(size).map_err(|e| e.to_string())?;
    *anchor = expanded.then_some(original);
    let _ = window.set_position(pos);
    Ok(())
}

#[tauri::command]
fn show_panel(app: tauri::AppHandle) -> Result<(), String> {
    let win = app
        .get_webview_window("main")
        .ok_or("Panneau introuvable")?;
    win.show().map_err(|e| e.to_string())?;
    win.unminimize().map_err(|e| e.to_string())?;
    win.set_focus().map_err(|e| e.to_string())
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.state::<pty::Sessions>().shutdown();
    app.exit(0);
}

#[tauri::command]
async fn project_action(
    window: tauri::WebviewWindow,
    action: projects::Action,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        projects::run(&chat::open(window.app_handle())?, action)
    })
    .await
    .map_err(|_| "Opération interrompue.".to_string())?
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(Companion::default())
        .manage(chat::Pending::default())
        .manage(pty::Sessions::default())
        .setup(|app| {
            let robot = app.get_webview_window("robot").unwrap();
            if let Ok(Some(screen)) = robot.primary_monitor() {
                let area = screen.work_area();
                let scale = screen.scale_factor();
                let x = area.position.x + (area.size.width as i32 - (166.0 * scale) as i32).max(0);
                let y = area.position.y + (area.size.height as i32 - (210.0 * scale) as i32).max(0);
                let _ = robot.set_position(tauri::PhysicalPosition::new(x, y));
            }
            robot.show()?;
            automation::start(app.handle().clone());
            Ok(())
        })
        .on_window_event(|w, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if w.label() == "main" {
                    api.prevent_close();
                    let _ = w.hide();
                } else {
                    w.state::<pty::Sessions>().shutdown();
                    w.app_handle().exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_info,
            project_action,
            project_recall,
            workspace_action,
            vault::backup_action,
            automation::routine_action,
            credentials::credential_action,
            credentials::test_connection,
            automation::unread,
            automation::external_action,
            terminal::terminal_info,
            terminal::terminal_start,
            terminal::terminal_close,
            terminal::terminal_write,
            terminal::terminal_resize,
            terminal::project_folder,
            library::document_import,
            library::document_list,
            library::document_search,
            library::document_passage,
            library::document_remove,
            notes::note_list,
            notes::note_get,
            notes::note_save,
            notes::note_delete,
            notes::quick_note,
            chat::ask,
            chat::stop,
            chat::settings,
            chat::messages,
            connect_chat,
            quick_size,
            quick_draft,
            show_panel,
            show_agents,
            quit,
            show_terminal_picker,
            launcher::external_terminals,
            launcher::launch
        ])
        .run(tauri::generate_context!())
        .expect("Akasia ne peut pas démarrer");
}

#[tauri::command]
async fn project_recall(
    window: tauri::WebviewWindow,
    project: i64,
    query: String,
    semantic: bool,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    let data = tauri::async_runtime::spawn_blocking(move || {
        recall::candidates(&chat::open(window.app_handle())?, project)
    })
    .await
    .map_err(|_| "Lecture interrompue.")??;
    Ok(serde_json::json!(
        recall::search(data, query, semantic).await?
    ))
}

#[tauri::command]
async fn workspace_action(
    window: tauri::WebviewWindow,
    op: String,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    let mut files = Vec::new();
    match op.as_str() {
        "import" => {
            let Some(paths) = rfd::AsyncFileDialog::new()
                .set_title("Importer des notes Markdown")
                .add_filter("Markdown", &["md", "markdown"])
                .pick_files()
                .await
            else {
                return Ok(serde_json::Value::Null);
            };
            files.extend(paths.into_iter().map(|p| p.path().to_owned()));
        }
        "export" => {
            let Some(folder) = rfd::AsyncFileDialog::new()
                .set_title("Exporter toutes les notes dans un nouveau sous-dossier")
                .pick_folder()
                .await
            else {
                return Ok(serde_json::Value::Null);
            };
            files.push(folder.path().to_owned());
        }
        _ => {}
    }
    tauri::async_runtime::spawn_blocking(move || {
        let mut db = chat::open(window.app_handle())?;
        match op.as_str() {
            "import" => hub::import(&mut db, files),
            "export" => hub::export(&db, &files[0]),
            _ => hub::load(&db, &op),
        }
    })
    .await
    .map_err(|_| "Opération interrompue.")?
}
