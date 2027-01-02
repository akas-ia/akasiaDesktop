use crate::gateway::*;
use rusqlite::Connection;
use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{ipc::Channel, AppHandle, Manager};
use tauri_plugin_autostart::ManagerExt;
use tokio::sync::oneshot;

#[derive(Default)]
pub struct Pending(Mutex<Option<oneshot::Sender<()>>>);
const DB_ERROR: &str = "Historique local inaccessible";
pub(crate) fn open(app: &AppHandle) -> Result<Connection, String> {
    let dir = app.path().app_data_dir().map_err(|_| DB_ERROR)?;
    std::fs::create_dir_all(&dir).map_err(|_| DB_ERROR)?;
    let db = Connection::open(dir.join("akasia.sqlite3")).map_err(|_| DB_ERROR)?;
    init(&db).map_err(|_| DB_ERROR)?;
    Ok(db)
}

#[tauri::command]
pub fn settings(
    window: tauri::WebviewWindow,
    app: AppHandle,
    auto: Option<bool>,
) -> Result<Value, String> {
    panel(&window)?;
    let startup = app.autolaunch();
    if let Some(on) = auto {
        (if on {
            startup.enable()
        } else {
            startup.disable()
        })
        .map_err(|_| "Impossible de modifier le démarrage.")?;
    }
    Ok(json!({"auto":startup.is_enabled().ok(),"keys":KEYS.map(|name|key(name).is_some())}))
}
#[tauri::command]
pub fn messages(
    window: tauri::WebviewWindow,
    app: AppHandle,
    provider: String,
    model: String,
    erase: bool,
    endpoint: Option<String>,
) -> Result<Vec<Value>, String> {
    panel(&window)?;
    let provider = history_provider(&provider, endpoint.as_deref())?;
    let db = open(&app)?;
    if erase {
        clear(&db, &provider, &model).map_err(|_| DB_ERROR)?;
    }
    display_history(&db, &provider, &model).map_err(|_| DB_ERROR.into())
}
#[tauri::command]
pub fn stop(window: tauri::WebviewWindow, pending: tauri::State<Pending>) -> Result<(), String> {
    panel(&window)?;
    if let Some(tx) = pending.0.lock().unwrap().take() {
        let _ = tx.send(());
    }
    Ok(())
}
#[tauri::command]
pub async fn ask(
    window: tauri::WebviewWindow,
    selection: Option<crate::recall::Selection>,
    note: Option<crate::memory::Reference>,
    sources: Option<Vec<crate::documents::Key>>,
    app: AppHandle,
    pending: tauri::State<'_, Pending>,
    provider: String,
    model: String,
    question: String,
    endpoint: Option<String>,
    token: Option<String>,
    delta: Channel<String>,
) -> Result<String, String> {
    panel(&window)?;
    let _activity = crate::vault::activity()?;
    if question.trim().is_empty() || question.chars().count() > 16000 {
        return Err("Question vide ou trop longue.".into());
    }
    let storage_provider = history_provider(&provider, endpoint.as_deref())?;
    let isolated = selection.is_some();
    let (context, refs) = if let Some(selected) = selection {
        let prompt = crate::recall::prepare(&open(&app)?, selected, &question)?;
        (
            vec![json!({"role":"user","content":prompt})],
            String::from("[]"),
        )
    } else {
        let db = open(&app)?;
        let mut context = history(&db, &storage_provider, &model, 8).map_err(|_| DB_ERROR)?;
        let outbound = crate::memory::with_note(&db, &question, note)?;
        let (outbound, refs) =
            crate::documents::prepare(&db, outbound, sources.as_deref().unwrap_or_default())?;
        context.push(json!({"role":"user","content":outbound}));
        (context, refs)
    };
    let token = crate::credentials::resolve(&provider, endpoint.as_deref(), &model, token)?;
    let req = if provider == "compatible" {
        compatible_request(
            endpoint.as_deref().unwrap_or(""),
            &model,
            token.as_deref(),
            context,
        )?
    } else {
        request(&provider, &model, context)?
    };
    let (tx, rx) = oneshot::channel();
    {
        let mut current = pending.0.lock().unwrap();
        if current.is_some() {
            return Err("Une réponse est déjà en cours.".into());
        }
        *current = Some(tx);
    }
    let result = tokio::select! {
        biased;
        _=rx=>return Err("Envoi interrompu.".into()),
        answer=stream(req,|part|delta.send(part.into()).map_err(|_|"Panneau fermé.".into()))=>answer,
    };
    pending.0.lock().unwrap().take();
    let answer = result?;
    if isolated {
        return Ok(answer);
    }
    save_answer(
        &mut open(&app)?,
        &storage_provider,
        &model,
        &question,
        &answer,
        &refs,
    )
    .map_err(|_| DB_ERROR)?;
    Ok(answer)
}

fn panel(window: &tauri::WebviewWindow) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    Ok(())
}
