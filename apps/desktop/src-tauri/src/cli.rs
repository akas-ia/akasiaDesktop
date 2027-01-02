//! Shell and agent registry shared by discovery and PTY launch.
use portable_pty::CommandBuilder;
use serde::Serialize;
use std::{
    env,
    path::{Path, PathBuf},
};

type Spec = (&'static str, &'static str);
const AGENTS: &[Spec] = &[
    ("opencode", "OpenCode"),
    ("codex", "Codex (OpenAI)"),
    ("claude", "Claude Code"),
    ("gemini", "Gemini CLI"),
    ("copilot", "GitHub Copilot CLI"),
    ("aider", "Aider"),
];

fn shell_specs(os: &str) -> &'static [Spec] {
    match os {
        "windows" => &[
            ("cmd", "CMD"),
            ("bash", "Bash"),
            ("powershell", "PowerShell"),
            ("pwsh", "PowerShell (pwsh)"),
        ],
        "macos" => &[
            ("zsh", "Zsh"),
            ("bash", "Bash"),
            ("fish", "Fish"),
            ("sh", "Sh"),
            ("pwsh", "PowerShell (pwsh)"),
        ],
        _ => &[
            ("bash", "Bash"),
            ("zsh", "Zsh"),
            ("fish", "Fish"),
            ("sh", "Sh"),
            ("pwsh", "PowerShell (pwsh)"),
        ],
    }
}

#[derive(Serialize, Debug)]
pub struct Choice {
    id: &'static str,
    label: &'static str,
    available: bool,
}

#[derive(Serialize)]
pub struct Catalog {
    pub home: PathBuf,
    pub shells: Vec<Choice>,
    pub agents: Vec<Choice>,
}

fn append_paths(paths: &mut Vec<PathBuf>, more: impl IntoIterator<Item = PathBuf>) {
    for p in more {
        if p.is_absolute() && p.is_dir() && !paths.contains(&p) {
            paths.push(p);
        }
    }
}

pub(crate) fn search_paths() -> Vec<PathBuf> {
    let mut paths: Vec<_> = env::var_os("PATH")
        .map(|p| env::split_paths(&p).filter(|p| p.is_absolute()).collect())
        .unwrap_or_default();
    if let Some(home) = env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }) {
        let home = PathBuf::from(home);
        append_paths(
            &mut paths,
            [home.join(".local/bin"), home.join(".cargo/bin")],
        );
    }
    if cfg!(windows) {
        if let Some(appdata) = env::var_os("APPDATA") {
            append_paths(&mut paths, [PathBuf::from(appdata).join("npm")]);
        }
        if let Some(local) = env::var_os("LOCALAPPDATA") {
            append_paths(&mut paths, [PathBuf::from(local).join("Programs/Git/bin")]);
        }
        for var in ["ProgramFiles", "ProgramW6432", "ProgramFiles(x86)"] {
            if let Some(root) = env::var_os(var) {
                let root = PathBuf::from(root);
                append_paths(
                    &mut paths,
                    [root.join("Git/bin"), root.join("PowerShell/7")],
                );
            }
        }
        if let Some(root) = env::var_os("SystemRoot") {
            let root = PathBuf::from(root);
            append_paths(
                &mut paths,
                [
                    root.join("System32"),
                    root.join("System32/WindowsPowerShell/v1.0"),
                ],
            );
        }
    } else {
        append_paths(
            &mut paths,
            ["/usr/local/bin", "/opt/homebrew/bin", "/usr/bin", "/bin"].map(PathBuf::from),
        );
    }
    paths
}

pub(crate) fn executable(path: &Path) -> bool {
    let Ok(meta) = path.metadata() else {
        return false;
    };
    if !meta.is_file() {
        return false;
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if meta.permissions().mode() & 0o111 == 0 {
            return false;
        }
    }
    true
}

fn find_shell(id: &str, paths: &[PathBuf]) -> Option<PathBuf> {
    if !shell_specs(env::consts::OS)
        .iter()
        .any(|(name, _)| *name == id)
    {
        return None;
    }
    let file = if cfg!(windows) {
        format!("{id}.exe")
    } else {
        id.to_owned()
    };
    // Windows' old System32/bash.exe is a WSL launcher, not Git Bash.
    let usable = |path: &Path| {
        if cfg!(windows) && id == "bash" {
            let lower = path.to_string_lossy().replace('/', "\\").to_lowercase();
            if lower.contains("\\system32\\") || lower.contains("\\windowsapps\\") {
                return false;
            }
        }
        executable(path)
    };
    if cfg!(windows) {
        if let Some(root) = env::var_os("SystemRoot") {
            let root = PathBuf::from(root);
            let system = match id {
                "cmd" => Some(root.join("System32/cmd.exe")),
                "powershell" => Some(root.join("System32/WindowsPowerShell/v1.0/powershell.exe")),
                _ => None,
            };
            if let Some(path) = system {
                if usable(&path) {
                    return Some(path);
                }
            }
        }
    }
    paths.iter().map(|p| p.join(&file)).find(|p| usable(p))
}

fn find_agent(id: &str, paths: &[PathBuf]) -> bool {
    let extensions: &[&str] = if cfg!(windows) {
        &[".exe", ".cmd", ".bat", ".ps1", ""]
    } else {
        &[""]
    };
    paths.iter().any(|dir| {
        extensions
            .iter()
            .any(|ext| executable(&dir.join(format!("{id}{ext}"))))
    })
}

pub fn catalog(home: PathBuf) -> Catalog {
    let paths = search_paths();
    Catalog {
        home,
        shells: shell_specs(env::consts::OS)
            .iter()
            .map(|&(id, label)| Choice {
                id,
                label,
                available: find_shell(id, &paths).is_some(),
            })
            .collect(),
        agents: AGENTS
            .iter()
            .map(|&(id, label)| Choice {
                id,
                label,
                available: find_agent(id, &paths),
            })
            .collect(),
    }
}

fn launch_args(os: &str, shell: &str, agent: Option<&str>) -> Result<Vec<String>, String> {
    if !shell_specs(os).iter().any(|(id, _)| *id == shell) {
        return Err("Shell non pris en charge sur ce système.".into());
    }
    if let Some(agent) = agent {
        if !AGENTS.iter().any(|(id, _)| *id == agent) {
            return Err("Agent CLI non pris en charge.".into());
        }
    }
    // Only the fixed registry command is passed to the interpreter. No user
    // text, workspace path or API secret is interpolated into a command line.
    let mut args: Vec<String> = match shell {
        "cmd" => vec!["/d".into()],
        "powershell" | "pwsh" => vec!["-NoLogo".into()],
        "bash" | "zsh" | "fish" if agent.is_none() => vec!["-l".into()],
        _ => vec![],
    };
    if let Some(agent) = agent {
        args.push(
            match shell {
                "cmd" => "/c",
                "powershell" | "pwsh" => "-Command",
                "bash" | "zsh" | "fish" => "-lc",
                "sh" => "-c",
                _ => unreachable!(),
            }
            .into(),
        );
        args.push(agent.into());
    }
    Ok(args)
}

pub fn command(shell: &str, agent: Option<&str>) -> Result<CommandBuilder, String> {
    let args = launch_args(env::consts::OS, shell, agent)?;
    let paths = search_paths();
    let program = find_shell(shell, &paths).ok_or_else(|| {
        format!("Shell {shell} introuvable. Installe-le ou actualise la détection.")
    })?;
    let mut cmd = CommandBuilder::new(program);
    cmd.args(args);
    if let Ok(path) = env::join_paths(paths) {
        cmd.env("PATH", path);
    }
    // The agents use their own configuration and login. Keep Akasia-specific
    // API secrets out of the PTY environment.
    for name in crate::gateway::KEYS {
        cmd.env_remove(name);
    }
    if cfg!(windows) {
        // Avoid CMD searching the current project for an executable before PATH.
        cmd.env("NoDefaultCurrentDirectoryInExePath", "1");
    }
    cmd.env("TERM", "xterm-256color");
    cmd.env("COLORTERM", "truecolor");
    Ok(cmd)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn exact_windows_launch_args() {
        assert_eq!(
            launch_args("windows", "cmd", Some("opencode")).unwrap(),
            ["/d", "/c", "opencode"]
        );
        assert_eq!(
            launch_args("windows", "bash", Some("codex")).unwrap(),
            ["-lc", "codex"]
        );
        assert_eq!(
            launch_args("windows", "powershell", Some("claude")).unwrap(),
            ["-NoLogo", "-Command", "claude"]
        );
        assert_eq!(
            launch_args("windows", "pwsh", Some("gemini")).unwrap(),
            ["-NoLogo", "-Command", "gemini"]
        );
        assert_eq!(launch_args("windows", "cmd", None).unwrap(), ["/d"]);
    }
    #[test]
    fn supports_all_agents_on_each_shell_and_rejects_injection() {
        for os in ["windows", "linux", "macos"] {
            for &(shell, _) in shell_specs(os) {
                assert!(launch_args(os, shell, None).is_ok());
                for &(agent, _) in AGENTS {
                    let args = launch_args(os, shell, Some(agent)).unwrap();
                    assert_eq!(args.last().unwrap(), agent);
                    assert!(!args
                        .iter()
                        .any(|v| v.to_lowercase().contains("executionpolicy")));
                }
                assert!(launch_args(os, shell, Some("opencode && whoami")).is_err());
            }
            assert!(launch_args(os, "bash -c whoami", None).is_err());
        }
        assert!(launch_args("linux", "cmd", Some("opencode")).is_err());
    }
    #[cfg(unix)]
    #[test]
    fn detects_executable_files_only() {
        use std::{fs, os::unix::fs::PermissionsExt};
        let dir = env::temp_dir().join(format!("akasia-cli-test-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("opencode");
        fs::write(&file, "#!/bin/sh\n").unwrap();
        fs::set_permissions(&file, fs::Permissions::from_mode(0o644)).unwrap();
        assert!(!find_agent("opencode", &[dir.clone()]));
        fs::set_permissions(&file, fs::Permissions::from_mode(0o755)).unwrap();
        assert!(find_agent("opencode", &[dir.clone()]));
        fs::remove_dir_all(dir).unwrap();
    }
}
