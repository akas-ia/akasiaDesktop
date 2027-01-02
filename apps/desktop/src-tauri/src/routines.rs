use rusqlite::{params, Connection};
use serde::Deserialize;
use serde_json::{json, Value};

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Action {
    State,
    Preview,
    Seen,
    Clear,
    Schedule {
        day: i32,
        time: String,
        enabled: bool,
    },
}
const ERR: &str = "Bilan local indisponible.";
pub(crate) fn init(db: &Connection) -> Result<(), String> {
    crate::projects::init(db)?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS routine(id INTEGER PRIMARY KEY CHECK(id=1),day INTEGER,time TEXT,enabled INTEGER,last TEXT);
 INSERT OR IGNORE INTO routine VALUES(1,1,'09:00',0,'');
 CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY,stamp TEXT,body TEXT,unread INTEGER);").map_err(|_|ERR.into())
}
fn report(db: &Connection, today: &str) -> rusqlite::Result<String> {
    let mut body = format!("Bilan du {today}\n");
    for (heading,sql) in [
 ("Projets · tâches terminées","SELECT p.name||' · '||sum(CASE WHEN t.status='done' THEN 1 ELSE 0 END)||' / '||count(t.id) FROM projects p LEFT JOIN tasks t ON t.project=p.id WHERE ?1 IS NOT NULL GROUP BY p.id ORDER BY p.name"),
 ("En retard","SELECT t.due||' · '||p.name||' / '||t.title FROM tasks t JOIN projects p ON t.project=p.id WHERE t.status!='done' AND t.due!='' AND t.due<?1 ORDER BY t.due,t.id"),
 ("Aujourd’hui","SELECT p.name||' / '||t.title FROM tasks t JOIN projects p ON t.project=p.id WHERE t.status!='done' AND t.due=?1 ORDER BY t.id"),
 ("Documents indexés depuis 7 jours","SELECT name FROM documents WHERE updated>=unixepoch('now','-7 days') AND ?1 IS NOT NULL ORDER BY updated DESC,id DESC")
 ] {
 let mut stmt=db.prepare(sql)?;
 let mut rows=stmt.query([today])?;
 body.push_str(&format!("\n{heading}\n"));
 let mut count=0;
 while let Some(row)=rows.next()? {
 if count==30 {body.push_str("… liste limitée à 30 éléments\n");break;}
 let line:String=row.get(0)?;
 body.push_str(&format!("• {}\n",line.replace(['\n','\r']," ")));count+=1;
 }
 if count==0 {body.push_str("Aucun élément\n");}
 }
    Ok(body)
}
fn tick(db: &mut Connection, now: &str) -> rusqlite::Result<bool> {
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    let date = &now[..10];
    let due=tx.execute("UPDATE routine SET last=?1 WHERE enabled AND last<?1 AND time<=?2 AND (day=-1 OR day=CAST(strftime('%w',?1) AS INTEGER))",params![date,&now[11..]])?;
    if due == 1 {
        let body = report(&tx, date)?;
        tx.execute(
            "INSERT INTO reports(stamp,body,unread) VALUES(?,?,1)",
            params![now, body],
        )?;
        tx.execute("DELETE FROM reports WHERE id NOT IN (SELECT id FROM reports ORDER BY id DESC LIMIT 10)",[])?;
    }
    tx.commit()?;
    Ok(due == 1)
}
pub fn poll(db: &mut Connection) -> Result<bool, String> {
    init(db)?;
    let now: String = db
        .query_row(
            "SELECT strftime('%Y-%m-%d %H:%M','now','localtime')",
            [],
            |r| r.get(0),
        )
        .map_err(|_| ERR)?;
    tick(db, &now).map_err(|_| ERR.into())
}
pub fn unseen(db: &Connection) -> Result<bool, String> {
    init(db)?;
    db.query_row(
        "SELECT EXISTS(SELECT 1 FROM reports WHERE unread)",
        [],
        |r| r.get(0),
    )
    .map_err(|_| ERR.into())
}
pub fn run(db: &Connection, action: Action) -> Result<Value, String> {
    init(db)?;
    match action {
        Action::Schedule { day, time, enabled } => {
            let valid = time.len() == 5
                && time.as_bytes()[2] == b':'
                && time
                    .bytes()
                    .enumerate()
                    .all(|(i, b)| i == 2 || b.is_ascii_digit())
                && &time[..2] < "24"
                && &time[3..] < "60";
            if !valid || !(-1..=6).contains(&day) {
                return Err("Jour ou heure invalide.".into());
            }
            db.execute(
                "UPDATE routine SET day=?,time=?,enabled=?",
                params![day, time, enabled],
            )
            .map_err(|_| ERR)?;
        }
        Action::Preview => {
            let date: String = db
                .query_row("SELECT date('now','localtime')", [], |r| r.get(0))
                .map_err(|_| ERR)?;
            return report(db, &date).map(Value::String).map_err(|_| ERR.into());
        }
        Action::Seen => {
            db.execute("UPDATE reports SET unread=0", [])
                .map_err(|_| ERR)?;
        }
        Action::Clear => {
            db.execute("DELETE FROM reports", []).map_err(|_| ERR)?;
        }
        Action::State => {}
    }
    let mut state=db.query_row("SELECT day,time,enabled FROM routine",[],|r|Ok(json!({"day":r.get::<_,i32>(0)?,"time":r.get::<_,String>(1)?,"enabled":r.get::<_,bool>(2)?}))).map_err(|_|ERR)?;
    let mut stmt = db
        .prepare("SELECT stamp,body,unread FROM reports ORDER BY id DESC")
        .map_err(|_| ERR)?;
    state["reports"]=Value::Array(stmt.query_map([],|r|Ok(json!({"stamp":r.get::<_,String>(0)?,"body":r.get::<_,String>(1)?,"unread":r.get::<_,bool>(2)?}))).map_err(|_|ERR)?.collect::<Result<_,_>>().map_err(|_|ERR)?);
    Ok(state)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn weekly() {
        let mut db = Connection::open_in_memory().unwrap();
        assert!(!poll(&mut db).unwrap());
        run(
            &db,
            Action::Schedule {
                day: 1,
                time: "09:00".into(),
                enabled: true,
            },
        )
        .unwrap();
        for (date, want) in [
            ("2027-01-03 10:00", false),
            ("2027-01-04 08:59", false),
            ("2027-01-04 09:00", true),
            ("2027-01-04 12:00", false),
            ("2027-01-11 12:00", true),
        ] {
            assert_eq!(tick(&mut db, date).unwrap(), want);
        }
        assert!(unseen(&db).unwrap());
        run(&db, Action::Seen).unwrap();
        assert!(!unseen(&db).unwrap());
        assert!(run(
            &db,
            Action::Schedule {
                day: -1,
                time: "24:01".into(),
                enabled: true
            }
        )
        .is_err());
    }
    #[test]
    fn summary() {
        let db = Connection::open_in_memory().unwrap();
        init(&db).unwrap();
        db.execute_batch("INSERT INTO projects VALUES(1,'Alpha'); INSERT INTO tasks VALUES(1,1,'Late','2026-01-01','todo'),(2,1,'Hidden','2026-01-01','done'),(3,1,'Today','2027-01-01','doing');").unwrap();
        db.execute_batch("INSERT INTO documents VALUES(1,'a','Recent.pdf',1,unixepoch()),(2,'b','Old.pdf',1,unixepoch('now','-8 days'));").unwrap();
        let s = report(&db, "2027-01-01").unwrap();
        assert!(s.contains("Recent.pdf") && !s.contains("Old.pdf"));
        assert!(
            s.contains("1 / 3")
                && s.contains("Late")
                && s.contains("Today")
                && !s.contains("Hidden")
        );
    }
}
