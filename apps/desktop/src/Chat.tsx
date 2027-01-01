import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";

const native = isTauri();
const providers = [
  ["openai", "OpenAI", "gpt-4.1-mini", "AKASIA_OPENAI_KEY"],
  ["anthropic", "Claude", "claude-sonnet-4-6", "AKASIA_ANTHROPIC_KEY"],
  ["gemini", "Gemini", "gemini-2.5-flash", "AKASIA_GEMINI_KEY"],
  ["ollama", "Ollama", "llama3.2", ""],
];
type Settings = { keys: boolean[]; auto: boolean | null };
type Message = { role: "assistant" | "user"; content: string };
function preset(i: number) {
  return localStorage.getItem("model." + providers[i][0]) || providers[i][2];
}

export default function Chat({
  prepare,
  draft,
  setDraft,
  arrival,
}: {
  draft: string;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  arrival: number;
  prepare: (text: string) => void;
}) {
  const [index, select] = useState(() =>
    Math.max(
      0,
      providers.findIndex((row) => row[0] === localStorage.getItem("provider")),
    ),
  );
  const [provider, name, , key] = providers[index];
  const [model, setModel] = useState(() => preset(index));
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
  const ready = native && (!key || settings?.keys[index]);
  const busy = !!pending || loading;

  function configure(auto: boolean | null) {
    invoke<Settings>("settings", { auto })
      .then(setSettings)
      .catch((e) => setError(String(e)));
  }
  useEffect(() => {
    if (native) configure(null);
  }, []);
  useEffect(() => {
    let live = true;
    setMessages([]);
    setError("");
    confirm(false);
    if (native) {
      setLoading(true);
      invoke<Message[]>("messages", { provider, model, erase: false })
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
    return () => {
      live = false;
    };
  }, [provider, model]);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages, pending, partial]);

  useEffect(() => {
    if (arrival) input.current?.focus();
  }, [arrival]);

  async function send() {
    const question = draft.trim();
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
        question,
        delta,
      });
      setMessages((rows) => [
        ...rows.slice(-198),
        { role: "user", content: question },
        { role: "assistant", content: answer },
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
        await invoke<Message[]>("messages", { provider, model, erase: true }),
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
      <div className="bar">
        <select
          aria-label="Fournisseur"
          value={index}
          disabled={busy || editing}
          onChange={(e) => {
            const i = Number(e.target.value);
            select(i);
            setModel(preset(i));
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
          {model} ▾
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
            if (value) {
              localStorage.setItem("model." + provider, value);
              setModel(value);
              edit(false);
            }
          }}
        >
          <input
            name="id"
            aria-label="Identifiant du modèle"
            required
            maxLength={160}
            defaultValue={model}
            autoFocus
          />
          <button>Appliquer</button>
          <button type="button" onClick={() => edit(false)}>
            Annuler
          </button>
        </form>
      )}
      <div ref={box} className="messages">
        {!messages.length && !pending && (
          <div className="intro">
            <small>{key ? "SERVICE CLOUD" : "SERVEUR LOCAL"}</small>
            <h2>{loading ? "Chargement…" : name + " · " + model}</h2>
            <p>
              {!native
                ? "Lance Akasia Desktop pour utiliser le chat."
                : key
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
            <p>{m.content}</p>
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
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <small>
        {key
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
              !draft.trim() || draft.length > 16000 || busy || !ready || editing
            }
          >
            Envoyer ↗
          </button>
        )}
      </form>
      {settings && settings.auto !== null && (
        <label>
          <input
            type="checkbox"
            checked={settings.auto}
            onChange={(e) => configure(e.target.checked)}
          />{" "}
          Lancer Akasia à l’ouverture de session
        </label>
      )}
    </section>
  );
}
