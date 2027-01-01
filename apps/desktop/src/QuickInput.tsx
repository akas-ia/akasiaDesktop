import { useEffect, useRef, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { dictate, type Phase } from "./dictation";

function Wave() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10v4m4.5-9v14M12 8v8m4.5-10v12M21 11v2" />
    </svg>
  );
}

export default function QuickInput({
  transfer,
}: {
  transfer: (text: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("");
  const [error, setError] = useState("");
  const [saved, markSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const session = useRef<ReturnType<typeof dictate>>();
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => () => session.current?.cancel(), []);
  useEffect(() => {
    if (open && !busy) input.current?.focus();
  }, [open, phase, busy]);
  async function resize(expanded: boolean) {
    if (isTauri()) await invoke("quick_size", { expanded });
  }
  function start(voice: boolean) {
    setError("");
    markSaved(false);
    if (!open) {
      setOpen(true);
      void resize(true).catch(() => setError("Agrandissement impossible."));
    }
    if (!voice || session.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Micro indisponible.");
      return;
    }
    try {
      session.current = dictate(
        setPhase,
        (words) =>
          setText([text, words].filter(Boolean).join(" ").slice(0, 4000)),
        (message) => {
          session.current = undefined;
          setPhase("");
          setError(message);
        },
      );
    } catch {
      setPhase("");
      setError("Dictée indisponible.");
    }
  }
  async function close() {
    session.current?.cancel();
    session.current = undefined;
    setPhase("");
    try {
      await resize(false);
      setOpen(false);
    } catch {
      setError("Réduction impossible.");
    }
  }
  async function remember() {
    if (!text.trim() || phase || busy) return;
    setBusy(true);
    setError("");
    try {
      await invoke("quick_note", { text: text.trim() });
      setText("");
      markSaved(true);
    } catch (e) { setError(String(e)); }
    finally { setBusy(false); }
  }
  async function submit() {
    if (!text.trim() || phase || busy) return;
    setBusy(true);
    try {
      await transfer(text.trim());
      setText("");
      await close();
    } catch {
      setError("Chat indisponible. Réessaie.");
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <div className="capsule" role="group" aria-label="Message rapide">
        <button
          aria-label="Écrire"
          title={text ? "Reprendre le brouillon" : "Écrire"}
          onClick={() => start(false)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 4H7a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-5" />
            <path d="m10 11 8-8a2.1 2.1 0 0 1 3 3l-8 8-4 1z" />
          </svg>
          {text && <i />}
        </button>
        <span />
        <button
          aria-label="Dicter"
          title="Dicter en français"
          onClick={() => start(true)}
        >
          <Wave />
        </button>
      </div>
    );
  return (
    <div
      className="quick"
      onContextMenu={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !busy) void close();
      }}
    >
      <div>
        <strong>AKASIA</strong>
        <span role="status">{error || phase || (saved ? "Note enregistrée" : "Brouillon")}</span>
        <button
          aria-label="Réduire"
          title="Réduire et garder le brouillon"
          disabled={busy}
          onClick={close}
        >
          ×
        </button>
      </div>
      <textarea
        ref={input}
        aria-label="Message rapide"
        placeholder={phase ? "Ta dictée apparaîtra ici…" : "Écris ton message…"}
        rows={2}
        maxLength={4000}
        value={text}
        readOnly={!!phase || busy}
        onChange={(e) => {markSaved(false); setText(e.target.value);}}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void submit();
          }
        }}
      />
      <div>
        {phase ? (
          <button
            className="stop"
            disabled={phase === "Transcription…"}
            onClick={() => session.current?.stop()}
          >
            {phase === "À l’écoute · FR" ? "■ Arrêter" : "Annuler"}
          </button>
        ) : (
          <button
            aria-label="Dicter"
            title="Dicter en français"
            disabled={busy || text.length >= 4000}
            onClick={() => start(true)}
          >
            <Wave />
          </button>
        )}
        {isTauri() && !phase && <button className="remember" disabled={busy || !text.trim()}
          title="Enregistrer une note locale" onClick={remember}>Mémoriser</button>}
        <button
          className="continue"
          disabled={busy || !text.trim() || !!phase}
          onClick={submit}
        >
          Ouvrir dans le chat
        </button>
      </div>
    </div>
  );
}
