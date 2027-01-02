use crate::{backup, chat};
use rfd::{AsyncFileDialog, AsyncMessageDialog, MessageButtons, MessageDialogResult, MessageLevel};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{Manager, WebviewWindow};

// Shared by chat and terminal launches. Restoration needs exclusive access.
static ACTIVITY: tokio::sync::RwLock<()> = tokio::sync::RwLock::const_new(());
pub fn activity() -> Result<tokio::sync::RwLockReadGuard<'static, ()>, String> {
    ACTIVITY
        .try_read()
        .map_err(|_| "Restauration en cours.".into())
}

#[tauri::command]
pub async fn backup_action(
    window: WebviewWindow,
    op: String,
    password: String,
) -> Result<Option<String>, String> {
    if window.label() != "main" {
        return Err("Panneau requis.".into());
    }
    backup::password(&password)?;
    static LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
    let _guard = LOCK
        .try_lock()
        .map_err(|_| "Une opération est déjà en cours.")?;
    let app = window.app_handle().clone();
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Horloge indisponible.")?
        .as_millis();
    let dialog = AsyncFileDialog::new().add_filter("Sauvegarde Akasia", &["akasia"]);
    let interrupted = "Opération interrompue.";
    if op == "save" {
        let Some(file) = dialog
            .set_title("Créer une sauvegarde chiffrée")
            .set_file_name(format!("Akasia-{stamp}.akasia"))
            .save_file()
            .await
        else {
            return Ok(None);
        };
        return tauri::async_runtime::spawn_blocking(move || {
            let mut path = file.path().to_owned();
            if path.extension().is_none() {
                path.set_extension("akasia");
            }
            if path.extension().and_then(|s| s.to_str()) != Some("akasia") {
                return Err("Choisis un nouveau fichier .akasia.".into());
            }
            backup::save(&mut chat::open(&app)?, &password, &path)?;
            Ok(Some(format!("Sauvegarde créée dans {}", path.display())))
        })
        .await
        .map_err(|_| interrupted)?;
    }
    if !matches!(op.as_str(), "verify" | "restore") {
        return Err("Action inconnue.".into());
    }
    let Some(file) = dialog
        .set_title("Ouvrir une sauvegarde Akasia")
        .pick_file()
        .await
    else {
        return Ok(None);
    };
    let (snap, password) = tauri::async_runtime::spawn_blocking(move || {
        backup::read(&password, file.path()).map(|s| (s, password))
    })
    .await
    .map_err(|_| interrupted)??;
    let summary = snap.summary();
    if op == "verify" {
        return Ok(Some(format!("Archive vérifiée. {summary}")));
    }
    let _exclusive = ACTIVITY.try_write().map_err(|_| {
        "Attends la fin de la réponse IA ou du lancement du terminal avant de restaurer."
    })?;
    if app.state::<crate::pty::Sessions>().active()? {
        return Err("Ferme les terminaux et agents CLI actifs avant de restaurer.".into());
    }
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|_| "Dossier inaccessible.")?
        .join("backups");
    let recovery = dir.join(format!("avant-restauration-{stamp}.akasia"));
    let yes=AsyncMessageDialog::new().set_title("Remplacer les données locales ?").set_level(MessageLevel::Warning)
 .set_description(format!("{summary}\n\nLes données actuelles seront remplacées et Akasia redémarrera. Les brouillons non enregistrés seront perdus.\n\nUne copie de secours sera chiffrée avec le même mot de passe dans {}.\n\nConfirmer le remplacement ?",recovery.display()))
 .set_buttons(MessageButtons::YesNo).show().await;
    if yes != MessageDialogResult::Yes {
        return Ok(None);
    }
    let handle = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::create_dir_all(dir).map_err(|_| "Dossier de secours inaccessible.")?;
        backup::restore(&mut chat::open(&handle)?, snap, &password, &recovery)
    })
    .await
    .map_err(|_| interrupted)??;
    app.restart()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exclusive_restore() {
        let chat = activity().unwrap();
        assert!(ACTIVITY.try_write().is_err());
        drop(chat);
        let restore = ACTIVITY.try_write().unwrap();
        assert!(activity().is_err());
        drop(restore);
        assert!(activity().is_ok());
    }
}
