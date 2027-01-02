import { lazy, Suspense, useEffect, useRef, useState } from "react";
import QuickInput from "./QuickInput";
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { RobotAvatar } from "./components/RobotAvatar";
import Routines from "./Routines";
import Projects from "./Projects";
import Chat from "./Chat";
import Documents, { type Source } from "./Documents";
import Memory, { type Note } from "./Memory";
import "@xterm/xterm/css/xterm.css";
import "./workspace.css";
import Hub from "./Hub";
import Navigation from "./Navigation";
import {useCompanion} from "./companion";

const Workspace = lazy(() => import("./Workspace"));
const native = isTauri();
export default function App() {
  const {prefs,still}=useCompanion();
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
    return start === "tools" ? "terminal" : ["today","projects","memory","documents","chat","terminal","routines","settings"].includes(start) ? start : "today";
  });
  const [targetNote,jumpNote]=useState<{id:number}|null>(null);
  const [targetProject,jumpProject]=useState<{id:number,kind?:string}|null>(null);
  const [externalRequest, requestExternal] = useState(0);
  const terminalVisible = page === "terminal";
  // Keep the terminal mounted after the first visit so PTYs survive navigation.
  const [terminalOpened, rememberTerminal] = useState(false);
  useEffect(() => {
    if (terminalVisible) rememberTerminal(true);
  }, [terminalVisible]);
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
    setPage("chat");
    setArrival((n) => n + 1);
  }
  useEffect(() => {
    if (!native || floating) return;
    const sink = new Channel<{ kind: "draft"; text: string } | { kind: "agents" | "notes_changed" | "terminal_picker" }>();
    sink.onmessage = (action) => {
      if (action.kind === "draft") receive(action.text);
      else if (action.kind === "notes_changed") notesChanged();
      else if (action.kind === "terminal_picker") { requestExternal(n=>n+1); setPage("terminal"); }
      else setPage("terminal");
    };
    void invoke("connect_chat", { sink }).catch(() =>
      setStatus("Saisie rapide indisponible."),
    );
  }, [floating]);

  async function action(tool: string) {
    setMenu(false);
    setStatus("");
    if (tool === "terminal") {
      if (floating && native) {
        try { await invoke("show_agents"); } catch (e) { setStatus(String(e)); }
      } else { setFloating(false); setPage("terminal"); }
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
        className="pet" data-still={still}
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
          className={unread?"robot notice":"robot"} style={{width:prefs.size,height:prefs.size}}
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
            <button onClick={() => action("terminal")}>Terminal</button>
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
    <main data-page={page} className={terminalVisible ? "wide" : ""}>
      <Navigation page={page} native={native} unread={unread} go={id=>{if(id==="quit")void action(id);else setPage(id)}}/>
      {(page==="today" || page==="settings")&&<Hub key={page} settingsPage={page==="settings"} changed={()=>notesChanged()} go={setPage} note={id=>{jumpNote({id});setPage("memory")}} project={(id,kind)=>{jumpProject({id,kind});setPage("projects")}}/>}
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
      <div hidden={page !== "chat"}>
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
        {(terminalVisible || terminalOpened) && (
          <Suspense fallback={<p role="status">Chargement du terminal…</p>}>
            <Workspace externalRequest={externalRequest} suggestion={suggestion} visible={terminalVisible} />
          </Suspense>
        )}
      </div>
    </main>
  );
}
