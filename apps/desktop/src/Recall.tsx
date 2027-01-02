import { useEffect, useRef, useState } from "react";
import { Channel, invoke } from "@tauri-apps/api/core";
import "./recall.css";

type Project = { id: number; name: string };
type Item = { key: string; title: string; body: string };
type Results = { items: Item[]; limited: boolean };
type Props = {
  initial: number;
  query: string;
  provider: string;
  endpoint?: string;
  token?: string;
  model: string;
  name: string;
  ready: boolean;
  close: () => void;
};
const labels: Record<string, string> = {
  overview: "Bilan",
  task: "Tâche",
  turn: "Échange",
  doc: "Document",
  note: "Note",
};
const days = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
];
export function schedule(text: string) {
  const input = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  const when = input.match(
    /\b(?:chaque |tous les )(jour|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?(?: matin| soir)? a (\d{1,2})(?:\s*h(?:eures?)?\s*(\d{2})?|:(\d{2}))\b/,
  );
  if (
    !when ||
    !/(bilan|resume|point|rapport)/.test(input) ||
    Number(when[2]) > 23 ||
    Number(when[3] || when[4] || 0) > 59
  )
    return null;
  return {
    day: days.indexOf(when[1]),
    time: when[2].padStart(2, "0") + ":" + (when[3] || when[4] || "00"),
  };
}
export function Proposal({ text, close }: { text: string; close: () => void }) {
  const plan = schedule(text);
  const [message, tell] = useState("");
  const [busy, wait] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  if (!plan) return null;
  return (
    <dialog
      className="recall proposal"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <h2>Programmer le bilan local</h2>
      <h3>
        {plan.day === -1 ? "Tous les jours" : "Chaque " + days[plan.day]} à{" "}
        {plan.time}
      </h3>
      <p>
        Tous les projets, tâches en retard, échéances du jour et documents
        récents. Seuls le jour et l’heure de ta demande seront utilisés.
      </p>
      <p>
        Cette programmation ajoute une routine indépendante. Le robot doit rester
        actif. Aucun envoi externe.
      </p>
      {message && <p role="status">{message}</p>}
      <div className="recRow">
        <button disabled={busy} onClick={close}>
          Fermer
        </button>
        {message !== "Bilan enregistré." && (
          <button
            className="accent"
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                await invoke("routine_action", {
                  action: { op: "create", name: "Bilan " + plan.time, ...plan, enabled: true },
                });
                tell("Bilan enregistré.");
              } catch (e) {
                tell(String(e));
              } finally {
                wait(false);
              }
            }}
          >
            Confirmer la programmation
          </button>
        )}
      </div>
    </dialog>
  );
}

export default function Recall({
  initial,
  query,
  provider,
  endpoint, token,
  model,
  name,
  ready,
  close,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState<Project[]>([]);
  const [id, select] = useState(initial);
  const [question, edit] = useState(
    query.trim() ||
      "Où en suis-je ? Quelles décisions avons-nous prises et que faire maintenant ?",
  );
  const [results, show] = useState<Results>();
  const [checked, check] = useState<string[]>([]);
  const [busy, wait] = useState("");
  const [error, warn] = useState("");
  const [answer, reply] = useState("");
  const [semantic, toggle] = useState(false);
  const [review, confirm] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const selected = results?.items.filter((i) => checked.includes(i.key)) || [];
  useEffect(() => {
    let live = true;
    const el = ref.current;
    el?.showModal();
    invoke<Project[]>("project_action", { action: { op: "list" } })
      .then((rows) => {
        if (!live) return;
        setList(rows);
        const matches = rows.filter((p) =>
          query.toLowerCase().includes(p.name.toLowerCase()),
        );
        select(
          initial ||
            (matches.length === 1
              ? matches[0].id
              : rows.length === 1
                ? rows[0].id
                : 0),
        );
        setLoaded(true);
      })
      .catch((e) => {
        if (live) warn(String(e));
      });
    return () => {
      live = false;
      el?.close();
    };
  }, []);
  function reset() {
    show(undefined);
    check([]);
    reply("");
    warn("");
    confirm(false);
  }
  async function find() {
    reset();
    wait("Recherche…");
    try {
      const r = await invoke<Results>("project_recall", {
        project: id,
        query: question,
        semantic,
      });
      show(r);
      check(r.items.slice(0, 5).map((i) => i.key));
    } catch (e) {
      warn(String(e));
    } finally {
      wait("");
    }
  }
  useEffect(() => {
    if (loaded && id) void find();
  }, [loaded, id]);
  async function ask() {
    wait("Réponse en cours…");
    warn("");
    reply("");
    const delta = new Channel<string>();
    let live = true;
    delta.onmessage = (part) => {
      if (live) reply((s) => s + part);
    };
    try {
      reply(
        await invoke<string>("ask", {
          provider,
          endpoint, token,
          model,
          question,
          selection: { project: id, items: selected },
          sources: [],
          note: null,
          delta,
        }),
      );
    } catch (e) {
      warn(String(e));
    } finally {
      live = false;
      wait("");
    }
  }
  return (
    <dialog
      ref={ref}
      className="recall"
      aria-label="Mémoire du projet"
      onCancel={(e) => {
        e.preventDefault();
        if (busy !== "Réponse en cours…") close();
      }}
    >
      <div className="recRow">
        <h2>Mémoire du projet</h2>
        <button disabled={busy === "Réponse en cours…"} onClick={close}>
          Fermer
        </button>
      </div>
      {!review ? (
        <>
          <div className="recRow">
            <select
              aria-label="Projet à interroger"
              disabled={!!busy}
              value={id}
              onChange={(e) => {
                reset();
                toggle(false);
                select(Number(e.target.value));
              }}
            >
              <option value={0}>Choisir un projet</option>
              {list.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <label>
              <input
                disabled={!!busy}
                type="checkbox"
                checked={semantic}
                onChange={(e) => {
                  reset();
                  toggle(e.target.checked);
                }}
              />{" "}
              Par sens · Ollama
            </label>
          </div>
          {loaded && !list.length && (
            <p>Crée d’abord un projet dans Projets.</p>
          )}
          <textarea
            aria-label="Question sur le projet"
            rows={3}
            disabled={!!busy}
            value={question}
            onChange={(e) => {
              reset();
              edit(e.target.value);
            }}
          />
          <div className="recRow">
            <small>
              {semantic
                ? "La question et jusqu’à 48 extraits seront transmis à embeddinggemma sur 127.0.0.1."
                : "Recherche locale · uniquement les éléments de ce projet"}
            </small>
            <button
              className="accent"
              disabled={
                !id || !!busy || !question.trim() || question.length > 1000
              }
              onClick={find}
            >
              Rechercher
            </button>
          </div>
          {question.length > 1000 && (
            <p>Limite la question à 1 000 caractères.</p>
          )}
          {results && (
            <>
              <div className="recRow">
                <b>{selected.length} / 8 sources choisies</b>
                <button onClick={() => check([])}>Tout retirer</button>
                <button
                  className="accent"
                  disabled={!selected.length}
                  onClick={() => {
                    confirm(true);
                    ref.current?.scrollTo(0, 0);
                  }}
                >
                  Vérifier avant envoi
                </button>
              </div>
              {results.limited && (
                <small>
                  Résultats partiels · recherche limitée aux premiers extraits
                  et aux 16 meilleures correspondances.
                </small>
              )}
              {results.items.map((i) => (
                <label className="recItem" key={i.key}>
                  <input
                    type="checkbox"
                    checked={checked.includes(i.key)}
                    disabled={checked.length >= 8 && !checked.includes(i.key)}
                    onChange={(e) =>
                      check(
                        e.target.checked
                          ? [...checked, i.key]
                          : checked.filter((k) => k !== i.key),
                      )
                    }
                  />
                  <span>
                    <small>{labels[i.key.split("-")[0]]}</small> {i.title}
                    <span className="recBody">{i.body}</span>
                  </span>
                </label>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          <div className="recRow">
            <button
              disabled={!!busy}
              onClick={() => {
                confirm(false);
                reply("");
                warn("");
              }}
            >
              Modifier les sources
            </button>
            {busy ? (
              <button onClick={() => void invoke("stop")}>Arrêter</button>
            ) : (
              <button
                className="accent"
                disabled={!ready || !!answer}
                onClick={ask}
              >
                Envoyer à {name}
              </button>
            )}
          </div>
          <p>
            {model} ·{" "}
            {provider === "ollama"
              ? "Ollama local"
              : provider === "compatible" ? "Serveur " + endpoint : "Service cloud · frais possibles"}{" "}
            · Question et extraits cochés uniquement. Réponse temporaire, hors
            historique.
          </p>
          {!ready && <p>Vérifie le fournisseur dans Chat IA avant l’envoi.</p>}
          <h3>{question}</h3>
          {answer && <article className="recAnswer">{answer}</article>}
          {selected.map((i, n) => (
            <div className="recSource" key={i.key}>
              <b>
                [{n + 1}] {i.title}
              </b>
              <div className="recBody">{i.body}</div>
            </div>
          ))}
        </>
      )}
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
