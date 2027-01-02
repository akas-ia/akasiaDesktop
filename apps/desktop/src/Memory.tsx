import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import "./memory.css";

const empty = { title: "", body: "", tags: "", pinned: false, source: "Note" };
type Draft = typeof empty;
export type Note = Draft & { id: number; revision: number; updated: number };
export const refOf = ({ id, revision }: Note) => ({ id, revision });
export function capture(body: string, source: string) {
  return invoke<Note>("note_save", { target: null, draft: { ...empty, body, source } });
}

const date = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const native = isTauri();

export default function Memory({ visible, version, attach, changed, target }: {
  target:{id:number}|null;
  visible: boolean;
  version: number;
  attach: (note: Note) => void;
  changed: (id: number) => void;
}) {
  const [query, search] = useState("");
  const [pinned, filter] = useState(false);
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listError, listWarn] = useState("");
  const [error, warn] = useState("");
  const [saved, select] = useState<Note | null>(null);
  const [draft, write] = useState<Draft>(empty);
  const [confirm, ask] = useState<"delete" | number | null>(null);
  const [status, report] = useState("");
  const title = useRef<HTMLInputElement>(null);
  const initial = saved || empty;
  const dirty = Object.keys(empty).some(k => draft[k as keyof Draft] !== initial[k as keyof Draft]);

  useEffect(() => {
    if (!native || !visible) return;
    let live = true;
    setLoading(true);
    listWarn("");
    const timer = setTimeout(() => {
      invoke<Note[]>("note_list", { query, pinned, offset })
        .then(result => {
          if (!live) return;
          if (!result.length && offset) setOffset(0);
          setRows(result);
        })
        .catch(e => { if (live) { setRows([]); listWarn(String(e)); } })
        .finally(() => { if (live) setLoading(false); });
    }, 130);
    return () => { live = false; clearTimeout(timer); };
  }, [visible, query, pinned, offset, version]);

  function reset(note: Note | null) {
    select(note);
    write(note || empty);
    report("");
    warn("");
    ask(null);
  }
  function change(update: Partial<Draft>) {
    write({ ...draft, ...update });
    ask(null);
    report("");
  }
  async function open(id: number, discard = false) {
    if (busy) return;
    if (dirty && !discard) { ask(id); return; }
    if (!id) { reset(null); title.current?.focus(); return; }
    setBusy(true);
    try { reset(await invoke<Note>("note_get", { id })); }
    catch (e) { warn(String(e)); }
    finally { setBusy(false); }
  }
  useEffect(()=>{ if(target)void open(target.id) },[target]);
  async function save() {
    if (busy || !dirty || !draft.body.trim()) return;
    setBusy(true);
    try {
      const note = await invoke<Note>("note_save", { target: saved ? refOf(saved) : null, draft });
      reset(note);
      search(""); filter(false); setOffset(0);
      changed(note.id);
      report("Enregistrée sur cet appareil");
    } catch (e) { warn(String(e)); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!saved || busy || confirm !== "delete") return;
    setBusy(true);
    try {
      await invoke("note_delete", { target: refOf(saved) });
      changed(saved.id);
      reset(null);
      report("Note supprimée");
    } catch (e) { warn(String(e)); }
    finally { setBusy(false); }
  }
  if (!native) return <p>Ouvre Akasia Desktop pour accéder à la mémoire de cet appareil.</p>;
  return (
    <section className="memory" aria-label="Mémoire personnelle">
      <aside>
        <div className="noteTools">
          <button className="primary" disabled={busy} onClick={() => open(0)}>+ Nouvelle note</button>
          <button disabled={busy} aria-label="Actualiser les notes" title="Actualiser les notes"
            onClick={() => changed(0)}>↻</button>
        </div>
        <input type="search" aria-label="Rechercher dans les notes" placeholder="Rechercher…" maxLength={200}
          value={query} onChange={e => {search(e.target.value); setOffset(0);}} />
        <label><input type="checkbox" checked={pinned}
          onChange={e => {filter(e.target.checked);setOffset(0);}} /> Épinglées uniquement</label>
        <div className="noteList" aria-busy={loading}>
          {listError ? <small role="alert" className="error">{listError}</small> :
            !rows.length && !loading && <p>{query || pinned ? "Aucune note trouvée." : "Tes notes apparaîtront ici."}</p>}
          {rows.slice(0,30).map(n => (
            <button key={n.id} aria-pressed={saved?.id === n.id} disabled={busy} onClick={() => open(n.id)}>
              <span>{n.pinned && "★ "}{n.title}</span>
              <small>{n.body}</small>
              <small>{n.tags || n.source}</small>
            </button>
          ))}
        </div>
        {(offset > 0 || rows.length > 30) && <div className="noteTools">
          <button disabled={!offset || loading} onClick={() => setOffset(offset-30)}>Précédent</button>
          <button disabled={rows.length <= 30 || loading} onClick={() => setOffset(offset+30)}>Suivant</button>
        </div>}
      </aside>
      <div className="editor" onKeyDown={e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void save(); }
      }}>
        <div className="noteTools">
          <small>{saved ? saved.source + " · " + date.format(saved.updated*1000) : "Nouvelle note"}</small>
          <label><input type="checkbox" checked={draft.pinned} disabled={busy}
            onChange={e => change({pinned:e.target.checked})} /> Épingler</label>
        </div>
        <input ref={title} className="noteTitle" aria-label="Titre de la note" placeholder="Titre facultatif"
          value={draft.title} maxLength={120} disabled={busy} onChange={e => change({title:e.target.value})} />
        <textarea aria-label="Contenu de la note" placeholder="Une idée, une décision, un détail à retenir…"
          value={draft.body} maxLength={32000} disabled={busy} onChange={e => change({body:e.target.value})} />
        <input aria-label="Étiquettes" placeholder="Étiquettes, séparées par des virgules" maxLength={200}
          value={draft.tags} disabled={busy} onChange={e => change({tags:e.target.value})} />
        <small role="status">{dirty ? "Modifications non enregistrées" : status || "Stockage local · Les notes restent ici sauf si tu les joins au chat."}</small>
        {error && <small className="error" role="alert">{error}</small>}
        {confirm !== null ? <div className="noteTools decision">
          <span>{confirm === "delete" ? "Supprimer définitivement cette note ?" : "Abandonner les modifications ?"}</span>
          <button disabled={busy} className="danger" onClick={() => confirm === "delete" ? remove() : open(confirm,true)}>
            {confirm === "delete" ? "Confirmer la suppression" : "Abandonner"}</button>
          <button disabled={busy} onClick={() => ask(null)}>Annuler</button>
        </div> : <div className="noteTools actions">
          <button className="primary" disabled={busy || !dirty || !draft.body.trim()} onClick={save}>Enregistrer</button>
          {saved && <>
            <button disabled={busy || dirty} onClick={() => attach(saved)}>Joindre au chat</button>
            <button className="danger" disabled={busy} onClick={() => ask("delete")}>Supprimer</button>
          </>}
        </div>}
      </div>
    </section>
  );
}
