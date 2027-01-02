use std::{path::PathBuf, process::Command};

type Entry = (
    &'static str,
    &'static str,
    &'static str,
    &'static [&'static str],
);

fn terminals(os: &str) -> &'static [Entry] {
    match os {
        "windows" => &[
            ("wt", "Windows Terminal", "wt.exe", &[]),
            ("cmd", "CMD", "cmd.exe", &[]),
            (
                "powershell",
                "PowerShell",
                "powershell.exe",
                &["-NoProfile"],
            ),
            ("pwsh", "PowerShell (pwsh)", "pwsh.exe", &[]),
            ("bash", "Bash", "bash.exe", &["--login", "-i"]),
        ],
        "macos" => &[
            (
                "terminal",
                "Terminal",
                "/System/Applications/Utilities/Terminal.app",
                &[],
            ),
            ("iterm", "iTerm", "/Applications/iTerm.app", &[]),
            ("kitty", "Kitty", "/Applications/kitty.app", &[]),
            ("alacritty", "Alacritty", "/Applications/Alacritty.app", &[]),
            ("warp", "Warp", "/Applications/Warp.app", &[]),
        ],
        "linux" => &[
            ("default", "Terminal système", "x-terminal-emulator", &[]),
            ("gnome", "GNOME Terminal", "gnome-terminal", &[]),
            ("konsole", "Konsole", "konsole", &[]),
            ("xfce", "Xfce Terminal", "xfce4-terminal", &[]),
            ("kitty", "Kitty", "kitty", &[]),
            ("alacritty", "Alacritty", "alacritty", &[]),
            ("xterm", "XTerm", "xterm", &[]),
            ("tilix", "Tilix", "tilix", &[]),
        ],
        _ => &[],
    }
}
fn resolve(program: &str) -> Option<PathBuf> {
    let p = PathBuf::from(program);
    if p.is_absolute() {
        return (p.is_dir() || crate::cli::executable(&p)).then_some(p);
    }
    crate::cli::search_paths()
        .iter()
        .map(|d| d.join(program))
        .find(|p| {
            let path = p.to_string_lossy().to_lowercase();
            crate::cli::executable(p)
                && !(program == "bash.exe"
                    && (path.contains("system32") || path.contains("windowsapps")))
        })
}
#[derive(serde::Serialize)]
pub struct TerminalChoice {
    id: &'static str,
    label: &'static str,
}
#[tauri::command]
pub fn external_terminals() -> Vec<TerminalChoice> {
    terminals(std::env::consts::OS)
        .iter()
        .filter(|e| resolve(e.2).is_some())
        .map(|e| TerminalChoice {
            id: e.0,
            label: e.1,
        })
        .collect()
}
fn spawn(mut cmd: Command, console: bool) -> Result<(), String> {
    for name in crate::gateway::KEYS {
        cmd.env_remove(name);
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        if console {
            cmd.creation_flags(0x10);
        }
    }
    #[cfg(not(windows))]
    let _ = console;
    let mut child = cmd
        .spawn()
        .map_err(|_| "Lancement impossible. Vérifie l’installation et le PATH.")?;
    std::thread::spawn(move || {
        let _ = child.wait();
    });
    Ok(())
}
#[tauri::command]
pub fn launch(tool: String, terminal: Option<String>) -> Result<(), String> {
    let os = std::env::consts::OS;
    if tool == "terminal" {
        let chosen = terminal.as_deref().ok_or("Choisis un terminal.")?;
        let e = terminals(os)
            .iter()
            .find(|e| e.0 == chosen)
            .ok_or("Terminal inconnu.")?;
        let path = resolve(e.2).ok_or("Terminal non détecté. Actualise la liste.")?;
        let mut cmd = if os == "macos" {
            let mut c = Command::new("/usr/bin/open");
            c.arg("-a").arg(path);
            c
        } else {
            Command::new(path)
        };
        cmd.args(e.3);
        return spawn(cmd, os == "windows" && chosen != "wt");
    }
    if tool != "editor" {
        return Err("Outil inconnu.".into());
    }
    let cmd = match os {
        "windows" => {
            let mut c = Command::new("cmd.exe");
            c.args(["/d", "/c", "code.cmd"]);
            c
        }
        "macos" => {
            let mut c = Command::new("/usr/bin/open");
            c.args(["-a", "Visual Studio Code"]);
            c
        }
        _ => Command::new("code"),
    };
    spawn(cmd, false)
}
#[test]
fn registered_terminals_only() {
    for os in ["linux", "windows", "macos"] {
        let list = terminals(os);
        assert!(!list.is_empty());
        assert!(list.iter().all(|e| e.0 != "akasia" && e.0 != "bash -c"));
    }
    assert!(terminals("unknown").is_empty());
}
