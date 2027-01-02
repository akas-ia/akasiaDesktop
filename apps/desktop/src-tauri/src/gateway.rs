use reqwest::{Client, RequestBuilder};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::time::Duration;

pub const KEYS: [&str; 3] = [
    "AKASIA_OPENAI_KEY",
    "AKASIA_ANTHROPIC_KEY",
    "AKASIA_GEMINI_KEY",
];
pub fn key(name: &str) -> Option<String> {
    crate::credentials::read(name).ok().flatten().or_else(|| std::env::var(name).ok().filter(|v| !v.trim().is_empty()))
}

pub fn init(db: &Connection) -> rusqlite::Result<()> {
    db.execute_batch("CREATE TABLE IF NOT EXISTS turns (id INTEGER PRIMARY KEY,provider TEXT NOT NULL, model TEXT NOT NULL, question TEXT NOT NULL, answer TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS turn_sources(turn_id INTEGER PRIMARY KEY, refs TEXT NOT NULL);
        CREATE TRIGGER IF NOT EXISTS clear_turn_sources AFTER DELETE ON turns BEGIN
            DELETE FROM turn_sources WHERE turn_id=old.id; END;")
}

pub fn history(db: &Connection, p: &str, m: &str, limit: i32) -> rusqlite::Result<Vec<Value>> {
    read_turns(db, p, m, limit, false)
}
pub fn display_history(db: &Connection, p: &str, m: &str) -> rusqlite::Result<Vec<Value>> {
    read_turns(db, p, m, 100, true)
}
fn read_turns(
    db: &Connection,
    p: &str,
    m: &str,
    limit: i32,
    display: bool,
) -> rusqlite::Result<Vec<Value>> {
    let mut stmt=db.prepare("SELECT question,answer,refs FROM (SELECT * FROM turns WHERE provider=? AND model=? ORDER BY id DESC LIMIT ?) t LEFT JOIN turn_sources ON turn_id=t.id ORDER BY t.id")?;
    let mut messages = vec![];
    let mut rows = stmt.query(params![p, m, limit])?;
    while let Some(row) = rows.next()? {
        messages.push(json!({"role":"user","content":row.get::<_,String>(0)?}));
        let mut answer = json!({"role":"assistant","content":row.get::<_,String>(1)?});
        if display {
            if let Some(refs) = row.get::<_, Option<String>>(2)? {
                answer["sources"] = serde_json::from_str(&refs).unwrap_or_else(|_| json!([]));
            }
        }
        messages.push(answer);
    }
    Ok(messages)
}
pub fn clear(db: &Connection, p: &str, m: &str) -> rusqlite::Result<usize> {
    db.execute(
        "DELETE FROM turns WHERE provider=? AND model=?",
        params![p, m],
    )
}
pub fn save_answer(
    db: &mut Connection,
    p: &str,
    m: &str,
    q: &str,
    a: &str,
    refs: &str,
) -> rusqlite::Result<()> {
    let tx = db.transaction()?;
    save(&tx, p, m, q, a)?;
    if refs != "[]" {
        tx.execute(
            "INSERT INTO turn_sources(turn_id,refs) VALUES(?,?)",
            params![tx.last_insert_rowid(), refs],
        )?;
    }
    tx.commit()
}
pub fn save(db: &Connection, p: &str, m: &str, q: &str, a: &str) -> rusqlite::Result<usize> {
    db.execute(
        "INSERT INTO turns(provider,model,question,answer) VALUES(?,?,?,?)",
        params![p, m, q, a],
    )
}

// A canonical endpoint is also the history boundary. No token is persisted.
pub fn compatible_url(raw: &str) -> Result<reqwest::Url, String> {
    let mut url = reqwest::Url::parse(raw.trim()).map_err(|_| "URL invalide.")?;
    if !matches!(url.scheme(), "http" | "https")
        || url.host().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || raw.len() > 2048
    {
        return Err("Indique une URL HTTP(S) sans identifiants, paramètres ni fragment.".into());
    }
    let path = url.path().trim_end_matches('/').to_owned();
    if !path.ends_with("/chat/completions") {
        url.set_path(&format!("{path}/chat/completions"));
    } else {
        url.set_path(&path);
    }
    Ok(url)
}
pub fn history_provider(p: &str, endpoint: Option<&str>) -> Result<String, String> {
    if p != "compatible" {
        if matches!(p, "openai" | "anthropic" | "gemini" | "ollama") {
            return Ok(p.into());
        }
        return Err("Fournisseur inconnu.".into());
    }
    let url = compatible_url(endpoint.unwrap_or(""))?;
    let hash = ring::digest::digest(&ring::digest::SHA256, url.as_str().as_bytes());
    Ok(format!(
        "compatible:{}",
        hash.as_ref()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    ))
}
pub fn compatible_request(
    endpoint: &str,
    model: &str,
    token: Option<&str>,
    messages: Vec<Value>,
) -> Result<RequestBuilder, String> {
    let url = compatible_url(endpoint)?;
    if model.trim().is_empty() || model.len() > 160 {
        return Err("Modèle invalide.".into());
    }
    let token = token.filter(|t| !t.is_empty());
    let loopback = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    if token.is_some() && url.scheme() != "https" && !loopback {
        return Err("Utilise HTTPS pour transmettre un token à un serveur distant.".into());
    }
    let mut req = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(12))
        .timeout(Duration::from_secs(240))
        .build()
        .map_err(|_| "Client HTTP indisponible")?
        .post(url);
    if let Some(t) = token {
        if t.len() > 4096 || t.chars().any(|c| c.is_control()) {
            return Err("Token invalide.".into());
        }
        req = req.bearer_auth(t);
    }
    Ok(req.json(&json!({"model":model,"messages":messages,"stream":true})))
}
pub fn request(p: &str, m: &str, messages: Vec<Value>) -> Result<RequestBuilder, String> {
    let (url, secret) = match p {
        "openai" => ("https://api.openai.com/v1/chat/completions", Some(KEYS[0])),
        "anthropic" => ("https://api.anthropic.com/v1/messages", Some(KEYS[1])),
        "gemini" => (
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            Some(KEYS[2]),
        ),
        "ollama" => ("http://127.0.0.1:11434/v1/chat/completions", None),
        _ => return Err("Fournisseur inconnu".into()),
    };
    if m.trim().is_empty()
        || m.len() > 160
        || (p == "ollama" && (m.contains(":cloud") || m.ends_with("-cloud")))
    {
        return Err(
            "Indique un modèle valide. Pour Ollama, choisis un modèle installé localement.".into(),
        );
    }
    let mut client = Client::builder()
        .connect_timeout(Duration::from_secs(12))
        .timeout(Duration::from_secs(240))
        .redirect(reqwest::redirect::Policy::none());
    if secret.is_none() {
        client = client.no_proxy();
    }
    let mut req = client
        .build()
        .map_err(|_| "Client HTTP indisponible")?
        .post(url);
    let mut payload = json!({"model":m,"messages":messages,"stream":true});
    if let Some(name) = secret {
        let token = key(name).ok_or_else(|| format!("Définis {name} puis relance Akasia."))?;
        if p == "anthropic" {
            req = req
                .header("x-api-key", token)
                .header("anthropic-version", "2023-06-01");
            payload["max_tokens"] = json!(4096);
        } else {
            req = req.bearer_auth(token);
        }
    }
    Ok(req.json(&payload))
}

fn decode(line: &[u8]) -> Result<Option<String>, String> {
    let Some(data) = line.strip_prefix(b"data:") else {
        return Ok(Some(String::new()));
    };
    let text = std::str::from_utf8(data)
        .map_err(|_| "Encodage incorrect")?
        .trim();
    if text == "[DONE]" {
        return Ok(None);
    }
    let event: Value = serde_json::from_str(text).map_err(|_| "Flux IA invalide")?;
    if event.get("error").is_some() {
        return Err("Le fournisseur a interrompu la réponse.".into());
    }
    if event["type"] == "message_stop" {
        return Ok(None);
    }
    Ok(Some(
        event
            .pointer("/choices/0/delta/content")
            .or_else(|| event.pointer("/delta/text"))
            .and_then(Value::as_str)
            .unwrap_or_default()
            .into(),
    ))
}

pub async fn stream(
    req: RequestBuilder,
    emit: impl Fn(&str) -> Result<(), String>,
) -> Result<String, String> {
    let mut res = req
        .send()
        .await
        .map_err(|_| "Connexion impossible. Vérifie le réseau ou le service Ollama.")?;
    if !res.status().is_success() {
        let code = res.status().as_u16();
        let hint = match code {
            401 | 403 => "Vérifie la clé et les droits du compte.",
            400 | 404 => "Vérifie le nom du modèle et sa disponibilité.",
            429 => "Quota ou limite de débit atteint.",
            _ => "Service indisponible.",
        };
        return Err(format!("HTTP {code} · {hint}"));
    }
    let mut answer = String::new();
    let mut line = Vec::new();
    while let Some(chunk) = res.chunk().await.map_err(|_| "Connexion interrompue")? {
        for byte in chunk {
            if byte != b'\n' {
                if line.len() > 1_000_000 {
                    return Err("Événement trop volumineux".into());
                }
                line.push(byte);
                continue;
            }
            let delta = decode(&line)?;
            line.clear();
            let Some(piece) = delta else {
                return if answer.trim().is_empty() {
                    Err("Aucun texte reçu.".into())
                } else {
                    Ok(answer)
                };
            };
            if !piece.is_empty() {
                if answer.len() + piece.len() > 1_000_000 {
                    return Err("Réponse trop longue".into());
                }
                emit(&piece)?;
                answer.push_str(&piece);
            }
        }
    }
    Err("Réponse incomplète. Aucun enregistrement.".into())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn isolation() {
        let db = Connection::open_in_memory().unwrap();
        init(&db).unwrap();
        for (p, m) in [("a", "1"), ("a", "2"), ("b", "1")] {
            save(&db, p, m, "question", "oui").unwrap();
        }
        assert_eq!(clear(&db, "a", "1").unwrap(), 1);
        assert!(history(&db, "a", "1", 8).unwrap().is_empty());
        assert_eq!(history(&db, "b", "1", 8).unwrap()[1]["content"], "oui");
        assert_eq!(history(&db, "a", "2", 8).unwrap().len(), 2);
    }
    #[test]
    fn events() {
        assert_eq!(
            decode(br#"data: {"delta":{"text":"ok"}}"#)
                .unwrap()
                .unwrap(),
            "ok"
        );
        assert!(decode(br#"data: {"type":"message_stop"}"#)
            .unwrap()
            .is_none());
        assert!(decode(b"data: [DONE]").unwrap().is_none());
        assert!(decode(br#"data: {"error":{}}"#).is_err());
        assert!(request("arbitrary", "model", vec![]).is_err());
    }
    #[tokio::test(flavor = "current_thread")]
    async fn split_sse() {
        use std::{
            io::{Read, Write},
            net::TcpListener,
        };
        let socket = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", socket.local_addr().unwrap());
        std::thread::spawn(move || {
            let (mut conn, _) = socket.accept().unwrap();
            let mut buf = [0; 1024];
            conn.read(&mut buf).unwrap();
            let data="HTTP/1.1 200 OK\r\nConnection: close\r\n\r\ndata: {\"choices\":[{\"delta\":{\"content\":\"été\"}}]}\r\n\r\ndata: [DONE]\n\n";
            for byte in data.as_bytes() {
                conn.write_all(&[*byte]).unwrap();
            }
        });
        let req = Client::builder().no_proxy().build().unwrap().get(url);
        assert_eq!(stream(req, |_| Ok(())).await.unwrap(), "été");
    }
}

#[test]
fn compatible_endpoint_and_isolation() {
    let a = "https://llm.example/v1";
    assert_eq!(
        compatible_url(a).unwrap().as_str(),
        "https://llm.example/v1/chat/completions"
    );
    assert_eq!(
        history_provider("compatible", Some(a)),
        history_provider(
            "compatible",
            Some("https://llm.example/v1/chat/completions")
        )
    );
    assert_ne!(
        history_provider("compatible", Some(a)),
        history_provider("compatible", Some("https://other.example/v1"))
    );
    for url in [
        "file:///etc/passwd",
        "https://u:p@host/v1",
        "https://host/v1?token=s",
        "https://host/v1#x",
    ] {
        assert!(compatible_url(url).is_err());
    }
    assert!(compatible_request("http://server/v1", "devstral", Some("secret"), vec![]).is_err());
    let r = compatible_request(a, "devstral", Some("secret"), vec![])
        .unwrap()
        .build()
        .unwrap();
    assert_eq!(r.headers()["authorization"], "Bearer secret");
    assert!(
        !compatible_request("http://127.0.0.1:8000/v1", "devstral", None, vec![])
            .unwrap()
            .build()
            .unwrap()
            .headers()
            .contains_key("authorization")
    );
}

#[tokio::test(flavor = "current_thread")]
async fn compatible_stream_with_bearer() {
    use std::{
        io::{Read, Write},
        net::TcpListener,
    };
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
    let server = std::thread::spawn(move || {
        let (mut socket, _) = listener.accept().unwrap();
        socket
            .set_read_timeout(Some(Duration::from_secs(5)))
            .unwrap();
        let mut bytes = Vec::new();
        let mut buf = [0; 4096];
        loop {
            let n = socket.read(&mut buf).unwrap();
            assert!(n > 0);
            bytes.extend_from_slice(&buf[..n]);
            if let Some(end) = bytes.windows(4).position(|w| w == b"\r\n\r\n") {
                let header = String::from_utf8_lossy(&bytes[..end]).to_lowercase();
                let len = header
                    .lines()
                    .find_map(|line| line.strip_prefix("content-length:"))
                    .unwrap()
                    .trim()
                    .parse::<usize>()
                    .unwrap();
                if bytes.len() < end + 4 + len {
                    continue;
                }
                assert!(header.starts_with("post /v1/chat/completions "));
                assert!(header.contains("authorization: bearer test-only"));
                let body: Value = serde_json::from_slice(&bytes[end + 4..end + 4 + len]).unwrap();
                assert_eq!(body["model"], "devstral");
                assert_eq!(body["messages"][0]["content"], "Bonjour");
                assert_eq!(body["stream"], true);
                break;
            }
        }
        let output=b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nConnection: close\r\n\r\ndata: {\"choices\":[{\"delta\":{\"content\":\"OK\"}}]}\n\ndata: [DONE]\n\n";
        socket.write_all(output).unwrap();
    });
    let req = compatible_request(
        &endpoint,
        "devstral",
        Some("test-only"),
        vec![json!({"role":"user","content":"Bonjour"})],
    )
    .unwrap();
    assert_eq!(stream(req, |_| Ok(())).await.unwrap(), "OK");
    server.join().unwrap();
}
