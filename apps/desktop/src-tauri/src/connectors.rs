use reqwest::{Client, Url};
use serde::Deserialize;
use serde_json::{json, Value};
use std::time::Duration;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Action {
    Webhook { payload: Value },
    List,
    Call { name: String, arguments: Value },
}
const VERSION: &str = "2025-06-18";
const NETWORK: &str =
    "Serveur inaccessible ou délai dépassé. Vérifie le résultat avant de relancer.";
const INVALID: &str = "Réponse MCP invalide. Vérifie le transport HTTP et la version du serveur.";
pub fn endpoint(raw: &str) -> Result<Url, String> {
    let url = Url::parse(raw).map_err(|_| "Adresse invalide.")?;
    if url.host().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.fragment().is_some()
        || !(url.scheme() == "https"
            || (url.scheme() == "http"
                && matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))))
    {
        return Err(
            "Utilise HTTPS ou HTTP sur la boucle locale, sans identifiants ni fragment.".into(),
        );
    }
    Ok(url)
}
impl Action {
    pub fn describe(&self) -> Result<String, String> {
        let (label, data) = match self {
            Self::List => return Ok("Découvrir les outils MCP".into()),
            Self::Webhook { payload } => ("Déclencher le webhook n8n".to_string(), payload),
            Self::Call { name, arguments } => {
                if name.is_empty()
                    || name.len() > 128
                    || !name
                        .bytes()
                        .all(|c| c.is_ascii_alphanumeric() || b"_.-".contains(&c))
                {
                    return Err("Nom d’outil invalide.".into());
                }
                (format!("Exécuter l’outil MCP {name}"), arguments)
            }
        };
        if !data.is_object() || data.to_string().len() > 65536 {
            return Err("Objet JSON attendu, limité à 64 Kio.".into());
        }
        Ok(label)
    }
}
async fn post(
    client: &Client,
    url: &Url,
    body: Value,
    session: Option<&str>,
    mcp: bool,
) -> Result<(String, Option<String>), String> {
    let mut request = client.post(url.clone()).json(&body);
    if mcp {
        request = request.header("Accept", "application/json, text/event-stream");
        if body["method"] != "initialize" {
            request = request.header("MCP-Protocol-Version", VERSION);
        }
        if let Some(id) = session {
            request = request.header("Mcp-Session-Id", id);
        }
    }
    let mut res = request.send().await.map_err(|_| NETWORK)?;
    if !res.status().is_success() {
        return Err(format!(
            "Le serveur a répondu HTTP {}.",
            res.status().as_u16()
        ));
    }
    let token = res
        .headers()
        .get("Mcp-Session-Id")
        .and_then(|s| s.to_str().ok())
        .map(String::from);
    if mcp && body.get("id").is_none() {
        return Ok((String::new(), token));
    }
    let stream = mcp
        && res
            .headers()
            .get("content-type")
            .and_then(|h| h.to_str().ok())
            .is_some_and(|s| s.starts_with("text/event-stream"));
    let mut data = Vec::new();
    let mut start = 0;
    while let Some(chunk) = res.chunk().await.map_err(|_| NETWORK)? {
        if data.len() + chunk.len() > 524288 {
            return Err("Réponse trop longue. Vérifie le résultat côté serveur.".into());
        }
        data.extend_from_slice(&chunk);
        if stream {
            while let Some(len) = data[start..].iter().position(|b| *b == b'\n') {
                let line = std::str::from_utf8(&data[start..start + len]).map_err(|_| INVALID)?;
                start += len + 1;
                if let Some(raw) = line.strip_prefix("data:") {
                    if let Ok(msg) = serde_json::from_str::<Value>(raw) {
                        if msg["id"] == body["id"] {
                            return Ok((raw.to_string(), token));
                        }
                    }
                }
            }
        }
    }
    Ok((
        String::from_utf8(data).map_err(|_| "Réponse non textuelle.")?,
        token,
    ))
}
fn result(raw: &str, id: i32) -> Result<Value, String> {
    let msg: Value = serde_json::from_str(raw).map_err(|_| INVALID)?;
    if msg["jsonrpc"] != "2.0" || msg["id"] != id {
        return Err(INVALID.into());
    }
    if msg.get("error").is_some() {
        return Err(format!("Erreur MCP {}", msg["error"]["code"]));
    }
    msg.get("result").cloned().ok_or_else(|| INVALID.into())
}
pub async fn send(url: Url, action: Action) -> Result<Value, String> {
    let client = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|_| NETWORK)?;
    if let Action::Webhook { payload } = action {
        let (reply, _) = post(&client, &url, payload, None, false).await?;
        return Ok(json!({"réponse":reply}));
    }
    let init = json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":VERSION,"capabilities":{},"clientInfo":{"name":"Akasia","version":env!("CARGO_PKG_VERSION")}}});
    let (raw, token) = post(&client, &url, init, None, true).await?;
    if result(&raw, 1)?["protocolVersion"] != VERSION {
        return Err("Version MCP requise 2025-06-18.".into());
    }
    let session = token.as_deref();
    post(
        &client,
        &url,
        json!({"jsonrpc":"2.0","method":"notifications/initialized"}),
        session,
        true,
    )
    .await?;
    let (method, args) = match action {
        Action::List => ("tools/list", json!({})),
        Action::Call { name, arguments } => {
            ("tools/call", json!({"name":name,"arguments":arguments}))
        }
        _ => unreachable!(),
    };
    let (raw, _) = post(
        &client,
        &url,
        json!({"jsonrpc":"2.0","id":2,"method":method,"params":args}),
        session,
        true,
    )
    .await?;
    result(&raw, 2)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn limits() {
        for url in [
            "file:///tmp/x",
            "http://example.org",
            "https://me:pwd@example.com",
            "http://localhost.example.org",
        ] {
            assert!(endpoint(url).is_err());
        }
        assert!(endpoint("http://127.0.0.1:5678/webhook/test").is_ok());
        assert!(Action::Webhook { payload: json!([]) }.describe().is_err());
        assert!(result(r#"{"jsonrpc":"2.0","id":1,"result":{}}"#, 2).is_err());
    }
}
