mod chat;
mod commands;
mod gateway;
mod launcher;
mod pty;
mod terminal;
use tauri::{Manager, WindowEvent};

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

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .manage(chat::Pending::default())
        .manage(pty::Sessions::default())
        .setup(|app| {
            let robot = app.get_webview_window("robot").unwrap();
            if let Ok(Some(screen)) = robot.primary_monitor() {
                let area = screen.work_area();
                let scale = screen.scale_factor();
                let x = area.position.x + (area.size.width as i32 - (190.0 * scale) as i32).max(0);
                let y = area.position.y + (area.size.height as i32 - (218.0 * scale) as i32).max(0);
                let _ = robot.set_position(tauri::PhysicalPosition::new(x, y));
            }
            robot.show()?;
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
            terminal::terminal_info,
            terminal::terminal_start,
            terminal::terminal_close,
            terminal::terminal_write,
            terminal::terminal_resize,
            terminal::project_folder,
            chat::ask,
            chat::stop,
            chat::settings,
            chat::messages,
            show_panel,
            quit,
            launcher::launch
        ])
        .run(tauri::generate_context!())
        .expect("Akasia ne peut pas démarrer");
}
