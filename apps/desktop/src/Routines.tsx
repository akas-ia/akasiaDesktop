import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./routines.css";

type Report = { stamp: string; body: string; unread: boolean };
type Plan = { enabled: boolean; time: string; day: number; reports: Report[] };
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
        if (active) set((prev) => (prev ? { ...prev, reports: p.reports } : p));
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
              registry([]);
              choose("");
              edit("{}");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Bilan" && plan && (
        <>
          <div className="rCard">
            <div className="rRow">
              <h3>Bilan des projets</h3>
              <button
                disabled={busy}
                onClick={() =>
                  perform(async () =>
                    show(
                      await invoke<string>("routine_action", {
                        action: { op: "preview" },
                      }),
                    ),
                  )
                }
              >
                Voir le bilan
              </button>
            </div>
            <p>
              Progression, retards, échéances du jour et documents indexés
              depuis 7 jours.
            </p>
            <div className="rRow">
              <label>
                <input
                  type="checkbox"
                  checked={plan.enabled}
                  disabled={busy}
                  onChange={(e) => set({ ...plan, enabled: e.target.checked })}
                />{" "}
                Activer
              </label>
              <select
                aria-label="Fréquence"
                disabled={busy}
                value={plan.day}
                onChange={(e) => set({ ...plan, day: Number(e.target.value) })}
              >
                <option value={-1}>Tous les jours</option>
                {days.map((d, i) => (
                  <option value={i} key={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                aria-label="Heure locale"
                disabled={busy}
                type="time"
                value={plan.time}
                onChange={(e) => set({ ...plan, time: e.target.value })}
              />
              <button
                className="primary"
                disabled={busy || !plan.time}
                onClick={() =>
                  perform(async () => {
                    set(
                      await local("schedule", {
                        day: plan.day,
                        time: plan.time,
                        enabled: plan.enabled,
                      }),
                    );
                    tell(
                      plan.enabled
                        ? "Planification enregistrée."
                        : "Planification désactivée.",
                    );
                  })
                }
              >
                Enregistrer
              </button>
            </div>
            <p>
              Heure locale · Le robot doit rester lancé. Un point apparaît
              lorsqu’un bilan est prêt.
            </p>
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
            Les 10 derniers bilans restent en clair, même après suppression des
            éléments cités.
          </p>
          {plan.reports.map((r) => (
            <details key={r.stamp}>
              <summary>
                {r.unread ? "● Nouveau · " : ""}
                {r.stamp}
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
            peut modifier un service externe. Les adresses ne sont pas
            enregistrées.
          </p>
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
                registry([]);
                choose("");
                display("");
                tell("");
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
