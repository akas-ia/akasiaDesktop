import { useEffect, useRef, useState } from "react";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import "./workspace.css";

const native = isTauri();
const labels: Record<string, string> = {
  powershell: "PowerShell",
  pwsh: "PowerShell 7",
  bash: "Bash",
  zsh: "Zsh",
  opencode: "OpenCode",
};
type Tab = {
  id: number;
  kind: string;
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
  return labels[t.kind] + " " + t.id;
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
  suggestion,
}: {
  suggestion: { text: string } | null;
}) {
  const [projects, setProjects] = useState(loadProjects);
  const [home, setHome] = useState("");
  const [folder, choose] = useState(projects[0] || "");
  const [shells, setShells] = useState<string[]>([]);
  const [kind, pick] = useState("");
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
  useEffect(() => {
    if (!native) return;
    invoke<[string, string]>("terminal_info")
      .then(([os, dir]) => {
        const list =
          os === "windows"
            ? ["powershell", "pwsh", "bash"]
            : os === "macos"
              ? ["zsh", "bash", "pwsh"]
              : ["bash", "zsh", "pwsh"];
        setShells(list);
        pick(list[0]);
        setHome(dir);
        choose((prev) => prev || dir);
      })
      .catch((e) => warn(String(e)));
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
  async function start(tool: string) {
    if (busy || !folder || !native) return;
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
      kind: tool,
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
        kind: tool,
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
  const disabled = !native || busy || !folder || tabs.length >= 8;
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
      <div className="sessionBar">
        <select
          aria-label="Shell"
          value={kind}
          onChange={(e) => pick(e.target.value)}
        >
          {shells.map((k) => (
            <option key={k} value={k}>
              {labels[k]}
            </option>
          ))}
        </select>
        <button
          className="accent"
          disabled={disabled || !kind}
          onClick={() => start(kind)}
        >
          + Onglet
        </button>
        <button disabled={disabled} onClick={() => start("opencode")}>
          OpenCode
        </button>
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
                ? "Choisis un dossier, puis ouvre un onglet ou lance OpenCode."
                : "Le terminal est disponible dans Akasia Desktop."}
            </p>
          </div>
        )}
        {tabs.map((t) => (
          <Screen key={t.id} tab={t} visible={t === current} />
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
                    current.kind === "opencode" ||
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
                {!current || current.ended || current.kind === "opencode"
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
