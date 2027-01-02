import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";

import Recall,{Proposal,schedule} from "./Recall";
import { References, keyFor, type Source } from "./Documents";
import { capture, refOf, type Note } from "./Memory";

const native = isTauri();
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
  const [model, setModel] = useState(() => preset(index));
  const [endpoint, setEndpoint] = useState(localStorage.getItem("compatible.url") || "");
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
  const busy = !!pending || loading;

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
            const nextModel = preset(i);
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
            edit(!editing);
            confirm(false);
          }}
        >
          {custom ? (model ? "Configurer · " + model : "Configurer le modèle") : model} ▾
        </button>
        <button disabled={busy || editing || !messages.length} onClick={erase}>
          {confirming ? "Confirmer la suppression" : "Effacer"}
        </button>
        {confirming && <button onClick={() => confirm(false)}>Annuler</button>}
      </div>
      {editing && (
        <form
          className="modelForm"
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(
              new FormData(e.currentTarget).get("id"),
            ).trim();
            if (!value) { setError("Saisis l’identifiant exact du modèle."); return; }
            if (value) {
              if (custom) {
                const f = new FormData(e.currentTarget);
                const raw = String(f.get("endpoint") || "").trim();
                try {
                  const parsed = new URL(raw);
                  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash) throw Error();
                } catch { setError("URL HTTP(S) invalide, sans identifiants, paramètres ni fragment."); return; }
                localStorage.setItem("compatible.url", raw);
                setEndpoint(raw);
                setToken(String(f.get("token") || ""));
                setError("");
              }
              localStorage.setItem("model." + provider, value);
              setModel(value);
              edit(false);
            }
          }}
        >
          {custom ? <>
            <label>URL du serveur<input name="endpoint" aria-label="URL du serveur" type="url" required maxLength={2048} defaultValue={endpoint} placeholder="https://mon-serveur/v1" /></label>
            <label>Identifiant du modèle<input name="id" aria-label="Identifiant du modèle" required maxLength={160} defaultValue={model} placeholder="Identifiant exact du modèle" autoFocus /></label>
            <label>Token API (facultatif)<input name="token" aria-label="Token API" type="password" autoComplete="off" maxLength={4096} defaultValue={token} /></label>
            <small>Le token reste en mémoire pour cette session. HTTPS requis avec un token distant.</small>
          </> : (
            <input name="id" aria-label="Identifiant du modèle" required maxLength={160} defaultValue={model} autoFocus />
          )}
          <button>Appliquer</button>
          <button type="button" onClick={() => edit(false)}>
            Annuler
          </button>
        </form>
      )}
      <div ref={box} className="messages">
        {!messages.length && !pending && (
          <div className="intro">
            <small>{custom ? "SERVEUR PERSONNALISÉ" : key ? "SERVICE CLOUD" : "SERVEUR LOCAL"}</small>
            <h2>{loading ? "Chargement…" : name + (model ? " · " + model : "")}</h2>
            <p>
              {!native
                ? "Lance Akasia Desktop pour utiliser le chat."
                : custom ? (configured ? "Serveur configuré. Envoie un message pour tester la connexion." : "Indique l’URL du serveur et l’identifiant exact du modèle pour commencer.") : key
                  ? ready
                    ? "Clé détectée. Envoie une question pour tester ce modèle."
                    : "Définis " +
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
