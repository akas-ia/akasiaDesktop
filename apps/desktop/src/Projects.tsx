import {useEffect, useState} from "react";
import {invoke,isTauri} from "@tauri-apps/api/core";
import "./projects.css";

type Project={id:number;name:string;done:number;total:number};
type Task={id?:number;title:string;due:string;status:string};
type Item={id:number;title:string;detail:string;linked:boolean};
const tabs={tasks:"Tâches",note:"Notes",doc:"Documents",turn:"Échanges"};
type Kind=keyof typeof tabs;
const states={todo:"À faire",doing:"En cours",done:"Terminée"};
const blank:Task={title:"",status:"todo",due:""};
const call=<T,>(action:object)=>invoke<T>("project_action",{action});
function today(){
  const d=new Date();
  return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

export default function Projects({visible,recall,target}:{target:{id:number,kind?:string}|null,visible:boolean,recall:(id:number)=>void}){
  const [projects,list]=useState<Project[]>([]);
  const [id,select]=useState(0);
  const current=projects.find(p=>p.id===id);
  const [mode,setMode]=useState("");
  const [name,rename]=useState("");
  const [kind,tab]=useState<Kind>("tasks");
  const [revision,reload]=useState(0);
  const [tasks,setTasks]=useState<Task[]>([]);
  const [task,edit]=useState(blank);
  const [filter,setFilter]=useState("all");
  const [items,setItems]=useState<Item[]>([]);
  const [linked,only]=useState(true);
  const [query,search]=useState("");
  const [offset,page]=useState(0);
  const [preview,show]=useState<{item:Item;body:string;part:number;total:number}|null>(null);
  const [error,warn]=useState("");
  const [busy,lock]=useState(false);
  const [loading,wait]=useState(false);
  const [day,date]=useState(today);
  const native=isTauri();

  useEffect(()=>{
    if(!visible||!native)return;
    let live=true;
    date(today());
    const clock=setInterval(()=>date(today()),30000);
    call<Project[]>({op:"list"}).then(rows=>{
      if(!live)return;
      list(rows);
      select(prev=>rows.some(p=>p.id===prev)?prev:rows[0]?.id||0);
    }).catch(e=>{if(live)warn(String(e))});
    return ()=>{live=false;clearInterval(clock)};
  },[visible,revision,native]);

  useEffect(()=>{
    if(!visible||!id)return;
    let live=true;
    wait(true);setItems([]);setTasks([]);show(null);
    const timer=setTimeout(async()=>{
      try{
        if(kind==="tasks"){
          const rows=await call<Task[]>({op:"tasks",project:id});
          if(live)setTasks(rows);
        }else{
          const rows=await call<Item[]>({op:"resources",project:id,kind,linked,query,offset});
          if(live){
            if(!rows.length&&offset)page(0);
            setItems(rows);
          }
        }
      }catch(e){if(live)warn(String(e))}
      finally{if(live)wait(false)}
    },query?140:0);
    return ()=>{live=false;clearTimeout(timer)};
  },[visible,id,kind,linked,query,offset,revision]);

  function open(next:number,k:Kind="tasks"){
    select(next);tab(k);edit(blank);setMode("");search("");page(0);only(true);
    setFilter("all");show(null);warn("");setItems([]);setTasks([]);
  }
  useEffect(()=>{
    if(target)open(target.id,target.kind==="turn"||target.kind==="doc"?target.kind:"tasks");
  },[target]);
  async function mutate(action:object,after?:(result:number)=>void){
    if(busy)return;
    lock(true);warn("");
    try{
      const result=await call<number>(action);
      after?.(result);setMode("");reload(n=>n+1);
    }catch(e){warn(String(e))}
    finally{lock(false)}
  }
  async function read(item:Item,part=1){
    lock(true);warn("");
    try{
      if(kind==="doc"){
        const doc=(await invoke<{id:number;total:number}[]>("document_list")).find(f=>f.id===item.id);
        if(!doc)throw "Document retiré.";
        const hit=await invoke<{body:string}>("document_passage",{key:{doc:item.id,part}});
        show({item,part,body:hit.body,total:doc.total});
      }else{
        const body=await call<string>({op:"read",project:id,kind,id:item.id});
        show({item,body,part,total:1});
      }
    }catch(e){warn(String(e))}
    finally{lock(false)}
  }
  const late=(t:Task)=>t.status!=="done"&&!!t.due&&t.due<day;
  const priority=tasks.find(late)??tasks.find(t=>t.status!=="done"&&t.due===day)??tasks.find(t=>t.status==="doing")??tasks.find(t=>t.status==="todo"&&!t.due);
  const shown=tasks.filter(t=>filter==="all"||filter===t.status||(filter==="late"&&late(t))||(filter==="today"&&t.due===day&&t.status!=="done"));
  const save=(value:Task)=>mutate({op:"save_task",project:id,...value},()=>{edit(blank);setFilter("all")});
  if(!native)return <p>Les projets sont disponibles dans Akasia Desktop.</p>;
  return <section className="organizer" aria-label="Organisation personnelle">
    <aside>
      <button className="go" disabled={busy} onClick={()=>{rename("");setMode("create");warn("")}}>+ Nouveau projet</button>
      <div className="projectList">{projects.map(p=>
        <button key={p.id} disabled={busy} aria-pressed={p.id===id} onClick={()=>open(p.id)}>
          <span>{p.name}</span>
          <small>{p.total?p.done+" / "+p.total+" terminées":"Aucune tâche"}</small>
          {!!p.total&&<progress value={p.done} max={p.total} aria-label={"Avancement de "+p.name}/>}
        </button>)}</div>
    </aside>
    <div className="projectMain">
      {error&&<div role="alert" className="error">{error}</div>}
      {mode==="create"||mode==="rename"?<form onSubmit={e=>{
        e.preventDefault();
        void mutate({op:mode,id,name},result=>{if(mode==="create")open(result)});
      }}>
        <input aria-label="Nom du projet" placeholder="Nom du projet" autoFocus maxLength={80} required value={name} onChange={e=>rename(e.target.value)}/>
        <button className="go" disabled={busy||!name.trim()}>{mode==="create"?"Créer":"Enregistrer"}</button>
        <button type="button" disabled={busy} onClick={()=>{setMode("");warn("")}}>Annuler</button>
      </form>:current?<div className="organizeRow">
        <h2>{current.name}</h2>
        <button className="go" disabled={busy} onClick={()=>recall(id)}>Interroger</button>
        <button disabled={busy} onClick={()=>{rename(current.name);setMode("rename")}}>Renommer</button>
        <button disabled={busy} className="danger" onClick={()=>setMode("delete")}>Supprimer</button>
      </div>:<p>Crée ton premier projet pour réunir tâches, notes, documents et échanges.</p>}
      {mode==="delete"&&<div className="deleteProject">Supprimer le projet et ses tâches ? Les contenus liés seront conservés.
        <button className="danger" disabled={busy} onClick={()=>mutate({op:"delete",id},()=>open(0))}>Confirmer</button>
        <button disabled={busy} onClick={()=>setMode("")}>Annuler</button>
      </div>}
      {current&&!mode&&<>
        <div className="organizeRow projectTabs">{(Object.keys(tabs) as Kind[]).map(k=><button key={k} disabled={busy} aria-pressed={kind===k} onClick={()=>{if(kind!==k)open(id,k)}}>{tabs[k]}</button>)}</div>
        {kind==="tasks"?<>
          <form onSubmit={e=>{e.preventDefault();save(task)}}>
            <input maxLength={240} placeholder="Nouvelle tâche" aria-label="Tâche" required value={task.title} onChange={e=>edit({...task,title:e.target.value})}/>
            <input type="date" aria-label="Échéance" value={task.due} max="9999-12-31" onChange={e=>edit({...task,due:e.target.value})}/>
            <button disabled={busy||!task.title.trim()} className="go">{task.id?"Enregistrer":"Ajouter"}</button>
            {task.id&&<button type="button" disabled={busy} onClick={()=>edit(blank)}>Annuler</button>}
          </form>
          <div className="organizeRow taskFilter">
            <select aria-label="Filtrer les tâches" value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="all">Toutes les tâches</option><option value="today">Aujourd’hui</option><option value="late">En retard</option>
              {Object.entries(states).map(([v,s])=><option key={v} value={v}>{s}</option>)}
            </select>
            <small>{tasks.filter(late).length} en retard</small>
          </div>
          {priority&&filter==="all"&&!task.id&&<button className="nextTask" title={priority.title} onClick={()=>edit(priority)}>{late(priority)?"Retard à traiter":priority.due===day?"Pour aujourd’hui":priority.status==="doing"?"À reprendre":"À planifier"} · {priority.title}</button>}
          <div className="organizeItems">
            {!shown.length&&!loading&&<p>{tasks.length?"Aucune tâche pour ce filtre.":"Ajoute une tâche, avec ou sans échéance."}</p>}
            {shown.map(t=><article key={t.id}>
              <div className="taskTitle"><span className={t.status==="done"?"completed":""}>{t.title}</span>
                {t.due&&<small className={late(t)?"danger":""}>{late(t)?"En retard · ":""}{t.due===day?"Aujourd’hui":t.due.split("-").reverse().join("/")}</small>}
              </div>
              <select aria-label={"Statut de "+t.title} value={t.status} disabled={busy||!!task.id||!!task.title||!!task.due} onChange={e=>save({...t,status:e.target.value})}>
                {Object.entries(states).map(([v,s])=><option key={v} value={v}>{s}</option>)}
              </select>
              <button disabled={busy} onClick={()=>edit(t)}>Modifier</button>
              <button disabled={busy} className="danger" aria-label={"Supprimer "+t.title} onClick={()=>setMode("task-"+t.id)}>×</button>
            </article>)}
          </div>
        </>:preview?<div className="organizeItems">
          <button onClick={()=>show(null)}>← Retour</button>
          <h3>{preview.item.title}</h3>
          {preview.total>1&&<div className="organizeRow">
            <button disabled={busy||preview.part===1} onClick={()=>read(preview.item,preview.part-1)}>Précédent</button>
            <small>Extrait {preview.part} / {preview.total}</small>
            <button disabled={busy||preview.part===preview.total} onClick={()=>read(preview.item,preview.part+1)}>Suivant</button>
          </div>}
          <div className="resourceBody">{preview.body}</div>
        </div>:<>
          <div className="organizeRow">
            <input type="search" maxLength={160} aria-label="Rechercher une ressource" placeholder="Rechercher…" value={query} onChange={e=>{search(e.target.value);page(0)}}/>
            <button className="go" disabled={busy} onClick={()=>{only(!linked);page(0);search("")}}>{linked?"+ Associer":"Voir les liens"}</button>
          </div>
          <div className="organizeItems">
            {!items.length&&!loading&&<p>{linked?"Aucun élément associé.":"Aucun élément disponible."}</p>}
            {items.slice(0,20).map(item=><article key={item.id}>
              <div className="taskTitle">{item.title}<small>{item.detail}</small></div>
              {item.linked&&<button disabled={busy} onClick={()=>read(item)}>Lire</button>}
              <button disabled={busy} onClick={()=>mutate({op:"link",project:id,kind,id:item.id,add:!item.linked})}>{item.linked?"Détacher":"Associer"}</button>
            </article>)}
          </div>
          {(offset>0||items.length>20)&&<div className="organizeRow">
            <button disabled={!offset} onClick={()=>page(offset-20)}>Précédent</button>
            <button disabled={items.length<=20} onClick={()=>page(offset+20)}>Suivant</button>
          </div>}
        </>}
      </>}
      {mode.startsWith("task-")&&<div className="deleteProject">
        Supprimer la tâche « {tasks.find(t=>t.id===Number(mode.slice(5)))?.title} » ?
        <button className="danger" disabled={busy} onClick={()=>mutate({op:"remove_task",project:id,id:Number(mode.slice(5))},()=>edit(blank))}>Confirmer</button>
        <button disabled={busy} onClick={()=>setMode("")}>Annuler</button>
      </div>}
    </div>
  </section>;
}
