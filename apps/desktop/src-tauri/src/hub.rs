use crate::{memory, projects};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    fs,
    io::Write,
    path::{Path, PathBuf},
};
const ERR: &str = "Lecture de la mémoire impossible.";
fn rows(db: &Connection, sql: &str, fields: &[&str]) -> Result<Value, String> {
    let mut stmt = db.prepare(sql).map_err(|_| ERR)?;
    let values = stmt
        .query_map([], |r| {
            let mut row = json!({});
            for (i, key) in fields.iter().enumerate() {
                row[*key] = match r.get_ref(i)? {
                    rusqlite::types::ValueRef::Integer(v) => json!(v),
                    rusqlite::types::ValueRef::Text(s) => json!(String::from_utf8_lossy(s)),
                    _ => Value::Null,
                };
            }
            Ok(row)
        })
        .map_err(|_| ERR)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| ERR)?;
    Ok(Value::Array(values))
}

pub fn load(db: &Connection, op: &str) -> Result<Value, String> {
    projects::init(db)?;
    crate::recall::index_init(db)?;
    match op {
 "today"=>Ok(json!({
 "stats":rows(db,"SELECT count(*),count(*) FILTER(WHERE due<>'' AND due<date('now','localtime')),count(*) FILTER(WHERE due=date('now','localtime')) FROM tasks WHERE status<>'done'",&["open","late","today"])?[0],
 "tasks":rows(db,"SELECT t.project,p.name,t.title,t.due,t.status FROM tasks t JOIN projects p ON t.project=p.id WHERE status<>'done' ORDER BY due='',due,status='todo',t.id DESC LIMIT 8",&["project","name","title","due","status"])?,
 "projects":projects::run(db,projects::Action::List)?,
 "notes":rows(db,"SELECT id,title,pinned,updated FROM notes ORDER BY pinned DESC,updated DESC,id DESC LIMIT 6",&["id","title","pinned","updated"])?,
 "vectors":db.query_row("SELECT count(*) FROM recall_vectors",[],|r|r.get::<_,usize>(0)).map_err(|_|ERR)?
 })),
 "graph"=>rows(db,"SELECT l.project,l.kind,l.target,i.title FROM project_links l JOIN project_items i ON i.kind=l.kind AND i.id=l.target ORDER BY l.project,l.kind,l.target DESC LIMIT 3001",&["project","kind","id","title"]),
 "duplicates"=>similar(db),
 "clear"=>{db.execute_batch("BEGIN IMMEDIATE;DELETE FROM recall_vectors;UPDATE recall_epoch SET epoch=epoch+1;COMMIT;").map_err(|_|ERR)?;Ok(json!(0))},
 _=>Err(ERR.into())
 }
}
fn similar(db: &Connection) -> Result<Value, String> {
    let mut stmt = db
        .prepare("SELECT id,title,body FROM notes ORDER BY updated DESC,id DESC LIMIT 301")
        .map_err(|_| ERR)?;
    let notes = stmt
        .query_map([], |r| {
            let body = r
                .get::<_, String>(2)?
                .to_lowercase()
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ");
            let words = body
                .split(|c: char| !c.is_alphanumeric())
                .filter(|w| !w.is_empty())
                .map(str::to_owned)
                .collect::<HashSet<_>>();
            Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, body, words))
        })
        .map_err(|_| ERR)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| ERR)?;
    let mut pairs = Vec::new();
    for (i, a) in notes.iter().take(300).enumerate() {
        for b in notes[..i].iter() {
            let exact = a.2 == b.2;
            let score = if exact {
                100
            } else {
                let small = a.3.len().min(b.3.len());
                if small < 4 || small * 100 < 70 * a.3.len().max(b.3.len()) {
                    continue;
                }
                let shared = a.3.intersection(&b.3).count();
                shared * 100 / (a.3.len() + b.3.len() - shared)
            };
            if score >= 70 {
                pairs.push((exact, score, a.0, b.0, &a.1, &b.1));
            }
        }
    }
    pairs.sort_unstable_by(|a, b| b.cmp(a));
    Ok(
        json!({"limited":notes.len()>300||pairs.len()>60,"pairs":pairs.iter().take(60).collect::<Vec<_>>()}),
    )
}
fn parse(s: &str, path: &Path) -> memory::Draft {
    let s = s.trim_start_matches('\u{feff}').trim();
    let (title, mut body) = match s.split_once('\n') {
        Some((heading, rest)) if heading.starts_with("# ") && !rest.trim().is_empty() => {
            (heading[2..].trim().to_owned(), rest.trim_start())
        }
        _ => (
            path.file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .chars()
                .take(120)
                .collect(),
            s,
        ),
    };
    let mut tags = String::new();
    let mut pinned = false;
    if let Some((line, rest)) = body.split_once('\n') {
        if let Some(raw) = line
            .trim()
            .strip_prefix("<!-- akasia ")
            .and_then(|v| v.strip_suffix(" -->"))
        {
            if let Ok((t, p)) = serde_json::from_str::<(String, bool)>(raw) {
                tags = t;
                pinned = p;
                body = rest.trim();
            }
        }
    }
    memory::Draft {
        title,
        body: body.into(),
        tags,
        pinned,
        source: "Markdown".into(),
    }
}
pub fn import(db: &mut Connection, paths: Vec<PathBuf>) -> Result<Value, String> {
    memory::init(db)?;
    let (mut added, mut skipped, mut errors) = (0, 0, Vec::new());
    for p in paths {
        let result = (|| -> Result<(), String> {
            if !matches!(
                p.extension()
                    .and_then(|s| s.to_str())
                    .unwrap_or("")
                    .to_ascii_lowercase()
                    .as_str(),
                "md" | "markdown"
            ) || !fs::metadata(&p).is_ok_and(|m| m.is_file() && m.len() <= 150000)
            {
                return Err("Format ou taille invalide".into());
            }
            let text = fs::read_to_string(&p).map_err(|_| "Lecture UTF-8 impossible")?;
            let draft = parse(&text, &p);
            if db
                .query_row(
                    "SELECT EXISTS(SELECT 1 FROM notes WHERE title=? AND body=?)",
                    [draft.title.trim(), draft.body.trim()],
                    |r| r.get::<_, bool>(0),
                )
                .map_err(|_| ERR)?
            {
                skipped += 1;
                return Ok(());
            }
            memory::save(db, None, draft)?;
            added += 1;
            Ok(())
        })();
        if let Err(e) = result {
            errors.push(format!(
                "{} · {e}",
                p.file_name().unwrap_or_default().to_string_lossy()
            ));
        }
    }
    Ok(json!({"added":added,"skipped":skipped,"errors":errors}))
}
pub fn export(db: &Connection, root: &Path) -> Result<Value, String> {
    memory::init(db)?;
    let mut stmt = db
        .prepare("SELECT id,title,body,tags,pinned FROM notes ORDER BY id")
        .map_err(|_| ERR)?;
    let mut rows = stmt.query([]).map_err(|_| ERR)?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|_| ERR)?
        .as_millis();
    let folder = root.join(format!("Akasia-{stamp}"));
    let mut count = 0;
    while let Some(row) = rows.next().map_err(|_| ERR)? {
        let id: i64 = row.get(0).map_err(|_| ERR)?;
        let title: String = row.get(1).map_err(|_| ERR)?;
        let body: String = row.get(2).map_err(|_| ERR)?;
        let tags: String = row.get(3).map_err(|_| ERR)?;
        let pinned: bool = row.get(4).map_err(|_| ERR)?;
        let meta = json!([tags, pinned]).to_string().replace('>', "\\u003e");
        if count == 0 {
            fs::create_dir(&folder).map_err(|_| "Création du dossier impossible.")?;
        }
        let failure = format!("Export interrompu après {count} note(s). Vérifie le dossier créé.");
        let mut out = fs::File::create_new(folder.join(format!("note-{id}.md")))
            .map_err(|_| failure.clone())?;
        writeln!(out, "# {title}\n\n<!-- akasia {meta} -->\n\n{body}")
            .and_then(|_| out.sync_all())
            .map_err(|_| failure)?;
        count += 1;
    }
    Ok(json!({"count":count,"folder":folder.file_name().unwrap_or_default().to_string_lossy()}))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roundtrip() {
        let mut db = Connection::open_in_memory().unwrap();
        load(&db, "today").unwrap();
        for name in ["Projet", "Copie"] {
            memory::save(
                &mut db,
                None,
                memory::Draft {
                    title: name.into(),
                    body: "Été\n\n**texte**".into(),
                    tags: "test -->".into(),
                    pinned: true,
                    source: "".into(),
                },
            )
            .unwrap();
        }
        assert_eq!(load(&db, "duplicates").unwrap()["pairs"][0][0], true);
        let base = std::env::temp_dir();
        let info = export(&db, &base).unwrap();
        let dir = base.join(info["folder"].as_str().unwrap());
        let mut target = Connection::open_in_memory().unwrap();
        let p = dir.join("note-1.md");
        let report = import(&mut target, vec![p.clone(), p]).unwrap();
        assert_eq!(report["added"], 1);
        assert_eq!(report["skipped"], 1);
        let n = memory::get(&target, 1).unwrap();
        assert_eq!(n.tags, "test -->");
        assert!(n.pinned);
        assert_eq!(n.body, "Été\n\n**texte**");
        fs::remove_dir_all(dir).unwrap();
    }
}
