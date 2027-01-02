use rusqlite::{params, Connection, Params};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Action {
    List,
    Create {
        name: String,
    },
    Rename {
        id: i64,
        name: String,
    },
    Delete {
        id: i64,
    },
    Tasks {
        project: i64,
    },
    SaveTask {
        project: i64,
        id: Option<i64>,
        title: String,
        due: String,
        status: String,
    },
    RemoveTask {
        project: i64,
        id: i64,
    },
    Resources {
        project: i64,
        kind: String,
        linked: bool,
        query: String,
        offset: u32,
    },
    Link {
        project: i64,
        kind: String,
        id: i64,
        add: bool,
    },
    Read {
        project: i64,
        kind: String,
        id: i64,
    },
}
const DB: &str = "Projets indisponibles. Réessaie.";
const MISSING: &str = "Élément introuvable. Actualise la liste.";
pub(crate) fn init(db: &Connection) -> Result<(), String> {
    crate::gateway::init(db).map_err(|_| DB)?;
    crate::memory::init(db)?;
    crate::documents::init(db)?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL UNIQUE COLLATE NOCASE);
    CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,project INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,title TEXT NOT NULL,due TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('todo','doing','done')));
    CREATE INDEX IF NOT EXISTS task_project ON tasks(project,status,due);
    CREATE TABLE IF NOT EXISTS project_links(project INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,kind TEXT NOT NULL,target INTEGER NOT NULL,PRIMARY KEY(project,kind,target));
    CREATE INDEX IF NOT EXISTS link_target ON project_links(kind,target);
    CREATE TRIGGER IF NOT EXISTS detach_note AFTER DELETE ON notes BEGIN DELETE FROM project_links WHERE kind='note' AND target=old.id; END;
    CREATE TRIGGER IF NOT EXISTS detach_doc AFTER DELETE ON documents BEGIN DELETE FROM project_links WHERE kind='doc' AND target=old.id; END;
    CREATE TRIGGER IF NOT EXISTS detach_turn AFTER DELETE ON turns BEGIN DELETE FROM project_links WHERE kind='turn' AND target=old.id; END;
    CREATE VIEW IF NOT EXISTS project_items AS
       SELECT 'note' kind,id,title,substr(body,1,160) detail FROM notes
       UNION ALL SELECT 'doc',id,name,path FROM documents
       UNION ALL SELECT 'turn',id,substr(question,1,140),provider || ' · ' || model FROM turns;").map_err(|_|DB.into())
}

fn valid(value: &str, max: usize) -> Result<&str, String> {
    let s = value.trim();
    if s.is_empty() || s.chars().count() > max || s.chars().any(char::is_control) {
        return Err("Libellé vide ou invalide.".into());
    }
    Ok(s)
}
fn date(s: &str) -> bool {
    if s.is_empty() {
        return true;
    }
    let b = s.as_bytes();
    if b.len() != 10
        || !b.iter().enumerate().all(|(i, c)| {
            if i == 4 || i == 7 {
                *c == b'-'
            } else {
                c.is_ascii_digit()
            }
        })
    {
        return false;
    }
    let y = s[..4].parse::<u32>().unwrap();
    let m = s[5..7].parse::<usize>().unwrap();
    let d = s[8..].parse::<u32>().unwrap();
    let leap = y % 4 == 0 && (y % 100 != 0 || y % 400 == 0);
    y > 0
        && m > 0
        && m <= 12
        && d > 0
        && d <= [
            0,
            31,
            if leap { 29 } else { 28 },
            31,
            30,
            31,
            30,
            31,
            31,
            30,
            31,
            30,
            31,
        ][m]
}
fn rows(
    db: &Connection,
    sql: &str,
    args: impl Params,
    read: fn(&rusqlite::Row) -> rusqlite::Result<Value>,
) -> Result<Value, String> {
    let mut stmt = db.prepare(sql).map_err(|_| DB)?;
    let result = stmt
        .query_map(args, read)
        .map_err(|_| DB)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|_| DB)?;
    Ok(Value::Array(result))
}
fn changed(n: rusqlite::Result<usize>) -> Result<Value, String> {
    match n {
        Ok(1) => Ok(Value::Null),
        Ok(_) => Err(MISSING.into()),
        Err(_) => Err(DB.into()),
    }
}
pub fn run(db: &Connection, action: Action) -> Result<Value, String> {
    init(db)?;
    use Action::*;
    match action {
        List=>rows(db,"SELECT p.id,p.name,count(t.id),sum(CASE WHEN t.status='done' THEN 1 ELSE 0 END) FROM projects p LEFT JOIN tasks t ON p.id=t.project GROUP BY p.id ORDER BY p.id DESC",[],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"name":r.get::<_,String>(1)?,"total":r.get::<_,usize>(2)?,"done":r.get::<_,usize>(3)?}))),
        Create{name}=>{
            db.execute("INSERT INTO projects(name) VALUES(?)",[valid(&name,80)?]).map_err(|_|"Création impossible. Vérifie que le nom est disponible.")?;
            Ok(json!(db.last_insert_rowid()))
        }
        Rename{id,name}=>changed(db.execute("UPDATE projects SET name=? WHERE id=?",params![valid(&name,80)?,id])).map_err(|_|"Nom indisponible ou projet introuvable.".into()),
        Delete{id}=>changed(db.execute("DELETE FROM projects WHERE id=?",[id])),
        Tasks{project}=>rows(db,"SELECT id,title,due,status FROM tasks WHERE project=? ORDER BY status='done',due='',due,id DESC",[project],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"title":r.get::<_,String>(1)?,"due":r.get::<_,String>(2)?,"status":r.get::<_,String>(3)?}))),
        SaveTask{project,id,title,due,status}=>{
            let title=valid(&title,240)?;
            if !date(&due){return Err("Échéance invalide.".into())}
            if !matches!(status.as_str(),"todo"|"doing"|"done"){return Err("Statut invalide.".into())}
            changed(if let Some(id)=id{db.execute("UPDATE tasks SET title=?,due=?,status=? WHERE project=? AND id=?",params![title,due,status,project,id])}else{db.execute("INSERT INTO tasks(title,due,status,project) VALUES(?,?,?,?)",params![title,due,status,project])})
        }
        RemoveTask{project,id}=>changed(db.execute("DELETE FROM tasks WHERE project=? AND id=?",params![project,id])),
        Resources{project,kind,linked,query,offset}=>{
            if query.chars().count()>160{return Err("Recherche trop longue.".into())}
            rows(db,"SELECT i.id,i.title,i.detail,l.project IS NOT NULL FROM project_items i LEFT JOIN project_links l ON l.kind=i.kind AND l.target=i.id AND l.project=?1 WHERE i.kind=?2 AND (?3=0 OR l.project IS NOT NULL) AND instr(lower(i.title || ' ' || i.detail),lower(?4))>0 ORDER BY i.id DESC LIMIT 21 OFFSET ?5",
            params![project,kind,linked,query.trim(),offset],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"title":r.get::<_,String>(1)?,"detail":r.get::<_,String>(2)?,"linked":r.get::<_,bool>(3)?})))
        }
        Link{project,kind,id,add}=>changed(if add{db.execute("INSERT OR IGNORE INTO project_links(project,kind,target) SELECT ?1,kind,id FROM project_items WHERE kind=?2 AND id=?3",params![project,kind,id])}else{db.execute("DELETE FROM project_links WHERE project=? AND kind=? AND target=?",params![project,kind,id])}),
        Read{project,kind,id}=>{
            let sql=match kind.as_str(){
                "note"=>"SELECT body FROM notes",
                "turn"=>"SELECT question || char(10,10) || answer FROM turns",
                "doc"=>"SELECT body FROM chunks WHERE doc=?1 AND part=1",
                _=>return Err(MISSING.into())
            };
            let join=if kind=="doc" {" AND "}else{" WHERE id=?1 AND "};
            db.query_row(&format!("{sql}{join}EXISTS(SELECT 1 FROM project_links WHERE target=?1 AND kind=?2 AND project=?3)"),params![id,kind,project],|r|r.get::<_,String>(0)).map(Value::String).map_err(|_|MISSING.into())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn act(db: &Connection, v: Value) -> Result<Value, String> {
        run(db, serde_json::from_value(v).unwrap())
    }
    #[test]
    fn dates_and_validation() {
        for d in ["", "2028-02-29", "2027-12-31"] {
            assert!(date(d))
        }
        for d in ["2027-02-29", "2028-13-01", "2027-04-31", "0000-00-00", "é"] {
            assert!(!date(d))
        }
        assert!(valid("   ", 80).is_err());
    }
    #[test]
    fn task_isolation_and_cascade() {
        let db = Connection::open_in_memory().unwrap();
        for name in ["A", "B"] {
            act(&db, json!({"op":"create","name":name})).unwrap();
        }
        assert!(act(&db, json!({"op":"create","name":"A"})).is_err());
        let mut task = json!({"op":"save_task","project":1,"title":"Test","status":"doing","due":"2028-02-29"});
        act(&db, task.clone()).unwrap();
        task["id"] = json!(1);
        task["status"] = json!("done");
        act(&db, task.clone()).unwrap();
        task["project"] = json!(2);
        assert!(act(&db, task).is_err());
        let list = act(&db, json!({"op":"list"})).unwrap();
        assert_eq!(list[1]["done"], 1);
        assert_eq!(list[0]["total"], 0);
        act(&db, json!({"op":"delete","id":1})).unwrap();
        assert_eq!(
            act(&db, json!({"op":"tasks","project":1})).unwrap(),
            json!([])
        );
    }
    #[test]
    fn existing_history_and_reused_ids() {
        let db = Connection::open_in_memory().unwrap();
        crate::gateway::init(&db).unwrap();
        crate::gateway::save(&db, "x", "y", "question", "réponse").unwrap();
        act(&db, json!({"op":"create","name":"Projet"})).unwrap();
        let link = json!({"op":"link","kind":"turn","project":1,"id":1,"add":true});
        act(&db, link.clone()).unwrap();
        let read = json!({"op":"read","kind":"turn","project":1,"id":1});
        assert_eq!(act(&db, read.clone()).unwrap(), "question\n\nréponse");
        crate::gateway::clear(&db, "x", "y").unwrap();
        crate::gateway::save(&db, "x", "y", "autre", "texte").unwrap();
        assert!(act(&db, read).is_err());
        act(&db, link).unwrap();
        act(&db, json!({"op":"delete","id":1})).unwrap();
        assert_eq!(crate::gateway::history(&db, "x", "y", 8).unwrap().len(), 2);
    }
}
