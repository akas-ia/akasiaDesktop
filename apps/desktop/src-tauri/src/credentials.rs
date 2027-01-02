// Passwords stay in the OS credential service, never in the SQLite database or web storage.
use crate::gateway::{compatible_url, history_provider, KEYS};

fn account(provider: &str, endpoint: Option<&str>, model: &str) -> Result<String, String> {
    if provider == "compatible" {
        if model.trim().is_empty() || model.len() > 160 {
            return Err("Modèle invalide.".into());
        }
        let url = compatible_url(endpoint.unwrap_or(""))?;
        let identity = format!("{}\n{}", url, model);
        let hash = ring::digest::digest(&ring::digest::SHA256, identity.as_bytes());
        Ok(format!("compatible:{}", hash.as_ref().iter().map(|b|format!("{b:02x}")).collect::<String>()))
    } else {
        match provider {
            "openai" => Ok(KEYS[0].into()),
            "anthropic" => Ok(KEYS[1].into()),
            "gemini" => Ok(KEYS[2].into()),
            _ => Err("Ce fournisseur ne nécessite pas de clé.".into()),
        }
    }
}
const ERR: &str = "Coffre système indisponible ou verrouillé.";
fn entry(account: &str) -> Result<keyring::Entry,String> {
    keyring::Entry::new("akasia-desktop",account).map_err(|_|ERR.into())
}
pub fn read(account:&str)->Result<Option<String>,String>{
    match entry(account)?.get_password(){
        Ok(secret)=>Ok(Some(secret)),
        Err(keyring::Error::NoEntry)=>Ok(None),
        Err(_)=>Err(ERR.into()),
    }
}
pub fn resolve(provider:&str,endpoint:Option<&str>,model:&str,session:Option<String>)->Result<Option<String>,String>{
    if provider!="compatible"{return Ok(None);}
    if let Some(t)=session.filter(|t|!t.is_empty()){return Ok(Some(t));}
    // Unauthenticated servers remain usable even when the OS keychain is unavailable.
    Ok(read(&account(provider,endpoint,model)?).unwrap_or(None))
}
#[tauri::command]
pub async fn credential_action(window:tauri::WebviewWindow,provider:String,endpoint:Option<String>,model:String,op:String,secret:Option<String>)->Result<bool,String>{
    if window.label()!="main"{return Err("Panneau requis.".into());}
    tauri::async_runtime::spawn_blocking(move||{
        let id=account(&provider,endpoint.as_deref(),&model)?;
        let entry=entry(&id)?;
        match op.as_str(){
            "save"=>{
                let secret=secret.filter(|s|!s.trim().is_empty()&&s.len()<=4096&&!s.chars().any(|c|c.is_control())).ok_or("Clé invalide.")?;
                if provider=="compatible"{
                    let _validated = crate::gateway::compatible_request(endpoint.as_deref().unwrap_or(""),&model,Some(&secret),vec![])?;
                }
                entry.set_password(&secret).map_err(|_|ERR)?;
                Ok(true)
            }
            "delete"=>match entry.delete_credential(){Ok(())|Err(keyring::Error::NoEntry)=>Ok(false),Err(_)=>Err(ERR.into())},
            "status"=>match entry.get_password(){Ok(_)=>Ok(true),Err(keyring::Error::NoEntry)=>Ok(false),Err(_)=>Err(ERR.into())},
            _=>Err("Opération inconnue.".into())
        }
    }).await.map_err(|_|ERR)?
}
#[tauri::command]
pub async fn test_connection(window:tauri::WebviewWindow,provider:String,endpoint:Option<String>,model:String,token:Option<String>)->Result<String,String>{
    if window.label()!="main"{return Err("Panneau requis.".into());}
    history_provider(&provider,endpoint.as_deref())?;
    let messages=vec![serde_json::json!({"role":"user","content":"Réponds uniquement OK."})];
    let request=if provider=="compatible"{
        let token=resolve(&provider,endpoint.as_deref(),&model,token)?;
        crate::gateway::compatible_request(endpoint.as_deref().unwrap_or(""),&model,token.as_deref(),messages)?
    }else{crate::gateway::request(&provider,&model,messages)?};
    let answer=tokio::time::timeout(std::time::Duration::from_secs(30),crate::gateway::stream(request, |_|Ok(()))).await.map_err(|_|"Délai du test dépassé.")??;
    if answer.trim().is_empty(){return Err("Réponse vide.".into());}
    Ok("Connexion réussie · le modèle a répondu.".into())
}
