import { useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";

export default function BackupSettings() {
  const [mode, choose] = useState("save");
  const [busy, wait] = useState(false);
  const [message, report] = useState("");
  const [error, fail] = useState("");
  const saving = mode === "save";
  async function submit(form: HTMLFormElement) {
    if (busy) return;
    const data = new FormData(form);
    const password = String(data.get("password") ?? "");
    report("");
    fail("");
    if (Array.from(password.trim()).length < 12)
      return fail("Choisis un mot de passe d’au moins 12 caractères.");
    if (saving && data.get("repeat") !== password)
      return fail("Les deux mots de passe diffèrent.");
    wait(true);
    form.reset();
    try {
      const result = await invoke<string | null>("backup_action", {op: mode, password});
      report(result ?? "Opération annulée.");
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="hcard backupCard" aria-label="Sauvegarde et restauration">
      <h3>Sauvegarde et restauration</h3>
      <p>Les archives chiffrées contiennent tes notes, projets, tâches, échanges IA, extraits de documents et bilans. Les fichiers d’origine, les clés API et les préférences restent sur cet appareil.</p>
      <p>La base locale reste en clair. Garde ton mot de passe en lieu sûr. Akasia ne peut pas le récupérer.</p>
      {isTauri() ? <>
        <select aria-label="Action de sauvegarde" disabled={busy} value={mode}
          onChange={e=>{ choose(e.target.value); report(""); fail(""); }}>
          <option value="save">Créer une sauvegarde</option>
          <option value="verify">Vérifier une archive sans restaurer</option>
          <option value="restore">Restaurer une archive</option>
        </select>
        {mode==="restore" && <p>Ferme les terminaux et enregistre ton travail. La restauration attend que tu aies fermé les terminaux et terminé les échanges IA. Après confirmation, Akasia sauvegardera les données actuelles avec le même mot de passe, les remplacera puis redémarrera.</p>}
        <form key={mode} onSubmit={e=>{e.preventDefault(); void submit(e.currentTarget);}}>
          <label>Mot de passe de l’archive
            <input name="password" type="password" placeholder="12 caractères minimum" autoComplete={saving?"new-password":"current-password"} disabled={busy} required />
          </label>
          {saving && <label>Confirmer le mot de passe
            <input name="repeat" type="password" autoComplete="new-password" disabled={busy} required />
          </label>}
          <button disabled={busy}>{busy?"En cours…":saving?"Enregistrer sous…":mode==="verify"?"Choisir et vérifier…":"Examiner avant restauration…"}</button>
        </form>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </> : <p>Disponible dans l’application de bureau.</p>}
    </section>
  );
}
