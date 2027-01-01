use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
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

fn shell(kind: &str) -> Result<CommandBuilder, String> {
    let program = match kind {
        "bash" if cfg!(windows) => r"C:\Program Files\Git\bin\bash.exe".to_owned(),
        "bash" | "zsh" | "pwsh" => kind.to_owned(),
        "powershell" if cfg!(windows) => "powershell.exe".into(),
        "opencode" if cfg!(windows) => "powershell.exe".into(),
        "opencode" => "opencode".into(),
        _ => return Err("Choix de terminal non pris en charge".into()),
    };
    let mut cmd = CommandBuilder::new(program);
    if kind == "opencode" && cfg!(windows) {
        cmd.args(["-NoProfile", "-Command", "opencode"]);
    }
    for name in crate::gateway::KEYS {
        cmd.env_remove(name);
    }
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");
    Ok(cmd)
}

impl Sessions {
    pub fn start(
        &self,
        kind: &str,
        folder: &Path,
        cols: u16,
        rows: u16,
        output: impl Fn(Vec<u8>) -> bool + Send + 'static,
    ) -> Result<u32, String> {
        if !folder.is_absolute() || !folder.is_dir() {
            return Err("Dossier introuvable. Choisis un autre projet.".into());
        }
        let mut cmd = shell(kind)?;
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
            format!("Impossible de lancer {kind}. Vérifie son installation et le PATH.")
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
        assert!(shell("bash -c whoami").is_err());
        assert!(pool
            .start("bash", Path::new("relative"), 80, 20, |_| true)
            .is_err());
        assert!(pool.write(555, "x".into()).is_err());
        assert_eq!(size(0, 65535).rows, 250);
    }
    #[cfg(unix)]
    #[test]
    fn real_terminal() {
        let pool = Sessions::default();
        let (tx, rx) = std::sync::mpsc::channel();
        let id = pool
            .start("bash", Path::new("/tmp"), 80, 24, move |v| {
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
