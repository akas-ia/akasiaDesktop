use portable_pty::{native_pty_system, MasterPty, PtySize};
use std::{
    collections::HashMap,
    io::{Read, Write},
    path::Path,
    sync::{
        atomic::{AtomicBool, AtomicU32, Ordering},
        mpsc::{sync_channel, SyncSender},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};

struct Session {
    input: SyncSender<String>,
    stop: Arc<AtomicBool>,
    master: Box<dyn MasterPty + Send>,
}
impl Drop for Session {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Release);
    }
}
#[derive(Default, Clone)]
pub struct Sessions(Arc<Mutex<HashMap<u32, Session>>>);
static NEXT: AtomicU32 = AtomicU32::new(1);

fn size(cols: u16, rows: u16) -> PtySize {
    PtySize {
        cols: cols.clamp(2, 500),
        rows: rows.clamp(2, 250),
        pixel_width: 0,
        pixel_height: 0,
    }
}

impl Sessions {
    pub fn start(
        &self,
        shell: &str,
        agent: Option<&str>,
        folder: &Path,
        cols: u16,
        rows: u16,
        output: impl Fn(Vec<u8>) -> bool + Send + 'static,
    ) -> Result<u32, String> {
        if !folder.is_absolute() || !folder.is_dir() {
            return Err("Dossier introuvable. Choisis un autre projet.".into());
        }
        let mut cmd = crate::cli::command(shell, agent)?;
        cmd.cwd(folder);
        let mut map = self.0.lock().unwrap();
        if map.len() >= 8 {
            return Err("Ferme un des huit terminaux actifs.".into());
        }
        let pair = native_pty_system()
            .openpty(size(cols, rows))
            .map_err(|e| format!("PTY indisponible : {e}"))?;
        let mut reader = pair.master.try_clone_reader().map_err(|e| e.to_string())?;
        let mut writer = pair.master.take_writer().map_err(|e| e.to_string())?;
        let mut child = pair.slave.spawn_command(cmd).map_err(|_| {
            format!(
                "Impossible de lancer {} via {shell}. Vérifie son installation et le PATH.",
                agent.unwrap_or(shell)
            )
        })?;
        drop(pair.slave);
        let id = NEXT.fetch_add(1, Ordering::Relaxed);
        let stop = Arc::new(AtomicBool::new(false));
        let (input, rx) = sync_channel::<String>(128);
        map.insert(
            id,
            Session {
                input,
                master: pair.master,
                stop: stop.clone(),
            },
        );
        drop(map);
        thread::spawn(move || {
            for data in rx {
                if writer
                    .write_all(data.as_bytes())
                    .and_then(|_| writer.flush())
                    .is_err()
                {
                    break;
                }
            }
        });
        let closed = stop.clone();
        thread::spawn(move || {
            let mut buf = [0; 4096];
            loop {
                match reader.read(&mut buf) {
                    Ok(0) => break,
                    Ok(n) => {
                        if !output(buf[..n].to_vec()) {
                            break;
                        }
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                    Err(_) => break,
                }
            }
            closed.store(true, Ordering::Release);
            output(vec![]);
        });
        let owner = Arc::downgrade(&self.0);
        thread::spawn(move || {
            loop {
                match child.try_wait() {
                    Ok(Some(_)) => break,
                    Ok(None) if !stop.load(Ordering::Acquire) => {
                        thread::sleep(Duration::from_millis(100))
                    }
                    _ => {
                        let _ = child.kill();
                        let _ = child.wait();
                        break;
                    }
                }
            }
            if let Some(map) = owner.upgrade() {
                map.lock().unwrap().remove(&id);
            }
        });
        Ok(id)
    }
    pub fn write(&self, id: u32, data: String) -> Result<(), String> {
        if data.len() > 65536 {
            return Err("Collage limité à 64 Kio".into());
        }
        self.0
            .lock()
            .unwrap()
            .get(&id)
            .ok_or("Session terminée")?
            .input
            .try_send(data)
            .map_err(|_| "Terminal occupé ou fermé".into())
    }
    pub fn resize(&self, id: u32, cols: u16, rows: u16) -> Result<(), String> {
        if let Some(s) = self.0.lock().unwrap().get(&id) {
            s.master
                .resize(size(cols, rows))
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }
    pub fn close(&self, id: u32) {
        self.0.lock().unwrap().remove(&id);
    }
    pub fn active(&self) -> Result<bool, String> {
        Ok(!self
            .0
            .lock()
            .map_err(|_| "État des terminaux indisponible.")?
            .is_empty())
    }
    pub fn shutdown(&self) {
        self.0.lock().unwrap().clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_invalid_input() {
        let pool = Sessions::default();
        assert!(!pool.active().unwrap());
        assert!(crate::cli::command("bash -c whoami", None).is_err());
        assert!(pool
            .start("bash", None, Path::new("relative"), 80, 20, |_| true)
            .is_err());
        assert!(pool.write(555, "x".into()).is_err());
        assert_eq!(size(0, 65535).rows, 250);
    }
    #[cfg(unix)]
    #[test]
    fn cli_runs_in_selected_shell_and_project() {
        use std::{env, fs, os::unix::fs::PermissionsExt};
        struct RestorePath(Option<std::ffi::OsString>);
        impl Drop for RestorePath {
            fn drop(&mut self) {
                if let Some(path) = self.0.take() {
                    env::set_var("PATH", path);
                } else {
                    env::remove_var("PATH");
                }
            }
        }
        let dir = env::temp_dir().join(format!("akasia-pty-cli-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let executable = dir.join("codex");
        fs::write(&executable, "#!/bin/sh\nprintf 'AGENT_START %s\\n' \"$PWD\"\nread line\nprintf 'AGENT_INPUT %s\\n' \"$line\"\n").unwrap();
        fs::set_permissions(&executable, fs::Permissions::from_mode(0o755)).unwrap();
        let original = env::var_os("PATH");
        let _restore = RestorePath(original.clone());
        let paths = std::iter::once(dir.clone())
            .chain(original.as_deref().into_iter().flat_map(env::split_paths));
        env::set_var("PATH", env::join_paths(paths).unwrap());
        let pool = Sessions::default();
        let (tx, rx) = std::sync::mpsc::channel();
        let id = pool
            .start("sh", Some("codex"), &dir, 80, 24, move |v| {
                tx.send(v).is_ok()
            })
            .unwrap();
        pool.write(id, "bonjour\r".into()).unwrap();
        let mut output = vec![];
        loop {
            let bytes = rx.recv_timeout(Duration::from_secs(8)).unwrap();
            if bytes.is_empty() {
                break;
            }
            output.extend(bytes);
        }
        let text = String::from_utf8_lossy(&output);
        assert!(
            text.contains("AGENT_START")
                && text.contains(dir.to_str().unwrap())
                && text.contains("AGENT_INPUT bonjour"),
            "{text}"
        );
        pool.shutdown();
        fs::remove_dir_all(dir).unwrap();
    }
    #[cfg(unix)]
    #[test]
    fn real_terminal() {
        let pool = Sessions::default();
        let (tx, rx) = std::sync::mpsc::channel();
        let id = pool
            .start("bash", None, Path::new("/tmp"), 80, 24, move |v| {
                tx.send(v).is_ok()
            })
            .unwrap();
        pool.resize(id, 91, 32).unwrap();
        pool.write(id, "stty size; pwd; printf 'Aka%s\\n' sia; exit\r".into())
            .unwrap();
        let mut all = vec![];
        loop {
            let bytes = rx.recv_timeout(Duration::from_secs(8)).unwrap();
            if bytes.is_empty() {
                break;
            }
            all.extend(bytes)
        }
        let s = String::from_utf8_lossy(&all);
        assert!(
            s.contains("32 91") && s.contains("/tmp") && s.contains("Akasia"),
            "{s}"
        );
        pool.close(id);
        pool.shutdown();
    }
}
