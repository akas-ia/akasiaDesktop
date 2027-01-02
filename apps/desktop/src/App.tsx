import { useEffect, useRef, useState } from "react";
import QuickInput from "./QuickInput";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { RobotAvatar } from "./components/RobotAvatar";
import Routines from "./Routines";
import Projects from "./Projects";
import Chat from "./Chat";
import Documents, { type Source } from "./Documents";
import Memory, { type Note } from "./Memory";
import Workspace from "./Workspace";
import Hub from "./Hub";

const native = isTauri();
const tools = [
  ["terminal", "Terminal externe", ">_", "Shell du système"],
  ["agents", "Agents CLI", "◇", "OpenCode, Codex, Claude Code…"],
  ["editor", "VS Code", "</>", "Éditeur de code"],
];
export default function App() {
  const [floating, setFloating] = useState(
    native ? getCurrentWindow().label === "robot" : location.hash === "#robot",
  );
  const [unread,mark]=useState(false);
  const refresh=()=>{if(native)void invoke<boolean>("unread").then(mark).catch(()=>{})};
  useEffect(()=>{refresh();const id=setInterval(refresh,20000);return()=>clearInterval(id)},[]);
  const [menu, setMenu] = useState(false);
  const [active, setActive] = useState(false);
  const [page, setPage] = useState(()=>{
    const start=localStorage.getItem("launch")||"today";
    return native&&["today","tools","projects","chat","memory"].includes(start)?start:"tools";
  });
  const [targetNote,jumpNote]=useState<{id:number}|null>(null);
  const [targetProject,jumpProject]=useState<{id:number,kind?:string}|null>(null);
  const [chatMode, setChatMode] = useState<"api" | "cli">("api");
  const terminalVisible = page === "terminal" || (page === "chat" && chatMode === "cli");
  const [suggestion, suggest] = useState<{ text: string } | null>(null);
  const [status, setStatus] = useState("");
  const origin = useRef<number[] | null>(null);
  const dragged = useRef(false);

  const [scope,openScope]=useState<{id:number}|null>(null);
  const [draft, setDraft] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [catalogVersion, newCatalog] = useState(0);
  const [version, refreshNotes] = useState(0);
  const [note, attach] = useState<Note | null>(null);
  function notesChanged(id = 0) {
    refreshNotes(v => v + 1);
    if (id) attach(current => current?.id === id ? null : current);
  }
  const [arrival, setArrival] = useState(0);
  function receive(text: string) {
    setDraft((old) => [old, text].filter(Boolean).join("\n"));
    setChatMode("api");
    setPage("chat");
    setArrival((n) => n + 1);
  }
  useEffect(() => {
    if (!native || floating) return;
    const sink = new Channel<{ kind: "draft"; text: string } | { kind: "agents" | "notes_changed" }>();
    sink.onmessage = (action) => {
      if (action.kind === "draft") receive(action.text);
      else if (action.kind === "notes_changed") notesChanged();
      else { setChatMode("cli"); setPage("chat"); }
    };
    void invoke("connect_chat", { sink }).catch(() =>
      setStatus("Saisie rapide indisponible."),
    );
  }, [floating]);

  async function action(tool: string) {
    setMenu(false);
    setStatus("");
    if (tool === "agents") {
      if (floating && native) {
        try { await invoke("show_agents"); } catch (e) { setStatus(String(e)); }
      } else {
        setFloating(false);
        setChatMode("cli");
        setPage("chat");
      }
      return;
    }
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
          className={unread?"robot notice":"robot"}
          aria-label="Ouvrir Akasia"
          title={unread?"Nouveau bilan dans Routines":"Clic pour ouvrir · Glisser pour déplacer · Clic droit pour les outils"}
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
    <main className={(terminalVisible ? "wide " : "") + (page === "chat" ? "chat-mode" : "")}>
      <header>
        <button aria-pressed={page==="today"} onClick={()=>setPage("today")}>Aujourd’hui</button>
        <button
          aria-pressed={page === "tools"}
          onClick={() => setPage("tools")}
        >
          Outils
        </button>
        <button aria-pressed={page === "projects"} onClick={() => setPage("projects")}>Projets</button>
        <button aria-pressed={page === "chat"} onClick={() => setPage("chat")}>
          Chat IA
        </button>
        <button
          aria-pressed={page === "terminal"}
          onClick={() => setPage("terminal")}
        >
          Terminal
        </button>
        <button aria-pressed={page === "memory"} onClick={() => setPage("memory")}>Mémoire</button>
        <button aria-pressed={page === "documents"} onClick={() => setPage("documents")}>Documents</button>
        <button aria-pressed={page==="routines"} onClick={()=>setPage("routines")}>{unread?"● ":""}Routines</button>
        <button onClick={() => action("quit")}>
          {native ? "Quitter" : "Voir le robot"}
        </button>
      </header>
      {page==="today"&&<Hub changed={()=>notesChanged()} go={p=>{if(p==="chat")setChatMode("api");setPage(p)}} note={id=>{jumpNote({id});setPage("memory")}} project={(id,kind)=>{jumpProject({id,kind});setPage("projects")}}/>}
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
      {page==="routines"&&<Routines unread={unread} refresh={refresh}/>}
      <div hidden={page !== "projects"}>
        <Projects target={targetProject} recall={id=>{openScope({id});receive("")}} visible={page === "projects"} />
      </div>
      <div hidden={page !== "documents"}>
        <Documents visible={page === "documents"}
          changed={ids => {
            newCatalog(v=>v+1);
            setSources(prev=>prev.every(s=>ids.includes(s.doc)) ? prev : []);
          }}
          join={(query,refs) => {
            setSources(refs);
            receive(query && !draft.endsWith(query) ? query : "");
          }} />
      </div>
      <div hidden={page !== "memory"}>
        <Memory target={targetNote} visible={page === "memory"} version={version} changed={notesChanged}
          attach={selected => { attach(selected); receive(""); }} />
      </div>
      <div className="chatSwitch" hidden={page !== "chat"} role="group" aria-label="Mode de chat">
        <button aria-pressed={chatMode === "api"} onClick={() => setChatMode("api")}>Conversation API</button>
        <button aria-pressed={chatMode === "cli"} onClick={() => setChatMode("cli")}>Agents CLI</button>
      </div>
      <div hidden={page !== "chat" || chatMode !== "api"}>
        <Chat scope={scope} closeScope={()=>openScope(null)}
          sources={sources}
          catalogVersion={catalogVersion}
          clearSources={sent => setSources(current => current === sent ? [] : current)}
          note={note}
          detach={selected => attach(current => current === selected ? null : current)}
          captured={() => notesChanged()}
          draft={draft}
          setDraft={setDraft}
          arrival={arrival}
          prepare={(text) => {
            suggest({ text });
            setPage("terminal");
          }}
        />
      </div>
      <div hidden={!terminalVisible}>
        <Workspace suggestion={suggestion} visible={terminalVisible} cliMode={page === "chat" && chatMode === "cli"} />
      </div>
    </main>
  );
}
