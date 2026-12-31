use std::process::Command;

type Choice = (&'static str, &'static [&'static str]);

fn options(os: &str, tool: &str) -> Vec<Choice> {
    match (os, tool) {
        ("windows", "terminal") => vec![("wt.exe", &[]), ("powershell.exe", &["-NoProfile"])],
        ("windows", "opencode") => vec![(
            "powershell.exe",
            &["-NoProfile", "-NoExit", "-Command", "opencode"],
        )],
        ("windows", "editor") => vec![("cmd.exe", &["/d", "/c", "code.cmd"])],
        ("macos", "terminal") => vec![("/usr/bin/open", &["-a", "Terminal"])],
        ("macos", "editor") => vec![("/usr/bin/open", &["-a", "Visual Studio Code"])],
        ("macos", "opencode") => vec![(
            "/usr/bin/osascript",
            &[
                "-e",
                "tell application \"Terminal\" to do script \"opencode\"",
                "-e",
                "tell application \"Terminal\" to activate",
            ],
        )],
        ("linux", "editor") => vec![("code", &[])],
        ("linux", "terminal") => vec![
            ("x-terminal-emulator", &[]),
            ("gnome-terminal", &[]),
            ("konsole", &[]),
            ("xterm", &[]),
        ],
        ("linux", "opencode") => vec![
            ("x-terminal-emulator", &["-e", "opencode"]),
            ("gnome-terminal", &["--", "opencode"]),
            ("konsole", &["-e", "opencode"]),
            ("xterm", &["-e", "opencode"]),
        ],
        _ => vec![],
    }
}

#[tauri::command]
pub fn launch(tool: String) -> Result<(), String> {
    for (binary, args) in options(std::env::consts::OS, &tool) {
        let mut cmd = Command::new(binary);
        for name in crate::gateway::KEYS {
            cmd.env_remove(name);
        }
        cmd.args(args);
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            if binary == "powershell.exe" {
                cmd.creation_flags(0x10);
            }
        }
        if let Ok(mut child) = cmd.spawn() {
            std::thread::spawn(move || {
                let _ = child.wait();
            });
            return Ok(());
        }
    }
    Err("Lancement impossible. Vérifie l’installation et le PATH.".into())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_known_tools() {
        for os in ["linux", "macos", "windows"] {
            for tool in ["terminal", "editor", "opencode"] {
                assert!(!options(os, tool).is_empty());
            }
            assert!(options(os, "terminal && echo test").is_empty());
            assert!(options(os, "").is_empty());
        }
        assert!(options("unknown", "terminal").is_empty());
    }
}
