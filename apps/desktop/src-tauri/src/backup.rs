//! Logical backups. Only the application defines SQL, column order and types.
use ring::{
    aead, pbkdf2,
    rand::{SecureRandom, SystemRandom},
};
use rusqlite::{params, Connection, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{
    fs::{File, OpenOptions},
    io::{Read, Write},
    num::NonZeroU32,
    path::Path,
};
const MAGIC: &[u8; 8] = b"AKASIA01";
const LIMIT: usize = 64 * 1024 * 1024;
const INVALID: &str = "Archive incompatible, endommagée ou mot de passe incorrect.";
const DB: &str = "Données incohérentes ou base occupée. Opération annulée.";
const IO: &str = "Écriture impossible. Vérifie le dossier et choisis un nom disponible.";
const LARGE: &str = "Sauvegarde trop volumineuse (64 Mio maximum).";
type Result<T> = std::result::Result<T, String>;
pub fn password(p: &str) -> Result<()> {
    if p.trim().chars().count() < 12 || p.len() > 1024 {
        return Err("Utilise au moins 12 caractères hors espaces de début et de fin, et au maximum 1 024 octets.".into());
    }
    Ok(())
}
fn key(p: &str, salt: &[u8]) -> Result<aead::LessSafeKey> {
    password(p)?;
    let mut bytes = [0; 32];
    pbkdf2::derive(
        pbkdf2::PBKDF2_HMAC_SHA256,
        NonZeroU32::new(600_000).unwrap(),
        salt,
        p.as_bytes(),
        &mut bytes,
    );
    Ok(aead::LessSafeKey::new(
        aead::UnboundKey::new(&aead::AES_256_GCM, &bytes).map_err(|_| INVALID)?,
    ))
}
fn seal(p: &str, mut data: Vec<u8>) -> Result<Vec<u8>> {
    if data.len() > LIMIT - 52 {
        return Err(LARGE.into());
    }
    let mut header = [0; 36];
    header[..8].copy_from_slice(MAGIC);
    SystemRandom::new().fill(&mut header[8..]).map_err(|_| IO)?;
    let nonce = aead::Nonce::try_assume_unique_for_key(&header[24..]).map_err(|_| IO)?;
    key(p, &header[8..24])?
        .seal_in_place_append_tag(nonce, aead::Aad::from(&header), &mut data)
        .map_err(|_| IO)?;
    let mut out = header.to_vec();
    out.append(&mut data);
    Ok(out)
}
fn decrypt(p: &str, data: &mut [u8]) -> Result<Snapshot> {
    if data.len() < 52 || data.len() > LIMIT || !data.starts_with(MAGIC) {
        return Err(INVALID.into());
    }
    let (header, body) = data.split_at_mut(36);
    let nonce = aead::Nonce::try_assume_unique_for_key(&header[24..]).map_err(|_| INVALID)?;
    let plain = key(p, &header[8..24])?
        .open_in_place(nonce, aead::Aad::from(&header[..]), body)
        .map_err(|_| INVALID)?;
    serde_json::from_slice(plain).map_err(|_| INVALID.into())
}
fn write_new(path: &Path, data: &[u8]) -> Result<()> {
    let mut options = OpenOptions::new();
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let mut f = options
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(|_| IO)?;
    if f.write_all(data).and_then(|_| f.sync_all()).is_err() {
        drop(f);
        let _ = std::fs::remove_file(path);
        return Err(IO.into());
    }
    Ok(())
}
pub fn init(db: &Connection) -> Result<()> {
    crate::routines::init(db)?;
    crate::recall::index_init(db)
}
// Generate matching SELECT and INSERT statements from the same trusted schema.
macro_rules! tables {
 ($($(#[$attr:meta])* $table:ident($($col:ident:$ty:ty),+)),+ $(,)?)=>{
 #[derive(Serialize,Deserialize)]
 #[serde(deny_unknown_fields)]
 pub struct Snapshot {$( $(#[$attr])* $table:Vec<($($ty,)+)>, )+}
 impl Snapshot {
 fn capture(db:&Connection)->rusqlite::Result<Self>{
 Ok(Self{$($table:{
 let cols=[$(stringify!($col)),+].join(",");
 let mut stmt=db.prepare(&format!("SELECT {cols} FROM {}",stringify!($table)))?;
 let rows=stmt.query_map([],|r|Ok(($(r.get::<_, $ty>(stringify!($col))?,)+)))?;
 rows.collect::<rusqlite::Result<Vec<_>>>()?
 },)+})
 }
 fn load(&self,db:&Connection)->rusqlite::Result<()>{
 db.execute_batch("DELETE FROM recall_vectors; UPDATE recall_epoch SET epoch=epoch+1;
 DELETE FROM project_links; DELETE FROM tasks; DELETE FROM projects;
 DELETE FROM chunks; DELETE FROM documents; DELETE FROM notes;
 DELETE FROM turn_sources; DELETE FROM turns; DELETE FROM reports; DELETE FROM routine; DELETE FROM extra_reports; DELETE FROM extra_routines;")?;
 $({
 let cols=[$(stringify!($col)),+];
 let mut stmt=db.prepare(&format!("INSERT INTO {} ({}) VALUES ({})",stringify!($table),cols.join(","),vec!["?";cols.len()].join(",")))?;
 for ($($col,)+) in &self.$table {stmt.execute(params![$($col),+])?;}
 })+
 Ok(())
 }
 }
 }
}
tables! {
 notes(id:i64,revision:i64,title:String,body:String,tags:String,pinned:i64,source:String,updated:i64,searchable:String),
 turns(id:i64,provider:String,model:String,question:String,answer:String),
 turn_sources(turn_id:i64,refs:String),
 documents(id:i64,path:String,name:String,total:i64,updated:i64),
 chunks(id:i64,doc:i64,part:i64,page:i64,body:String),
 projects(id:i64,name:String),
 tasks(id:i64,project:i64,title:String,due:String,status:String),
 project_links(project:i64,kind:String,target:i64),
 reports(id:i64,stamp:String,body:String,unread:i64),
 routine(id:i64,day:i64,time:String,enabled:i64,last:String),
 #[serde(default)] extra_routines(id:i64,name:String,day:i64,time:String,enabled:i64,last:String),
 #[serde(default)] extra_reports(id:i64,routine_id:i64,name:String,stamp:String,body:String,unread:i64),
}
impl Snapshot {
    fn validate(&self) -> Result<()> {
        let db = Connection::open_in_memory().map_err(|_| DB)?;
        init(&db)?;
        self.load(&db).map_err(|_| INVALID)?;
        let bad:bool=db.query_row("SELECT
 (SELECT count(*) FROM routine)!=1 OR
 EXISTS(SELECT 1 FROM routine WHERE day NOT BETWEEN -1 AND 6 OR enabled NOT IN (0,1) OR time NOT GLOB '[0-2][0-9]:[0-5][0-9]' OR time>'23:59') OR
 (SELECT count(*) FROM extra_routines)>49 OR
 EXISTS(SELECT 1 FROM extra_routines WHERE day NOT BETWEEN -1 AND 6 OR enabled NOT IN (0,1) OR time NOT GLOB '[0-2][0-9]:[0-5][0-9]' OR time>'23:59' OR length(trim(name)) NOT BETWEEN 1 AND 80) OR
 EXISTS(SELECT 1 FROM project_links l WHERE NOT EXISTS(SELECT 1 FROM project_items i WHERE i.kind=l.kind AND i.id=l.target)) OR
 EXISTS(SELECT 1 FROM turn_sources WHERE turn_id NOT IN (SELECT id FROM turns)) OR
 EXISTS(SELECT 1 FROM documents d WHERE d.total!=(SELECT count(*) FROM chunks WHERE doc=d.id))",[],|r|r.get(0)).map_err(|_|INVALID)?;
        if bad {
            return Err(INVALID.into());
        }
        Ok(())
    }
    pub fn summary(&self) -> String {
        [
            (self.notes.len(), "note"),
            (self.projects.len(), "projet"),
            (self.tasks.len(), "tâche"),
            (self.turns.len(), "échange"),
            (self.documents.len(), "document"),
            (self.reports.len()+self.extra_reports.len(), "bilan"),
        ]
        .into_iter()
        .map(|(count, label)| {
            let suffix = if count > 1 { "s" } else { "" };
            format!("{count} {label}{suffix}")
        })
        .collect::<Vec<_>>()
        .join(" · ")
    }
}
fn export(db: &Connection, p: &str, path: &Path) -> Result<()> {
    let snap = Snapshot::capture(db).map_err(|_| DB)?;
    snap.validate()?;
    let bytes = seal(p, serde_json::to_vec(&snap).map_err(|_| DB)?)?;
    write_new(path, &bytes)?;
    // Verify the exact encrypted bytes before allowing a destructive restore.
    let mut disk = File::open(path).map_err(|_| IO)?;
    let mut buffer = [0; 16384];
    for part in bytes.chunks(buffer.len()) {
        let block = &mut buffer[..part.len()];
        disk.read_exact(block).map_err(|_| IO)?;
        if block != part {
            return Err(IO.into());
        }
    }
    if disk.read(&mut buffer[..1]).map_err(|_| IO)? != 0 {
        return Err(IO.into());
    }
    Ok(())
}
pub fn save(db: &mut Connection, p: &str, path: &Path) -> Result<()> {
    init(db)?;
    let tx = db.transaction().map_err(|_| DB)?;
    export(&tx, p, path)
}
pub fn read(p: &str, path: &Path) -> Result<Snapshot> {
    let file = File::open(path).map_err(|_| "Lecture impossible.")?;
    let meta = file.metadata().map_err(|_| INVALID)?;
    if !meta.is_file() || meta.len() > LIMIT as u64 {
        return Err(INVALID.into());
    }
    let mut data = Vec::new();
    file.take(LIMIT as u64 + 1)
        .read_to_end(&mut data)
        .map_err(|_| INVALID)?;
    let snap = decrypt(p, &mut data)?;
    snap.validate()?;
    Ok(snap)
}
pub fn restore(db: &mut Connection, snap: Snapshot, p: &str, recovery: &Path) -> Result<()> {
    init(db)?;
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|_| DB)?;
    export(&tx, p, recovery)?;
    snap.load(&tx).map_err(|_| DB)?;
    tx.commit().map_err(|_| DB.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    const PASS: &str = "phrase de test locale";
    fn example() -> Connection {
        let db = Connection::open_in_memory().unwrap();
        init(&db).unwrap();
        db.execute_batch("INSERT INTO notes VALUES(1,2,'Note','texte confidentiel','',1,'local',1,'texte confidentiel');
 INSERT INTO projects VALUES(1,'Projet');
 INSERT INTO tasks VALUES(1,1,'Tâche','','todo');
 INSERT INTO project_links VALUES(1,'note',1);
 INSERT INTO turns VALUES(1,'x','y','question','réponse');
 INSERT INTO turn_sources VALUES(1,'[]');
 INSERT INTO documents VALUES(1,'exemple.txt','exemple',1,1);
 INSERT INTO chunks VALUES(1,1,1,1,'passage secret');
 INSERT INTO reports VALUES(1,'hier','bilan',1);").unwrap();
        db
    }
    #[test]
    fn invalid_inputs() {
        assert!(password("court").is_err());
        let mut snap = Snapshot::capture(&example()).unwrap();
        snap.tasks[0].1 = 42;
        assert!(snap.validate().is_err());
        snap.tasks.clear();
        snap.notes.clear();
        assert!(snap.validate().is_err());
        assert!(decrypt(PASS, &mut [0; 20]).is_err());
    }
    #[test]
    fn round_trip_and_rollback() {
        let dir = std::env::temp_dir().join(format!(
            "akasia-test-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();
        let path = dir.join("backup.akasia");
        let recovery = dir.join("before.akasia");
        let mut db = example();
        save(&mut db, PASS, &path).unwrap();
        let mut bytes = std::fs::read(&path).unwrap();
        assert!(!bytes.windows(18).any(|s| s == b"texte confidentiel"));
        assert!(read("autre phrase de test", &path).is_err());
        bytes[40] ^= 1;
        assert!(decrypt(PASS, &mut bytes).is_err());
        db.execute_batch("DELETE FROM notes;DELETE FROM documents;")
            .unwrap();
        let current = || Snapshot::capture(&db).unwrap().summary();
        let before = current();
        assert!(restore(&mut db, read(PASS, &path).unwrap(), PASS, &path).is_err());
        assert_eq!(before, Snapshot::capture(&db).unwrap().summary());
        let mut broken = read(PASS, &path).unwrap();
        broken.tasks[0].1 = 42;
        assert!(restore(&mut db, broken, PASS, &dir.join("rollback")).is_err());
        assert_eq!(before, Snapshot::capture(&db).unwrap().summary());
        restore(&mut db, read(PASS, &path).unwrap(), PASS, &recovery).unwrap();
        assert_eq!(before, read(PASS, &recovery).unwrap().summary());
        assert_eq!(
            db.query_row(
                "SELECT count(*) FROM chunks_fts WHERE chunks_fts MATCH 'secret'",
                [],
                |r| r.get::<_, i64>(0)
            )
            .unwrap(),
            1
        );
        assert_eq!(
            serde_json::to_value(Snapshot::capture(&db).unwrap()).unwrap(),
            serde_json::to_value(Snapshot::capture(&example()).unwrap()).unwrap()
        );
        std::fs::remove_dir_all(dir).unwrap();
    }
}
