import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";

import Recall,{Proposal,schedule} from "./Recall";
import { References, keyFor, type Source } from "./Documents";
import { capture, refOf, type Note } from "./Memory";

import { profiles, saveProfiles, newProfileId, type Profile } from "./services/profiles";

const native = isTauri();
const profileKey = "akasia.ai.profiles";
function initialProfiles(): Profile[] {
  const saved = profiles(profileKey);
  const url = localStorage.getItem("compatible.url") || "";
  const model = localStorage.getItem("model.compatible") || "";
  return saved.length ? saved : url && model ? [{id:"initial",name:"Serveur personnel",url,model}] : [];
}
const providers = [
  ["openai", "OpenAI", "gpt-4.1-mini", "AKASIA_OPENAI_KEY"],
  ["anthropic", "Claude", "claude-sonnet-4-6", "AKASIA_ANTHROPIC_KEY"],
  ["gemini", "Gemini", "gemini-2.5-flash", "AKASIA_GEMINI_KEY"],
  ["ollama", "Ollama", "llama3.2", ""],
  ["compatible", "Serveur compatible OpenAI", "", ""],
];
type Settings = { keys: boolean[]; auto: boolean | null };
type Message = { role: "assistant" | "user"; content: string; sources?: Source[] };
function preset(i: number) {
  return localStorage.getItem("model." + providers[i][0]) || providers[i][2];
}

export default function Chat({
  scope,closeScope,
  sources, clearSources, catalogVersion,
  note, detach, captured,
  prepare,
  draft,
  setDraft,
  arrival,
}: {
  scope:{id:number}|null;closeScope:()=>void;
  sources: Source[];
  clearSources: (sent: Source[]) => void;
  catalogVersion: number;
  note: Note | null;
  detach: (note: Note) => void;
  captured: () => void;
  draft: string;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  arrival: number;
  prepare: (text: string) => void;
}) {
  const [lookup,openLookup]=useState(false);
  const [proposal,propose]=useState("");
  const [selection, setSelection] = useState<{ index: number; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [clipStatus, setClipStatus] = useState("");
  const [index, select] = useState(() =>
    Math.max(
      0,
      providers.findIndex((row) => row[0] === localStorage.getItem("provider")),
    ),
  );
  const [provider, name, , key] = providers[index];
  const [servers, setServers] = useState(initialProfiles);
  const [serverId, setServerId] = useState(() => {
    const rows=initialProfiles();
    return rows.find(p => p.id===localStorage.getItem("akasia.ai.active"))?.id || rows[0]?.id || "";
  });
  const activeServer = servers.find(p=>p.id===serverId);
  const [model, setModel] = useState(() => index===4 ? activeServer?.model || "" : preset(index));
  const [endpoint, setEndpoint] = useState(activeServer?.url || "");
  const [vault, setVault] = useState("");
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState("");
  const [newServer, setNewServer] = useState(false);
  const [token, setToken] = useState("");
  const custom = provider === "compatible";
  const [editing, edit] = useState(false);
  const [settings, setSettings] = useState<Settings>();
  const [messages, setMessages] = useState<Message[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const [pending, setPending] = useState("");
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");
  const [confirming, confirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const configured = !!model.trim() && (!custom || !!endpoint);
  const ready = native && configured && (custom || !key || settings?.keys[index]);
  const busy = !!pending || loading || testing;
  useEffect(()=>{
    let live=true;
    setVault("");
    if(native && provider!=="ollama" && configured)
      invoke<boolean>("credential_action",{provider,endpoint:custom?endpoint:null,model,op:"status"})
        .then(v=>{if(live)setVault(v?"Clé enregistrée dans le coffre système.":"Aucune clé dans le coffre système.");})
        .catch(()=>{if(live)setVault("Coffre système indisponible.");});
    return()=>{live=false;};
  },[provider,endpoint,model,configured]);
  function selectServer(id:string) {
    const row=servers.find(p=>p.id===id);
    setServerId(id); localStorage.setItem("akasia.ai.active",id);
    setEndpoint(row?.url||""); setModel(row?.model||""); setToken(""); setNotice(""); setNewServer(!row); edit(!row);
  }
  async function checkConnection() {
    setTesting(true);setError("");setNotice("");
    try {setNotice(await invoke<string>("test_connection",{provider,endpoint:custom?endpoint:null,model,token:custom?token:null}));}
    catch(e){setError(String(e));}finally{setTesting(false);}
  }
  function persist(rows:Profile[]) {saveProfiles(profileKey,rows);setServers(rows);}
  async function removeProfile() {
    if(!activeServer || !window.confirm("Supprimer ce profil ? Son historique et sa clé éventuelle restent conservés. Retire la clé séparément si nécessaire."))return;
    const rows=servers.filter(p=>p.id!==serverId);persist(rows);
    // Prevent recreating the migrated legacy profile on relaunch.
    localStorage.removeItem("compatible.url");localStorage.removeItem("model.compatible");
    const next=rows[0];setServerId(next?.id||"");localStorage.setItem("akasia.ai.active",next?.id||"");
    setEndpoint(next?.url||"");setModel(next?.model||"");setToken("");setNotice("");edit(false);
  }

  useEffect(() => {
    function track() {
      const current = window.getSelection();
      if (current?.rangeCount && !current.isCollapsed) {
        const node = current.getRangeAt(0).commonAncestorContainer;
        const paragraph = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("p[data-message]");
        if (paragraph && box.current?.contains(paragraph) && current.toString().trim()) {
          setSelection({ index: Number(paragraph.dataset.message), text: current.toString().trim() });
          return;
        }
      }
      setSelection(null);
    }
    document.addEventListener("selectionchange", track);
    return () => document.removeEventListener("selectionchange", track);
  }, [messages]);
  async function remember(message: Message, i: number) {
    if (saving) return;
    const body = selection?.index === i ? selection.text : message.content;
    if (body.length > 32000) { setError("Sélectionne un extrait de 32 000 caractères maximum."); return; }
    setSaving(true);
    setClipStatus("");
    try {
      await capture(body, "Chat · " + (message.role === "user" ? "Toi" : name) + " · " + model);
      captured();
      setClipStatus("Note enregistrée dans Mémoire");
      window.getSelection()?.removeAllRanges();
      setError("");
    } catch (e) { setError(String(e)); }
    finally { setSaving(false); }
  }
  useEffect(() => {
    if (!clipStatus) return;
    const timer = setTimeout(() => setClipStatus(""), 3200);
    return () => clearTimeout(timer);
  }, [clipStatus]);
  function configure(auto: boolean | null) {
    invoke<Settings>("settings", { auto })
      .then(setSettings)
      .catch((e) => setError(String(e)));
  }
  useEffect(() => {
    if(!native)return;
    const sync=()=>configure(null);
    sync();
    window.addEventListener("akasia-startup",sync);
    return()=>window.removeEventListener("akasia-startup",sync);
  }, []);
  useEffect(() => {
    let live = true;
    setMessages([]);
    setSelection(null);
    setError("");
    confirm(false);
    if (native && configured) {
      setLoading(true);
      invoke<Message[]>("messages", { provider, model, erase: false, endpoint: custom ? endpoint : null })
        .then((rows) => {
          if (live) setMessages(rows);
        })
        .catch((e) => {
          if (live) setError(String(e));
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    }
    else setLoading(false);
    return () => {
      live = false;
    };
  }, [provider, model, endpoint, configured]);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages, pending, partial]);

  useEffect(() => {
    if (arrival) input.current?.focus();
  }, [arrival]);

  async function send() {
    const question = draft.trim();
    if(schedule(question)){propose(question);return;}
    if (!question || draft.length > 16000 || busy || !ready || editing) return;
    setDraft("");
    setPending(question);
    setError("");
    setPartial("");
    confirm(false);
    const delta = new Channel<string>();
    let live = true;
    delta.onmessage = (part) => {
      if (live) setPartial((prev) => prev + part);
    };
    try {
      const answer = await invoke<string>("ask", {
        provider,
        model,
        endpoint: custom ? endpoint : null,
        token: custom ? token : null,
        question,
        sources: sources.map(keyFor),
        note: note ? refOf(note) : null,
        delta,
      });
      if (note) detach(note);
      if (sources.length) clearSources(sources);
      setMessages((rows) => [
        ...rows.slice(-198),
        { role: "user", content: question },
        { role: "assistant", content: answer, sources },
      ]);
    } catch (e) {
      setError(String(e));
      setDraft((old) => [question, old].filter(Boolean).join("\n"));
    } finally {
      live = false;
      setPending("");
      setPartial("");
    }
  }
  async function erase() {
    if (!confirming) {
      confirm(true);
      return;
    }
    setLoading(true);
    try {
      setMessages(
        await invoke<Message[]>("messages", { provider, model, erase: true, endpoint: custom ? endpoint : null }),
      );
      setError("");
    } catch (e) {
      setError(String(e));
    } finally {
      confirm(false);
      setLoading(false);
    }
  }
  return (
    <section className="chat">
      {(scope||lookup)&&<Recall initial={scope?.id||0} query={scope?"":draft} provider={provider} endpoint={custom ? endpoint : undefined} token={custom ? token : undefined} model={model} name={name} ready={!!ready&&!busy&&!editing} close={()=>{closeScope();openLookup(false)}}/>}
      {proposal&&<Proposal text={proposal} close={()=>propose("")}/>}
      <div className="bar">
        <select
          aria-label="Fournisseur"
          value={index}
          disabled={busy || editing}
          onChange={(e) => {
            const i = Number(e.target.value);
            select(i);
            setToken("");setNotice("");setNewServer(false);
            const nextModel = i===4 ? activeServer?.model || "" : preset(i);
            if(i===4)setEndpoint(activeServer?.url||"");
            setModel(nextModel);
            if (providers[i][0] === "compatible" && (!endpoint || !nextModel.trim())) edit(true);
            localStorage.setItem("provider", providers[i][0]);
          }}
        >
          {providers.map(([id, label], i) => (
            <option key={id} value={i}>
              {label}
            </option>
          ))}
        </select>
        <button
          className="model"
          disabled={busy}
          onClick={() => {
            setNewServer(false);edit(!editing);
            confirm(false);
          }}
        >
          {custom ? (model ? "Configurer · " + model : "Configurer le modèle") : model} ▾
        </button>
        {custom && <select aria-label="Profil IA" value={serverId} disabled={busy||editing} onChange={e=>selectServer(e.target.value)}>
          <option value="">Choisir un profil</option>
          {servers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>}
        {custom && <button disabled={busy||editing||servers.length>=30} onClick={()=>{setNewServer(true);edit(true);}}>+ Profil</button>}
        <button disabled={busy||editing||!ready} onClick={checkConnection}>Tester la connexion</button>
        <button disabled={busy || editing || !messages.length} onClick={erase}>
          {confirming ? "Confirmer la suppression" : "Effacer"}
        </button>
        {confirming && <button onClick={() => confirm(false)}>Annuler</button>}
      </div>
      {editing && (
        <form
          className="modelForm"
          onSubmit={async (e) => {
            e.preventDefault();
            if(testing)return;
            const f=new FormData(e.currentTarget);
            const value=String(f.get("id")||"").trim();
            const secret=String(f.get("token")||"");
            if(!value){setError("Saisis l’identifiant exact du modèle.");return;}
            let raw=endpoint, label="";
            if(custom){
              raw=String(f.get("endpoint")||"").trim();label=String(f.get("label")||"").trim();
              try{
                const parsed=new URL(raw);
                if(!label||!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password||parsed.search||parsed.hash)throw Error();
                if(secret&&parsed.protocol!=="https:"&&!["localhost","127.0.0.1","[::1]"].includes(parsed.hostname))throw Error();
              }catch{setError("Nom et URL HTTP(S) requis, sans identifiants, paramètres ni fragment. HTTPS obligatoire avec un token distant.");return;}
            }
            setTesting(true);setError("");setNotice("");
            try{
              if(secret && (!custom || f.get("store")==="on")){
                await invoke("credential_action",{provider,endpoint:custom?raw:null,model:value,op:"save",secret});
                setVault("Clé enregistrée dans le coffre système.");
              }
              if(custom){
                const id=newServer||!activeServer?newProfileId():activeServer.id;
                const row={id,name:label,url:raw,model:value};
                persist([...servers.filter(p=>p.id!==id),row]);
                setServerId(id);localStorage.setItem("akasia.ai.active",id);
                localStorage.removeItem("compatible.url"); localStorage.removeItem("model.compatible");
                setEndpoint(raw);setToken(f.get("store")==="on"?"":secret);
              }else{localStorage.setItem("model."+provider,value);}
              setModel(value);if(!custom)configure(null);
              edit(false);setNewServer(false);
            }catch(e){setError(String(e));}finally{setTesting(false);}
          }}
        >
          {custom && <>
            <label>Nom du profil<input name="label" aria-label="Nom du profil" required maxLength={80} defaultValue={newServer?"":activeServer?.name||"Serveur personnel"} /></label>
            <label>URL du serveur<input name="endpoint" aria-label="URL du serveur" type="url" required maxLength={2048} defaultValue={newServer?"":endpoint} placeholder="https://mon-serveur/v1" /></label>
          </>}
          <label>Identifiant du modèle<input name="id" aria-label="Identifiant du modèle" required maxLength={160} defaultValue={custom&&newServer?"":model} placeholder="Identifiant exact du modèle" autoFocus /></label>
          {(custom||key)&&<>
            <label>{custom?"Token API (facultatif)":"Clé API"}<input name="token" aria-label="Token API" type="password" autoComplete="new-password" maxLength={4096} placeholder="Laisser vide pour conserver la clé du coffre" /></label>
            {custom&&<label className="storeSecret"><input type="checkbox" name="store" defaultChecked/> Enregistrer dans le coffre système</label>}
            <small>{newServer?"":vault} {custom?"HTTPS requis avec un token distant. Les profils ayant la même URL et le même modèle partagent leur historique et leur clé.":"La clé du coffre est prioritaire sur la variable d’environnement."}</small>
            {!newServer&&configured&&<button type="button" disabled={testing} onClick={async()=>{
              if(!window.confirm("Retirer la clé enregistrée dans le coffre système pour cette configuration ?"))return;
              setTesting(true);try{await invoke("credential_action",{provider,endpoint:custom?endpoint:null,model,op:"delete"});setToken("");setVault("Aucune clé dans le coffre système.");configure(null);}catch(e){setError(String(e));}finally{setTesting(false);}
            }}>Retirer la clé</button>}
          </>}
          {custom&&!newServer&&activeServer&&<button type="button" disabled={testing} onClick={removeProfile}>Supprimer le profil</button>}
          <button disabled={testing}>Appliquer</button>
          <button type="button" disabled={testing} onClick={() => edit(false)}>
            Annuler
          </button>
        </form>
      )}
      {vault==="Coffre système indisponible."&&!editing&&<small>{vault} Configure un token temporaire si nécessaire.</small>}
      {notice&&<p role="status">{notice}</p>}
      {testing&&<p role="status">Opération en cours…</p>}
      <div ref={box} className="messages">
        {!messages.length && !pending && (
          <div className="intro">
            <small>{custom ? "SERVEUR PERSONNALISÉ" : key ? "SERVICE CLOUD" : "SERVEUR LOCAL"}</small>
            <h2>{loading ? "Chargement…" : name + (model ? " · " + model : "")}</h2>
            <p>
              {!native
                ? "Lance Akasia Desktop pour utiliser le chat."
                : custom ? (configured ? "Serveur configuré. Teste la connexion ou envoie un message." : "Indique l’URL du serveur et l’identifiant exact du modèle pour commencer.") : key
                  ? ready
                    ? "Clé détectée. Envoie une question pour tester ce modèle."
                    : "Configure une clé dans le coffre ou définis " +
                      key +
                      " dans ton environnement, puis quitte et relance Akasia."
                  : "Démarre Ollama sur le port 11434 et sélectionne un modèle installé sur ta machine."}
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <article key={i} className={"message " + m.role}>
            <small>{m.role === "user" ? "TOI" : name}</small>
            <button className="clip" disabled={saving} onMouseDown={e => e.preventDefault()}
              onClick={() => remember(m, i)}>
              {selection?.index === i ? "Mémoriser l’extrait" : "Mémoriser"}
            </button>
            <p data-message={i}>{m.content}</p>
            {!!m.sources?.length && <div className="references">Extraits fournis au modèle
              <References key={catalogVersion} sources={m.sources}/>
            </div>}
            {m.role === "assistant" &&
              Array.from(
                m.content.matchAll(
                  /`{3}(?:sh|shell|bash|zsh|powershell|pwsh|ps1|console)?[ \t]*\r?\n([^\r\n]+)\r?\n`{3}/gi,
                ),
              ).map(([_, cmd], j) => (
                <button
                  className="prepare"
                  key={j}
                  onClick={() => prepare(cmd)}
                >
                  Relire dans Terminal · {cmd.slice(0, 42)}
                </button>
              ))}
          </article>
        ))}
        {pending && (
          <>
            <article className="message user">{pending}</article>
            <article className="message">
              {partial || "En attente de " + name + "…"}
            </article>
          </>
        )}
      </div>
      {clipStatus && <small role="status">{clipStatus}</small>}
      {!!sources.length && <div className="sourceBundle">
        <details>
          <summary>{sources.length} extrait{sources.length>1?"s":""} pour le prochain envoi à {name}</summary>
          <References sources={sources}/>
        </details>
        <button disabled={!!pending} onClick={()=>clearSources(sources)}>Retirer les extraits</button>
      </div>}
      {note && <div className="attachment">
        <span title={note.title}>Note pour le prochain envoi à {name} · {note.title}</span>
        <button disabled={!!pending} onClick={() => detach(note)}>Retirer</button>
      </div>}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <small>
        {custom ? "Envoi à " + (endpoint || "serveur à configurer") : key
          ? "Envoi à " + name + " · frais possibles"
          : "Envoi à Ollama sur 127.0.0.1"}{" "}
        · 8 derniers échanges inclus · historique local
      </small>
      {draft.length > 16000 && (
        <div role="alert">Raccourcis le brouillon à 16 000 caractères.</div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={input}
          aria-label="Message"
          rows={2}
          maxLength={16000}
          placeholder="Écris ton message…"
          disabled={!!pending || editing}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void send();
            }
          }}
        />
        {schedule(draft)?<button type="button" className="projectAsk schedulePlan" disabled={busy} onClick={()=>propose(draft)}>Préparer le bilan</button>:<button type="button" className="projectAsk" disabled={busy||editing} onClick={()=>openLookup(true)}>Projet</button>}
        {pending ? (
          <button
            type="button"
            key="stop"
            onClick={() => invoke("stop").catch((e) => setError(String(e)))}
          >
            Arrêter
          </button>
        ) : (
          <button
            key="send"
            disabled={
              !!schedule(draft) || !draft.trim() || draft.length > 16000 || busy || !ready || editing
            }
          >
            Envoyer ↗
          </button>
        )}
      </form>
    </section>
  );
}
