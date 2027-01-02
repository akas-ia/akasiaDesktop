import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";

const native = isTauri();
type Choice = { id: string; label: string; available: boolean };
type Catalog = { home: string; shells: Choice[]; agents: Choice[] };
type Tab = {
  id: number;
  shell: string;
  shellLabel: string;
  agent: string | null;
  agentLabel: string;
  folder: string;
  term: Terminal;
  fit: FitAddon;
  ended: boolean;
  queue: Promise<void>;
};
type Entry = { time: string; target: string; text: string };
function loadProjects(): string[] {
  try {
    const values: unknown = JSON.parse(
      localStorage.getItem("projects") || "[]",
    );
    return Array.isArray(values)
      ? values.filter((p) => typeof p === "string").slice(0, 12)
      : [];
  } catch {
    return [];
  }
}
function name(t: Tab) {
  return (t.agent ? t.agentLabel + " · " : "") + t.shellLabel + " " + t.id;
}
function send(tab: Tab, data: string) {
  const next = tab.queue.then(() =>
    invoke<void>("terminal_write", { id: tab.id, data }),
  );
  tab.queue = next.catch(() => {});
  return next;
}

function Screen({ tab, visible }: { tab: Tab; visible: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current!;
    if (!tab.term.element) tab.term.open(el);
    const observer = new ResizeObserver(() => {
      if (el.clientWidth > 40 && el.clientHeight > 40) tab.fit.fit();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [tab]);
  useEffect(() => {
    if (visible) {
      tab.fit.fit();
      tab.term.focus();
    }
  }, [visible, tab]);
  return <div ref={host} hidden={!visible} className="screen" />;
}

export default function Workspace({
  suggestion, visible, cliMode, agentPreset,
}: {
  agentPreset?: {id:string}|null;
  visible: boolean;
  cliMode: boolean;
  suggestion: { text: string } | null;
}) {
  const [projects, setProjects] = useState(loadProjects);
  const [home, setHome] = useState("");
  const [folder, choose] = useState(projects[0] || "");
  const [shells, setShells] = useState<Choice[]>([]);
  const [agents, setAgents] = useState<Choice[]>([]);
  const [shell, pick] = useState("");
  const [agent, pickAgent] = useState(agentPreset?.id || "");
  useEffect(()=>{if(agentPreset) pickAgent(agentPreset.id)},[agentPreset]);
  const [scanning, setScanning] = useState(false);
  const [tabs, update] = useState<Tab[]>([]);
  const [selected, select] = useState(0);
  const current = tabs.find((t) => t.id === selected);
  const [busy, setBusy] = useState(false);
  const [error, warn] = useState("");
  const [draft, write] = useState("");
  const [review, setReview] = useState<{ target: Tab; text: string } | null>(
    null,
  );
  const [entries, log] = useState<Entry[]>([]);
  const [history, show] = useState(false);
  const [closing, close] = useState<number | null>(null);
  const [saved, save] = useState(true);
  const [composer, compose] = useState(false);
  const live = useRef(new Set<Tab>());
  async function refresh() {
    if (!native) return;
    setScanning(true);
    try {
      const info = await invoke<Catalog>("terminal_info");
      setShells(info.shells);
      setAgents(info.agents);
      pick((current) => {
        const preferred = current || localStorage.getItem("terminal.shell");
        return info.shells.find((s) => s.available && s.id === preferred)?.id
          || info.shells.find((s) => s.available)?.id || "";
      });
      pickAgent((current) => {
        const preferred = current || localStorage.getItem("terminal.agent");
        return info.agents.find((a) => a.id === preferred)?.id
          || info.agents.find((a) => a.available)?.id || info.agents[0]?.id || "";
      });
      setHome(info.home);
      choose((prev) => prev || info.home);
      if (!info.shells.some((s) => s.available)) warn("Aucun shell disponible. Vérifie ton PATH.");
      else warn("");
    } catch (e) {
      warn(String(e));
    } finally {
      setScanning(false);
    }
  }
  useEffect(() => {
    if (!native) return;
    void refresh();
    const pool = live.current;
    return () => {
      for (const t of pool) {
        void invoke("terminal_close", { id: t.id });
        t.term.dispose();
      }
      pool.clear();
    };
  }, []);
  useEffect(() => {
    if (suggestion) {
      write(suggestion.text);
      setReview(null);
      show(false);
      compose(true);
    }
  }, [suggestion]);
  function change(id: number) {
    select(id);
    setReview(null);
    close(null);
    show(false);
    warn("");
  }
  function persist(list: string[]) {
    setProjects(list);
    localStorage.setItem("projects", JSON.stringify(list));
  }
  async function browse() {
    try {
      const path = await invoke<string | null>("project_folder");
      if (path) {
        persist([path, ...projects.filter((p) => p !== path)].slice(0, 12));
        choose(path);
        warn("");
      }
    } catch (e) {
      warn(String(e));
    }
  }
  async function start(selectedAgent: string | null) {
    const interpreter = shells.find((s) => s.id === shell && s.available);
    const application = agents.find((a) => a.id === selectedAgent);
    if (disabled || !interpreter || (selectedAgent && !application)) return;
    setBusy(true);
    warn("");
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: 'Consolas, "Liberation Mono", monospace',
      scrollback: 4000,
      theme: {
        background: "#080f1c",
        foreground: "#dfebfc",
        cursor: "#7cebd4",
        selectionBackground: "#37537d",
        green: "#73e4c5",
        blue: "#82b4ff",
      },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    const tab: Tab = {
      term,
      fit,
      shell,
      shellLabel: interpreter.label,
      agent: selectedAgent,
      agentLabel: application?.label || "",
      folder,
      id: 0,
      ended: false,
      queue: Promise.resolve(),
    };
    const output = new Channel<number[]>();
    output.onmessage = (bytes) => {
      if (bytes.length) term.write(new Uint8Array(bytes));
      else {
        tab.ended = true;
        term.options.disableStdin = true;
        term.writeln("\r\n\x1b[90mSession terminée.\x1b[0m");
        update((old) => [...old]);
      }
    };
    try {
      tab.id = await invoke<number>("terminal_start", {
        shell,
        agent: selectedAgent,
        folder,
        cols: term.cols,
        rows: term.rows,
        output,
      });
      term.onData((data) => {
        if (!tab.ended) send(tab, data).catch((e) => warn(String(e)));
      });
      term.onResize(({ cols, rows }) => {
        if (!tab.ended)
          invoke("terminal_resize", { id: tab.id, cols, rows }).catch((e) =>
            warn(String(e)),
          );
      });
      live.current.add(tab);
      update((old) => [...old, tab]);
      change(tab.id);
    } catch (e) {
      term.dispose();
      warn(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(tab: Tab) {
    if (!tab.ended && closing !== tab.id) {
      close(tab.id);
      setReview(null);
      return;
    }
    try {
      await invoke("terminal_close", { id: tab.id });
      live.current.delete(tab);
      tab.term.dispose();
      const rest = tabs.filter((t) => t !== tab);
      update(rest);
      change(tab === current ? rest.at(-1)?.id || 0 : selected);
    } catch (e) {
      warn(String(e));
    }
  }
  async function approve() {
    if (
      !review ||
      review.target !== current ||
      current.ended ||
      current.agent ||
      review.text !== draft ||
      busy
    )
      return;
    setBusy(true);
    setReview(null);
    try {
      await send(current, draft + "\r");
      if (saved)
        log((old) =>
          [
            {
              time: new Date().toLocaleTimeString("fr-FR"),
              target: name(current),
              text: draft,
            },
            ...old,
          ].slice(0, 50),
        );
      write("");
      current.term.focus();
    } catch (e) {
      warn(String(e));
    } finally {
      setBusy(false);
    }
  }
  const invalid =
    !draft.trim() ||
    draft.length > 4096 ||
    /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/.test(
      draft,
    );
  const disabled = !native || busy || scanning || !folder || !shell || tabs.length >= 8;
  return (
    <section className="workspace">
      <div className="project">
        <select
          title={folder}
          aria-label="Projet pour les nouveaux onglets"
          disabled={!native || busy}
          value={folder}
          onChange={(e) => choose(e.target.value)}
        >
          {[...new Set([home, ...projects])].map((p) => (
            <option key={p} value={p}>
              {p === home ? "Accueil · " : ""}
              {p || "Dossier de départ"}
            </option>
          ))}
        </select>
        <button onClick={browse} disabled={!native || busy}>
          + Dossier
        </button>
        {projects.includes(folder) && (
          <button
            title="Retirer ce raccourci sans toucher au dossier"
            onClick={() => {
              persist(projects.filter((p) => p !== folder));
              choose(home);
            }}
          >
            Oublier
          </button>
        )}
      </div>
      {cliMode && (agent==="codex"||agent==="claude") && <p className="subscriptionHint">{agent==="codex"?"Codex · connexion avec ton compte ChatGPT":"Claude Code · connexion avec ton compte Claude"}. Installe le client officiel, clique sur Lancer et suis son authentification. Le client gère l’abonnement et ses permissions. Les échanges restent dans le terminal.</p>}
      <div className="sessionBar">
        <div className="launchGroup">
          <label htmlFor="terminal-shell">Shell</label>
          <select id="terminal-shell" value={shell} disabled={scanning || busy || !shells.length}
            onChange={(e) => { pick(e.target.value); localStorage.setItem("terminal.shell", e.target.value); }}>
            {!shell && <option value="">Aucun shell disponible</option>}
            {shells.map((s) => (
              <option key={s.id} value={s.id} disabled={!s.available}>
                {s.label}{s.available ? "" : " · non détecté"}
              </option>
            ))}
          </select>
          <button className="accent" disabled={disabled} onClick={() => start(null)}>+ Onglet</button>
        </div>
        <div className="launchGroup">
          <label htmlFor="terminal-agent">Agent</label>
          <select id="terminal-agent" value={agent} disabled={scanning || busy || !agents.length}
            onChange={(e) => { pickAgent(e.target.value); localStorage.setItem("terminal.agent", e.target.value); }}>
            {!agent && <option value="">Agents CLI</option>}
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}{a.available ? " · détecté" : " · à vérifier"}
              </option>
            ))}
          </select>
          <button className="accent" disabled={disabled || !agent} onClick={() => start(agent)}>Lancer</button>
          <button aria-label="Actualiser les installations" title="Rechercher les shells et agents dans le PATH"
            disabled={!native || scanning || busy} onClick={refresh}>{scanning ? "…" : "↻"}</button>
        </div>
        <div className="sessionActions">
        <button
          aria-pressed={composer}
          onClick={() => {
            compose(!composer);
            show(false);
            setReview(null);
          }}
        >
          Commande
        </button>
        <button
          aria-pressed={history}
          onClick={() => {
            show(!history);
            setReview(null);
          }}
        >
          Journal ({entries.length})
        </button>
        </div>
      </div>
      {cliMode && <small className="cliHint">Choisis un shell et un agent installé. Chaque CLI utilise sa propre connexion et ses autorisations.</small>}
      {!!tabs.length && (
        <div className="tabList">
          {tabs.map((t) => (
            <span key={t.id} className={selected === t.id ? "chosen" : ""}>
              <button title={t.folder} onClick={() => change(t.id)}>
                {t.ended ? "○ " : "● "}
                {name(t)}
              </button>
              <button
                aria-label={"Fermer " + name(t)}
                disabled={busy}
                onClick={() => remove(t)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {closing !== null && (
        <div className="prompt">
          Fermer la session {closing} et interrompre son processus ?{" "}
          <button onClick={() => remove(tabs.find((t) => t.id === closing)!)}>
            Fermer
          </button>
          <button onClick={() => close(null)}>Annuler</button>
        </div>
      )}
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <div className="stage" hidden={history}>
        {!tabs.length && (
          <div className="emptyTerm">
            <code>&gt;_</code>
            <h2>Ouvre un terminal</h2>
            <p>
              {native
                ? "Choisis un dossier et un shell, puis ouvre un onglet ou lance un agent."
                : "Le terminal est disponible dans Akasia Desktop."}
            </p>
          </div>
        )}
        {tabs.map((t) => (
          <Screen key={t.id} tab={t} visible={visible && !history && t === current} />
        ))}
      </div>
      {history && (
        <div className="journal">
          <button onClick={() => log([])}>Vider le journal</button>
          <p>
            Commandes envoyées depuis le panneau durant cette session. Les
            frappes directes restent hors journal.
          </p>
          {entries.map((e, i) => (
            <article key={i}>
              <small>
                {e.time} · {e.target}
              </small>
              <pre>{e.text}</pre>
            </article>
          ))}
        </div>
      )}
      {current && !history && (
        <small className="cwd" title={current.folder}>
          Dossier initial · {current.folder}
        </small>
      )}
      {composer && !history && (
        <div className="compose">
          {review ? (
            <div className="prompt">
              Envoi à {name(review.target)} avec Entrée. Vérifie que le shell
              attend une commande sur une ligne vide.<pre>{review.text}</pre>
              <button
                className="accent"
                disabled={busy || review.target.ended}
                onClick={approve}
              >
                Confirmer l’envoi
              </button>
              <button onClick={() => setReview(null)}>Modifier</button>
            </div>
          ) : (
            <>
              <div>
                <input
                  aria-label="Commande à relire"
                  disabled={busy}
                  placeholder="Une commande à vérifier…"
                  value={draft}
                  onChange={(e) => write(e.target.value)}
                />
                <button
                  className="accent"
                  disabled={
                    !current ||
                    current.ended ||
                    !!current.agent ||
                    invalid ||
                    busy
                  }
                  onClick={() =>
                    current && setReview({ target: current, text: draft })
                  }
                >
                  Vérifier
                </button>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={saved}
                  onChange={(e) => save(e.target.checked)}
                />{" "}
                Journal en mémoire
              </label>
              <small>
                {!current || current.ended || !!current.agent
                  ? " Sélectionne un shell actif."
                  : invalid && draft
                    ? " Vérifie la longueur et les caractères invisibles."
                    : " Ne colle aucun secret."}
              </small>
            </>
          )}
        </div>
      )}
    </section>
  );
}
