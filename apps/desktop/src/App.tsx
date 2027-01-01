import { useEffect, useRef, useState } from "react";
import QuickInput from "./QuickInput";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { RobotAvatar } from "./components/RobotAvatar";
import Chat from "./Chat";
import Workspace from "./Workspace";

const native = isTauri();
const tools = [
  ["terminal", "Terminal externe", ">_", "Shell du système"],
  ["opencode", "OpenCode", "◇", "Agent en ligne de commande"],
  ["editor", "VS Code", "</>", "Éditeur de code"],
];
export default function App() {
  const [floating, setFloating] = useState(
    native ? getCurrentWindow().label === "robot" : location.hash === "#robot",
  );
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(false);
  const [page, setPage] = useState("tools");
  const [suggestion, suggest] = useState<{ text: string } | null>(null);
  const [status, setStatus] = useState("");
  const origin = useRef<number[] | null>(null);
  const dragged = useRef(false);

  const [draft, setDraft] = useState("");
  const [arrival, setArrival] = useState(0);
  function receive(text: string) {
    setDraft((old) => [old, text].filter(Boolean).join("\n"));
    setPage("chat");
    setArrival((n) => n + 1);
  }
  useEffect(() => {
    if (!native || floating) return;
    const sink = new Channel<string>();
    sink.onmessage = receive;
    void invoke("connect_chat", { sink }).catch(() =>
      setStatus("Saisie rapide indisponible."),
    );
  }, [floating]);

  async function action(tool: string) {
    setMenu(false);
    setStatus("");
    if (!native) {
      if (tool === "show_panel" || tool === "quit")
        setFloating(tool === "quit");
      else setStatus("Ce raccourci nécessite la version bureau.");
      return;
    }
    try {
      if (tool === "quit" || tool === "show_panel") await invoke(tool);
      else {
        await invoke("launch", { tool });
        setStatus("Demande de lancement envoyée.");
      }
    } catch (e) {
      setStatus(String(e));
    }
  }
  if (floating)
    return (
      <div
        className="pet"
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu(!menu);
          setStatus("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setMenu(false);
        }}
      >
        <button
          className="robot"
          aria-label="Ouvrir Akasia"
          title="Clic pour ouvrir · Glisser pour déplacer · Clic droit pour les outils"
          onPointerEnter={() => setActive(true)}
          onPointerLeave={() => setActive(false)}
          onPointerDown={(e) => {
            dragged.current = false;
            if (e.button === 0) origin.current = [e.screenX, e.screenY];
          }}
          onPointerMove={(e) => {
            if (!origin.current || !(e.buttons & 1)) return;
            const [x, y] = origin.current;
            if (Math.hypot(x - e.screenX, y - e.screenY) < 5) return;
            origin.current = null;
            dragged.current = true;
            if (native)
              void getCurrentWindow()
                .startDragging()
                .catch(() => setStatus("Déplacement indisponible"));
          }}
          onPointerUp={() => (origin.current = null)}
          onPointerCancel={() => (origin.current = null)}
          onClick={(e) => {
            if (!dragged.current || !e.detail) void action("show_panel");
          }}
        >
          <RobotAvatar active={active} />
        </button>
        <QuickInput
          transfer={async (text) => {
            if (native) await invoke("quick_draft", { text });
            else {
              receive(text);
              setFloating(false);
            }
          }}
        />
        {menu && (
          <nav>
            <button onClick={() => action("show_panel")}>Ouvrir Akasia</button>
            {tools.map(([id, label]) => (
              <button key={id} onClick={() => action(id)}>
                {label}
              </button>
            ))}
            <button onClick={() => action("quit")}>Quitter</button>
            <button aria-label="Fermer" onClick={() => setMenu(false)}>
              ×
            </button>
          </nav>
        )}
        {status && (
          <button className="toast" onClick={() => setStatus("")}>
            {status}
          </button>
        )}
      </div>
    );
  return (
    <main className={page === "terminal" ? "wide" : ""}>
      <header>
        <strong>AKASIA</strong>
        <button
          aria-pressed={page === "tools"}
          onClick={() => setPage("tools")}
        >
          Outils
        </button>
        <button aria-pressed={page === "chat"} onClick={() => setPage("chat")}>
          Chat IA
        </button>
        <button
          aria-pressed={page === "terminal"}
          onClick={() => setPage("terminal")}
        >
          Terminal
        </button>
        <button onClick={() => action("quit")}>
          {native ? "Quitter" : "Voir le robot"}
        </button>
      </header>
      <section hidden={page !== "tools"}>
        <div className="hero">
          <div>
            <small>COMPAGNON DE BUREAU</small>
            <h1>Bonjour, je suis Akasia.</h1>
            <p>Quel outil veux-tu ouvrir ?</p>
          </div>
          <div
            className="portrait"
            onMouseEnter={() => setActive(true)}
            onMouseLeave={() => setActive(false)}
          >
            <RobotAvatar active={active} />
          </div>
        </div>
        <div className="tools">
          {tools.map(([id, label, icon, note]) => (
            <button key={id} onClick={() => action(id)}>
              <b>{icon}</b>
              <span>{label}</span>
              <small>{note}</small>
            </button>
          ))}
        </div>
        <footer role="status">
          {status ||
            (native
              ? "Les outils doivent être installés sur ton ordinateur."
              : "Aperçu web · Les raccourcis sont disponibles dans l’application bureau.")}
        </footer>
      </section>
      <div hidden={page !== "chat"}>
        <Chat
          draft={draft}
          setDraft={setDraft}
          arrival={arrival}
          prepare={(text) => {
            suggest({ text });
            setPage("terminal");
          }}
        />
      </div>
      <div hidden={page !== "terminal"}>
        <Workspace suggestion={suggestion} />
      </div>
    </main>
  );
}
