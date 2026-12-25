use serde::Serialize;

#[derive(Serialize)]
pub struct AppInfo {
    name: &'static str,
    version: &'static str,
    status: &'static str,
}

#[tauri::command]
pub fn app_info() -> AppInfo {
    AppInfo {
        name: "NOVA Desktop",
        version: env!("CARGO_PKG_VERSION"),
        status: "scaffold",
    }
}
