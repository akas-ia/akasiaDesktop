import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./hub.css";
import BackupSettings from "./BackupSettings";
import CompanionSettings from "./CompanionSettings";

type Project = { id: number; name: string; total: number; done: number };
type Data = {
  stats: { open: number; late: number; today: number };
  tasks: {
    project: number;
    name: string;
    title: string;
    due: string;
    status: string;
  }[];
  projects: Project[];
  notes: { id: number; title: string; pinned: number }[];
  vectors: number;
};
type Link = { project: number; kind: string; title: string; id: number };
type Pair = [boolean, number, number, number, string, string];
type Config = { auto: boolean | null; keys: boolean[] };
type Props = {
  go: (page: string) => void;
  project: (id: number, kind?: string) => void;
  note: (id: number) => void;
  changed: () => void;
};
const call = <T,>(op: string) => invoke<T>("workspace_action", { op });
const tabs = ["Vue du jour", "Graphe", "Doublons", "Réglages"];
const types: Record<string, string> = {
  note: "Note",
  turn: "Échange",
  doc: "Document",
};
const colors: Record<string, string> = {
  note: "#83ebd9",
  turn: "#ffbe93",
  doc: "#b5a7ff",
};
const key = (l: Link) => l.kind + "-" + l.id;
function Graph({
  projects,
  links,
  project,
  note,
}: { projects: Project[]; links: Link[] } & Pick<Props, "project" | "note">) {
  const [id, choose] = useState(
    projects.find((p) => links.some((l) => l.project === p.id))?.id ||
      projects[0]?.id,
  );
  const [active, focus] = useState("");
  const [query, search] = useState("");
  const [offset, page] = useState(0);
  const current = projects.find((p) => p.id === id);
  const all = links
    .slice(0, 3000)
    .filter(
      (l) =>
        l.project === id && l.title.toLowerCase().includes(query.toLowerCase()),
    );
  const nodes = all.slice(offset, offset + 10);
  const item = nodes.find((l) => key(l) === active) || nodes[0];
  const linked = new Set(
    links.filter((l) => key(l) === activeKey()).map((l) => l.project),
  );
  const related = projects.filter((p) => linked.has(p.id));
  function activeKey() {
    return item ? key(item) : "";
  }
  function select(next: number) {
    choose(next);
    search("");
    page(0);
    focus("");
  }
  if (!current)
    return (
      <p>Crée un projet et associe des sources pour construire ton graphe.</p>
    );
  return (
    <>
      <div className="hline">
        <select
          aria-label="Centre du graphe"
          value={id}
          onChange={(e) => select(Number(e.target.value))}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Filtrer le graphe"
          value={query}
          placeholder="Filtrer par titre"
          onChange={(e) => {
            search(e.target.value);
            page(0);
            focus("");
          }}
        />
        <small>{all.length} lien(s)</small>
      </div>
      {links.length > 3000 && <p>Vue limitée aux 3 000 premiers liens.</p>}
      <div className="hgrid">
        <div className="hcard map">
          <svg viewBox="0 0 460 288" aria-label="Liens du projet">
            {nodes.map((l, i) => {
              const angle =
                (i / Math.max(4, nodes.length)) * Math.PI * 2 - Math.PI / 2;
              const x = 230 + 156 * Math.cos(angle),
                y = 135 + 100 * Math.sin(angle);
              const hot = key(l) === activeKey();
              return (
                <g key={key(l)}>
                  <line
                    x1="230"
                    y1="135"
                    x2={x}
                    y2={y}
                    stroke={hot ? colors[l.kind] : "#3d526c"}
                    strokeWidth={hot ? 2 : 1}
                  />
                  <g
                    role="button"
                    aria-label={types[l.kind] + " · " + l.title}
                    tabIndex={0}
                    onClick={() => focus(key(l))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        focus(key(l));
                      }
                    }}
                  >
                    <title>{l.title}</title>
                    <circle
                      cx={x}
                      cy={y}
                      r={hot ? 13 : 9}
                      fill={colors[l.kind]}
                      stroke={hot ? "white" : "#25364d"}
                      strokeWidth="2"
                    />
                    <text x={x} y={y + 26}>
                      {l.title.slice(0, 14)}
                      {l.title.length > 14 ? "…" : ""}
                    </text>
                  </g>
                </g>
              );
            })}
            <rect
              x="165"
              y="115"
              width="130"
              height="40"
              rx="14"
              fill="#33456d"
            />
            <text x="230" y="140">
              {current.name.slice(0, 18)}
            </text>
          </svg>
          <div className="hline">
            {Object.entries(types).map(([k, v]) => (
              <small key={k} style={{ color: colors[k] }}>
                ● {v}
              </small>
            ))}
            {all.length > 10 && (
              <>
                <button disabled={!offset} onClick={() => page(offset - 10)}>
                  ←
                </button>
                <button
                  disabled={offset + 10 >= all.length}
                  onClick={() => page(offset + 10)}
                >
                  →
                </button>
              </>
            )}
          </div>
        </div>
        <div className="hcard">
          {item ? (
            <>
              <small style={{ color: colors[item.kind] }}>
                {types[item.kind]}
              </small>
              <h3>{item.title}</h3>
              <button
                className="hprimary"
                onClick={() =>
                  item.kind === "note" ? note(item.id) : project(id, item.kind)
                }
              >
                {item.kind === "note"
                  ? "Ouvrir la note"
                  : "Voir les liens du projet"}
              </button>
              <p>Projets associés</p>
              {related.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={p.id === id}
                  onClick={() => select(p.id)}
                >
                  {p.name}
                </button>
              ))}
            </>
          ) : (
            <p>
              {query
                ? "Aucun résultat."
                : "Associe des notes, documents ou échanges dans Projets."}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
export default function Hub({ project, note, go, changed }: Props) {
  const [tab, pick] = useState(0);
  const [data, set] = useState<Data>();
  const [links, graph] = useState<Link[]>();
  const [dupes, pairs] = useState<{ limited: boolean; pairs: Pair[] }>();
  const [settings, config] = useState<Config>();
  const [message, tell] = useState("");
  const [busy, wait] = useState(false);
  const [confirm, ask] = useState("");
  const [revision, reload] = useState(0);
  const [start, prefer] = useState(localStorage.getItem("launch") || "today");
  const today = new Date();
  const stamp = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      call<Data>("today")
        .then((d) => {
          if (live) set(d);
        })
        .catch((e) => {
          if (live) tell(String(e));
        });
    refresh();
    const ticker = setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(ticker);
      window.removeEventListener("focus", refresh);
    };
  }, [revision]);
  useEffect(() => {
    let live = true;
    const fail = (e: unknown) => {
      if (live) tell(String(e));
    };
    if (tab === 1)
      call<Link[]>("graph")
        .then((l) => {
          if (live) graph(l);
        })
        .catch(fail);
    if (tab === 2)
      call<{ limited: boolean; pairs: Pair[] }>("duplicates")
        .then((d) => {
          if (live) pairs(d);
        })
        .catch(fail);
    if (tab === 3)
      invoke<Config>("settings", { auto: null })
        .then((s) => {
          if (live) config(s);
        })
        .catch(fail);
    return () => {
      live = false;
    };
  }, [tab, revision]);
  async function act(op: string) {
    wait(true);
    tell("");
    ask("");
    try {
      if (op === "auto") {
        config(await invoke<Config>("settings", { auto: !settings?.auto }));
        window.dispatchEvent(new Event("akasia-startup"));
        return;
      }
      const r = await call<any>(op);
      if (r === null) return;
      if (op === "import") {
        changed();
        tell(
          r.added +
            " note(s) ajoutée(s) · " +
            r.skipped +
            " déjà présente(s) · " +
            r.errors.length +
            " erreur(s) " +
            r.errors.join(" / "),
        );
      }
      if (op === "export")
        tell(
          r.count
            ? r.count + " note(s) exportée(s) dans " + r.folder
            : "Aucune note à exporter.",
        );
      if (op === "clear") tell("Index vidé. Les sources sont conservées.");
      reload((v) => v + 1);
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="hub">
      <div className="hline htop">
        <div>
          <small>
            AKASIA /{" "}
            {today.toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </small>
          <h1>{tab ? tabs[tab] : "Aujourd’hui"}</h1>
        </div>
        <div className="hswitch">
          {tabs.map((t, i) => (
            <button
              key={t}
              aria-pressed={tab === i}
              disabled={busy}
              onClick={() => {
                pick(i);
                tell("");
                ask("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      {message && <p role="status">{message}</p>}
      {!data && !message && <p>Lecture de la mémoire locale…</p>}
      {data && tab === 0 && (
        <>
          <div className="hstats">
            {[
              ["En retard", data.stats.late],
              ["Pour aujourd’hui", data.stats.today],
              ["Tâches ouvertes", data.stats.open],
              ["Projets", data.projects.length],
            ].map(([label, n]) => (
              <div key={label}>
                <b>{n}</b>
                <small>{label}</small>
              </div>
            ))}
          </div>
          <div className="hgrid">
            <div>
              <div className="hcard">
                <div className="hline">
                  <h3>À traiter</h3>
                  <button onClick={() => go("projects")}>
                    Gérer les tâches
                  </button>
                </div>
                {!data.tasks.length && (
                  <p>
                    Aucune tâche ouverte. Ajoute une tâche dans un projet pour
                    la retrouver ici.
                  </p>
                )}
                {data.tasks.map((t, i) => (
                  <button
                    className="hrow"
                    key={i}
                    onClick={() => project(t.project)}
                  >
                    <span>
                      <span>{t.title}</span>
                      <small>
                        {t.name} ·{" "}
                        {t.status === "doing" ? "En cours" : "À faire"}
                      </small>
                    </span>
                    <small
                      style={{
                        color: t.due && t.due < stamp ? "#ffae8b" : "#94dccc",
                      }}
                    >
                      {t.due === stamp
                        ? "Aujourd’hui"
                        : t.due
                          ? t.due.split("-").reverse().join("/")
                          : "Sans date"}
                    </small>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="hcard">
                <div className="hline">
                  <h3>Mes projets</h3>
                  <button onClick={() => go("projects")}>Tout voir</button>
                </div>
                {!data.projects.length && (
                  <button className="hprimary" onClick={() => go("projects")}>
                    Créer un premier projet
                  </button>
                )}
                {data.projects.slice(0, 4).map((p) => (
                  <button
                    key={p.id}
                    className="hprogress"
                    onClick={() => project(p.id)}
                  >
                    <span className="hline">
                      {p.name}
                      <small>
                        {p.done}/{p.total}
                      </small>
                    </span>
                    <progress max={p.total || 1} value={p.done} />
                  </button>
                ))}
              </div>
              <div className="hcard">
                <div className="hline">
                  <h3>Notes à retrouver</h3>
                  <button onClick={() => note(0)}>+ Note</button>
                </div>
                {!data.notes.length && (
                  <p>Épingle une idée pour la garder à portée de main.</p>
                )}
                {data.notes.map((n) => (
                  <button
                    className="hrow"
                    key={n.id}
                    onClick={() => note(n.id)}
                  >
                    {n.pinned ? "★ " : ""}
                    {n.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
      {data && tab === 1 && links && (
        <Graph
          projects={data.projects}
          links={links}
          project={project}
          note={note}
        />
      )}
      {tab === 2 && dupes && (
        <>
          <p>
            Comparaison des textes des 300 dernières notes modifiées. Les
            suggestions ne suppriment rien.
          </p>
          {!dupes.pairs.length && (
            <p>Aucune paire de notes suffisamment proche.</p>
          )}
          {dupes.limited && <p>Résultats partiels · 60 paires maximum.</p>}
          {dupes.pairs.map(([exact, score, a, b, x, y]) => (
            <div className="hcard hline" key={a + "-" + b}>
              <small>
                {exact ? "Même texte" : score + " % de mots communs"}
              </small>
              <button onClick={() => note(a)}>
                {x} · #{a}
              </button>
              <button onClick={() => note(b)}>
                {y} · #{b}
              </button>
            </div>
          ))}
        </>
      )}
      {tab === 3 && (
        <div className="hgrid settingsGrid">
          <CompanionSettings/>
          <BackupSettings/>
          <div className="hcard">
            <h3>Préférences</h3>
            <p>Page au lancement</p>
            <select
              aria-label="Page au lancement"
              value={start}
              onChange={(e) => {
                prefer(e.target.value);
                localStorage.setItem("launch", e.target.value);
              }}
            >
              {[
                ["today", "Aujourd’hui"],
                ["tools", "Outils"],
                ["projects", "Projets"],
                ["chat", "Chat IA"],
                ["memory", "Mémoire"],
              ].map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
            {settings && settings.auto !== null && (
              <p>
                <label>
                  <input
                    disabled={busy}
                    type="checkbox"
                    checked={settings.auto}
                    onChange={() => act("auto")}
                  />{" "}
                  Lancer Akasia au démarrage
                </label>
              </p>
            )}
            <p>Clés détectées sur cet appareil</p>
            <small>
              {["OpenAI", "Claude", "Gemini"]
                .filter((_, i) => settings?.keys[i])
                .join(" · ") || "Aucune clé détectée"}
            </small>
            <p>Accès aux réglages</p>
            <div className="hline">
              {[
                ["chat", "Modèles"],
                ["terminal", "Shell et agents"],
                ["routines", "Bilans et connecteurs"],
              ].map(([k, v]) => (
                <button key={k} onClick={() => go(k)}>
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="hcard">
            <h3>Mémoire locale</h3>
            <p>Notes Markdown · titres, texte, étiquettes et épingles</p>
            <div className="hline">
              <button disabled={busy} onClick={() => act("import")}>
                Importer
              </button>
              <button disabled={busy} onClick={() => ask("export")}>
                Exporter les notes
              </button>
            </div>
            <p>Index sémantique · {data?.vectors || 0} vecteur(s)</p>
            <small>
              Les recherches par sens conservent les vecteurs des extraits sur
              cet appareil. La prochaine recherche recalculera les vecteurs
              manquants.
            </small>
            <p>
              <button
                disabled={busy || !data?.vectors}
                onClick={() => ask("clear")}
              >
                Vider l’index
              </button>
            </p>
            {confirm && (
              <>
                <p>
                  {confirm === "export"
                    ? "Exporter toutes les notes en clair dans un nouveau dossier ?"
                    : "Effacer les vecteurs de tous les projets ?"}
                </p>
                <button className="hprimary" onClick={() => act(confirm)}>
                  Confirmer
                </button>
                <button onClick={() => ask("")}>Annuler</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
