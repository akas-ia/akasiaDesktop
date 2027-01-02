import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import "./documents.css";

type FileInfo = { id: number; name: string; path: string; total: number; updated: number };
export type Source = { doc: number; name: string; part: number; page: number };
type Hit = Source & { body: string };
type Report = { imported: number; issues: string[] };
export const keyFor = ({doc, part}: Source) => ({doc, part});
const same = (a: Source, b: Source) => a.doc === b.doc && a.part === b.part;
const location = (s: Source) => s.name + (s.page ? " · p. " + s.page : "") + " · extrait " + s.part;

function Passage({source, number}: {source: Source; number: number}) {
  const [text, show] = useState("");
  return <details onToggle={async e => {
    const el = e.currentTarget;
    if (!el.open) { show(""); return; }
    try {
      const hit = await invoke<Hit>("document_passage", {key:keyFor(source)});
      if (el.open) show(hit.body);
    } catch (e) { if (el.open) show(String(e)); }
  }}>
    <summary>[{number}] {location(source)}</summary>
    <div>{text || "Chargement…"}</div>
  </details>;
}

export function References({sources}: {sources: Source[]}) {
  return <div className="references">{sources.map((s,i) =>
    <Passage key={s.doc+"-"+s.part} number={i+1} source={s} />)}</div>;
}

export default function Documents({visible, join, changed}: {
  visible: boolean;
  join: (query:string, hits:Source[])=>void;
  changed: (ids:number[])=>void;
}) {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [doc, scope] = useState<number|null>(null);
  const [query, type] = useState("");
  const [searched, setSearched] = useState("");
  const [hits, results] = useState<Hit[]>([]);
  const [selected, choose] = useState<Source[]>([]);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, warn] = useState("");
  const [report, reportImport] = useState<Report|null>(null);
  const [confirm, ask] = useState(false);
  const [ready, loaded] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const current = files.find(f => f.id === doc);
  const native = isTauri();

  async function refresh() {
    const all = await invoke<FileInfo[]>("document_list");
    setFiles(all);
    loaded(true);
    changed(all.map(f=>f.id));
  }
  useEffect(() => {
    if (native && visible && !ready) refresh().catch(e=>warn(String(e)));
  },[visible,ready]);

  function clear() {
    choose([]); results([]); setOffset(0); setSearched(""); ask(false); warn("");
  }
  async function update(kind:"files"|"folder"|"remove") {
    if (busy) return;
    setBusy(kind==="remove" ? "Suppression…" : "Import en cours…");
    warn(""); reportImport(null); ask(false);
    try {
      if (kind==="remove") {
        await invoke("document_remove", {doc, all:doc===null});
      } else {
        const summary=await invoke<Report|null>("document_import",{folder:kind==="folder"});
        if (!summary) return;
        reportImport(summary);
      }
      clear(); scope(null);
      await refresh();
    } catch(e) { warn(String(e)); }
    finally { setBusy(""); }
  }
  async function search(target:number|null, question:string, start=0, paginate=false) {
    if (busy) return;
    setBusy("Recherche…"); warn(""); ask(false); reportImport(null);
    if (!paginate) choose([]);
    results([]); scope(target); setOffset(start); setSearched(question);
    try {
      const found=await invoke<Hit[]>("document_search",{doc:target,query:question,offset:start});
      results(found);
      if (!paginate && question) choose(found.slice(0,3));
      if (area.current) area.current.scrollTop=0;
    } catch(e) { warn(String(e)); }
    finally { setBusy(""); }
  }
  if (!native) return <p>Ouvre Akasia Desktop pour indexer tes documents.</p>;
  return <section className="documents" aria-label="Documents locaux">
    <aside>
      <div className="docRow">
        <button className="positive" disabled={!!busy} onClick={()=>update("files")}>+ Fichiers</button>
        <button disabled={!!busy} title="Inclure les sous-dossiers" onClick={()=>update("folder")}>+ Dossier</button>
      </div>
      <div className="catalog">
        <button disabled={!!busy} aria-pressed={doc===null} onClick={()=>{scope(null); clear(); reportImport(null);}}>
          Tous les documents ({files.length})
        </button>
        {files.map(f=><button key={f.id} title={f.path} disabled={!!busy}
          aria-pressed={doc===f.id} onClick={()=>{type(""); search(f.id,"");}}>
          <span>{f.name}</span>
          <small>{f.total} extrait{f.total>1?"s":""} · {new Date(f.updated*1000).toLocaleDateString("fr-FR")}</small>
        </button>)}
      </div>
      {files.length>0 && <button className="removeDoc" disabled={!!busy} onClick={()=>ask(true)}>
        {current ? "Retirer de l’index" : "Vider l’index"}</button>}
    </aside>
    <div className="docContent">
      <form onSubmit={e=>{e.preventDefault();search(doc,query.trim());}}>
        <input type="search" aria-label="Question sur les documents" disabled={!!busy} maxLength={1000}
          placeholder="Question ou mots-clés…" value={query} onChange={e=>{type(e.target.value);clear();}}/>
        <button disabled={!!busy || !files.length || !query.trim()}>Rechercher</button>
      </form>
      {current && <small className="docPath" title={current.path}>{current.path}</small>}
      {confirm && <div className="docConfirm">
        <span>{current ? "Retirer « "+current.name+" » de l’index ?" : "Vider tout l’index documentaire ?"} Les fichiers originaux seront conservés.</span>
        <div className="docRow"><button className="removeDoc" onClick={()=>update("remove")}>Confirmer</button>
        <button onClick={()=>ask(false)}>Annuler</button></div>
      </div>}
      {busy && <small role="status">{busy}</small>}
      {error && <div role="alert" className="error">{error}</div>}
      {report && <div className="docReport" role="status">
        {report.imported} fichier{report.imported===1?"":"s"} indexé{report.imported===1?"":"s"}.
        {!!report.issues.length && <details><summary>Détails de l’import ({report.issues.length})</summary>
          {report.issues.map((s,i)=><div key={i}>{s}</div>)}</details>}
      </div>}
      <div ref={area} className="passages">
        {!hits.length && !busy && !error && <div className="docIntro">
          <h2>{searched ? "Aucun passage trouvé" : files.length ? "Interroge tes documents" : "Ajoute tes premiers documents"}</h2>
          <p>{searched ? "Essaie un mot du document ou élargis la recherche à tous les fichiers." :
            files.length ? "Pose une question pour retrouver les extraits pertinents ou ouvre un fichier pour le parcourir." :
            "Choisis des fichiers ou un dossier avec ses sous-dossiers. Akasia conserve le texte sur cet appareil."}</p>
          {!searched && <small>PDF avec texte · DOCX · TXT · Markdown · CSV</small>}
        </div>}
        {hits.slice(0,10).map(h=>{
          const checked=selected.some(s=>same(s,h));
          return <article key={h.doc+"-"+h.part} className={checked?"picked":""}>
            <label><input type="checkbox" checked={checked} disabled={!checked && selected.length>=5}
              onChange={()=>choose(checked?selected.filter(s=>!same(s,h)):[...selected,h])}/>
              {location(h)}</label>
            <div>{h.body}</div>
          </article>;
        })}
      </div>
      {(!!offset || hits.length>10) && <div className="docRow paging">
        <button disabled={!!busy || !offset} onClick={()=>search(doc,searched,offset-10,true)}>Précédents</button>
        <small>Page {offset/10+1}</small>
        <button disabled={!!busy || hits.length<=10} onClick={()=>search(doc,searched,offset+10,true)}>Suivants</button>
      </div>}
      {!!hits.length && <div className="docRow sending">
        <small>{selected.length}/5 sélectionnés</small>
        <button disabled={!selected.length} onClick={()=>choose([])}>Effacer la sélection</button>
        <button className="positive" disabled={!selected.length || !!busy} onClick={()=>{
          join(searched,selected.map(({doc,part,name,page})=>({doc,part,name,page}))); choose([]);
        }}>Préparer le chat</button>
      </div>}
    </div>
  </section>;
}
