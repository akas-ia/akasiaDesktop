import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./routines.css";
import {profiles,saveProfiles,newProfileId} from "./services/profiles";

type Report = { id?:number; routineId?:number; name?:string; stamp: string; body: string; unread: boolean };
type Routine = {id:number;name:string;enabled:boolean;time:string;day:number};
type Plan = { enabled: boolean; time: string; day: number; reports: Report[]; routines?:Routine[] };
const mcpKey="akasia.mcp.profiles";
type Tool = { name: string; description?: string; inputSchema: unknown };
const days = [
  "Dimanche",
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
];
const local = (op: string, fields = {}) =>
  invoke<Plan>("routine_action", { action: { op, ...fields } });
export default function Routines({
  unread,
  refresh,
}: {
  unread: boolean;
  refresh: () => void;
}) {
  const [plan, set] = useState<Plan>();
  const [selected, setSelected]=useState(1);
  const [draft,setDraft]=useState<Routine>();
  const [servers,setServers]=useState(()=>profiles(mcpKey));
  const [serverId,setServerId]=useState("");
  const [serverName,setServerName]=useState("");
  const [preview, show] = useState("");
  const [busy, wait] = useState(false);
  const [message, tell] = useState("");
  const [clear, confirmClear] = useState(false);
  const [tab, select] = useState("Bilan");
  const [url, address] = useState("");
  const [json, edit] = useState("{}");
  const [tools, registry] = useState<Tool[]>([]);
  const [name, choose] = useState("");
  const [result, display] = useState("");
  const tool = tools.find((t) => t.name === name);
  useEffect(() => {
    let active = true;
    local("state")
      .then((p) => {
        if (active) {
          set(p);
          setDraft(prev=>prev || p.routines?.[0] || {id:1,name:"Bilan des projets",day:p.day,time:p.time,enabled:p.enabled});
        }
      })
      .catch((e) => tell(String(e)));
    return () => {
      active = false;
    };
  }, [unread]);
  async function perform(task: () => Promise<void>) {
    wait(true);
    tell("");
    display("");
    try {
      await task();
    } catch (e) {
      tell(String(e));
    } finally {
      wait(false);
    }
  }
  const plans=plan?.routines || (plan?[{id:1,name:"Bilan des projets",day:plan.day,time:plan.time,enabled:plan.enabled}]:[]);
  function pick(id:number) {
    setSelected(id);setDraft(id===0?{id:0,name:"",day:-1,time:"09:00",enabled:true}:plans.find(p=>p.id===id));show("");tell("");
  }
  function resetMcp() {registry([]);choose("");edit("{}");display("");tell("");}
  function pickMcp(id:string) {
    const row=servers.find(p=>p.id===id);
    setServerId(id);setServerName(row?.name||"");address(row?.url||"");resetMcp();
  }
  function storeMcp() {
    try {
      const parsed=new URL(url.trim());
      if(parsed.username||parsed.password||parsed.search||parsed.hash||!(parsed.protocol==="https:"||(parsed.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(parsed.hostname))))throw Error();
      if(!serverName.trim())throw Error();
      const id=serverId||newProfileId(),row={id,name:serverName.trim(),url:parsed.href};
      const next=[...servers.filter(p=>p.id!==id),row];
      saveProfiles(mcpKey,next);setServers(next);setServerId(id);address(row.url);resetMcp();tell("Serveur MCP enregistré.");
    } catch {tell("Nom et URL HTTPS ou HTTP local requis, sans identifiants, paramètres ni fragment.");}
  }
  function external(op: string) {
    void perform(async () => {
      let action: unknown = { op };
      if (op !== "list") {
        let data;
        try {
          data = JSON.parse(json);
        } catch {
          throw Error("Vérifie la syntaxe JSON.");
        }
        action =
          op === "call" ? { op, name, arguments: data } : { op, payload: data };
      }
      const response = await invoke<any>("external_action", { url, action });
      if (op === "list") {
        if (!Array.isArray(response?.tools))
          throw Error("Catalogue MCP invalide.");
        const available: Tool[] = response.tools.filter(
          (t: any) =>
            typeof t?.name === "string" &&
            /^[a-zA-Z0-9_.-]{1,128}$/.test(t.name),
        );
        registry(available);
        choose(available[0]?.name || "");
        tell(
          available.length +
            " outil(s) disponible(s)" +
            (response.nextCursor ? " · première page" : ""),
        );
      } else {
        display(JSON.stringify(response, null, 2));
        tell(
          response?.isError
            ? "L’outil a signalé une erreur."
            : "Réponse reçue.",
        );
      }
    });
  }
  return (
    <section className="routines">
      <div className="rRow">
        <h2>Automatisations</h2>
        {["Bilan", "n8n", "MCP"].map((t) => (
          <button
            key={t}
            disabled={busy}
            aria-pressed={tab === t}
            onClick={() => {
              if (tab === t) return;
              select(t);
              tell("");
              display("");
              address("");
              setServerId("");setServerName("");
              registry([]);
              choose("");
              edit("{}");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Bilan" && plan && draft && (
        <>
          <div className="rCard">
            <div className="rRow">
              <h3>Mes routines</h3>
              <button disabled={busy||plans.length>=50} onClick={()=>pick(0)}>+ Routine</button>
            </div>
            <div className="rRow">
              <select aria-label="Routine" disabled={busy} value={selected} onChange={e=>pick(Number(e.target.value))}>
                {plans.map(p=><option key={p.id} value={p.id}>{p.name} · {p.enabled?"Active":"Inactive"}</option>)}
                {selected===0&&<option value={0}>Nouvelle routine</option>}
              </select>
              {draft.id!==1 && <input aria-label="Nom de routine" placeholder="Nom de la routine" value={draft.name} maxLength={80} disabled={busy} onChange={e=>setDraft({...draft,name:e.target.value})}/>}
            </div>
            <p>Bilan local : progression, retards, échéances du jour et documents indexés depuis 7 jours.</p>
            <div className="rRow">
              <label><input type="checkbox" checked={draft.enabled} disabled={busy} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Activer</label>
              <select aria-label="Fréquence" disabled={busy} value={draft.day} onChange={e=>setDraft({...draft,day:Number(e.target.value)})}>
                <option value={-1}>Tous les jours</option>
                {days.map((d,i)=><option value={i} key={d}>{d}</option>)}
              </select>
              <input aria-label="Heure locale" disabled={busy} type="time" value={draft.time} onChange={e=>setDraft({...draft,time:e.target.value})}/>
              <button className="primary" disabled={busy||!draft.time||!draft.name.trim()} onClick={()=>perform(async()=>{
                const next=await local(draft.id===0?"create":"update",draft);
                set(next);
                const row=draft.id===0?next.routines?.at(-1):next.routines?.find(p=>p.id===draft.id);
                if(row){setDraft(row);setSelected(row.id);}
                tell("Routine enregistrée.");refresh();
              })}>Enregistrer</button>
            </div>
            <div className="rRow">
              <button disabled={busy} onClick={()=>perform(async()=>show(await invoke<string>("routine_action",{action:{op:"preview"}})))}>Voir le bilan</button>
              <button disabled={busy||draft.id===0} onClick={()=>perform(async()=>{set(await local("run_now",{id:draft.id}));refresh();tell("Bilan enregistré.");})}>Exécuter maintenant</button>
              {draft.id>1&&<button disabled={busy} onClick={()=>{if(window.confirm("Supprimer cette routine ? Les bilans déjà générés seront conservés."))void perform(async()=>{const next=await local("delete",{id:draft.id});set(next);setSelected(1);setDraft(next.routines?.[0]);refresh();tell("Routine supprimée.");});}}>Supprimer</button>}
            </div>
            <p>Heure locale · Le robot doit rester lancé. Chaque routine s’exécute indépendamment et génère un bilan local, sans action externe.</p>
          </div>
          {preview && (
            <div className="rCard">
              <div className="rRow">
                <h3>Aperçu local</h3>
                <button onClick={() => show("")}>Fermer</button>
              </div>
              <pre>{preview}</pre>
            </div>
          )}
          <div className="rRow">
            <h3>Historique local</h3>
            {plan.reports.some((r) => r.unread) && (
              <button
                disabled={busy}
                onClick={() =>
                  perform(async () => {
                    await local("seen");
                    set({
                      ...plan,
                      reports: plan.reports.map((r) => ({
                        ...r,
                        unread: false,
                      })),
                    });
                    refresh();
                  })
                }
              >
                Tout marquer comme lu
              </button>
            )}
            {!!plan.reports.length && (
              <button
                disabled={busy}
                onClick={() =>
                  clear
                    ? perform(async () => {
                        await local("clear");
                        set({ ...plan, reports: [] });
                        confirmClear(false);
                        refresh();
                      })
                    : confirmClear(true)
                }
              >
                {clear ? "Confirmer la suppression" : "Effacer"}
              </button>
            )}
            {clear && (
              <button onClick={() => confirmClear(false)}>Annuler</button>
            )}
          </div>
          <p>
            Les 10 derniers bilans initiaux et 100 bilans supplémentaires restent en clair, même après suppression des
            éléments cités.
          </p>
          {plan.reports.map((r) => (
            <details key={(r.routineId||1)+":"+(r.id||r.stamp)}>
              <summary>
                {r.unread ? "● Nouveau · " : ""}
                {r.name||"Bilan des projets"} · {r.stamp}
              </summary>
              <pre>{r.body}</pre>
            </details>
          ))}
        </>
      )}
      {tab !== "Bilan" && (
        <div className="rCard">
          <h3>
            {tab === "MCP"
              ? "Serveur MCP · HTTP"
              : "Déclencher un workflow n8n"}
          </h3>
          <p>
            Vérifie la destination et les données avant de confirmer. Une action
            peut modifier un service externe. Les profils MCP sont enregistrés localement, sans secret. Les adresses n8n ne sont pas enregistrées.
          </p>
          {tab==="MCP"&&<>
            <div className="rRow">
              <select aria-label="Serveur MCP" value={serverId} disabled={busy} onChange={e=>pickMcp(e.target.value)}>
                <option value="">Nouveau serveur / connexion ponctuelle</option>
                {servers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <button disabled={busy} onClick={()=>pickMcp("")}>+ Serveur</button>
            </div>
            <div className="rRow">
              <input aria-label="Nom du serveur MCP" maxLength={80} value={serverName} placeholder="Nom du serveur" disabled={busy} onChange={e=>setServerName(e.target.value)}/>
              <button disabled={busy||!url||!serverName.trim()||(!serverId&&servers.length>=30)} onClick={storeMcp}>Enregistrer le serveur</button>
              {serverId&&<button disabled={busy} onClick={()=>{if(window.confirm("Supprimer ce profil MCP ?")){const rows=servers.filter(p=>p.id!==serverId);saveProfiles(mcpKey,rows);setServers(rows);pickMcp("");}}}>Supprimer</button>}
            </div>
          </>}
          <div className="rRow">
            <input
              aria-label="Adresse"
              type="url"
              disabled={busy}
              placeholder={
                tab === "MCP" ? "https://…/mcp" : "https://…/webhook/…"
              }
              value={url}
              onChange={(e) => {
                address(e.target.value);
                resetMcp();
              }}
            />
            {tab === "MCP" && (
              <button disabled={busy || !url} onClick={() => external("list")}>
                Découvrir
              </button>
            )}
          </div>
          {!!tools.length && (
            <>
              <select
                aria-label="Outil MCP"
                disabled={busy}
                value={name}
                onChange={(e) => {
                  choose(e.target.value);
                  edit("{}");
                  display("");
                  tell("");
                }}
              >
                {tools.map((t) => (
                  <option key={t.name}>{t.name}</option>
                ))}
              </select>
              <p>
                {typeof tool?.description === "string" ? tool.description : ""}
              </p>
              <details>
                <summary>Schéma des paramètres</summary>
                <pre>{JSON.stringify(tool?.inputSchema, null, 2)}</pre>
              </details>
            </>
          )}
          {(tab === "n8n" || tool) && (
            <>
              <p>Données à transmettre · JSON</p>
              <textarea
                disabled={busy}
                aria-label="Données JSON"
                rows={6}
                value={json}
                onChange={(e) => {
                  edit(e.target.value);
                  display("");
                  tell("");
                }}
              />
              <div className="rRow">
                {tab === "n8n" && preview && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      edit(JSON.stringify({ bilan: preview }, null, 2))
                    }
                  >
                    Insérer le bilan affiché
                  </button>
                )}
                <button
                  className="primary"
                  disabled={busy || !url}
                  onClick={() => external(tab === "n8n" ? "webhook" : "call")}
                >
                  {tab === "n8n" ? "Déclencher le webhook" : "Exécuter l’outil"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <div role="status">{busy ? "Opération en cours…" : message}</div>
      {result && <pre>{result}</pre>}
    </section>
  );
}
