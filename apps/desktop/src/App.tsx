import { useState } from "react";
import { RobotAvatar } from "./components/RobotAvatar";
import { ChatMessage } from "./features/chat/types";

export default function App() {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Bonjour ! Je suis NOVA. Mon interface est prête ; connectons ensuite ton premier fournisseur IA.",
    },
  ]);

  function sendMessage() {
    const content = draft.trim();
    if (!content) return;
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content },
      {
        id: crypto.randomUUID(),
        role: "assistant",
        content:
          "Ceci est encore le prototype de l'interface. Aucun message n'est envoyé à un service externe pour le moment.",
      },
    ]);
    setDraft("");
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">N</span><span>NOVA</span></div>
        <button className="nav-item active">◉ <span>Assistant</span></button>
        <button className="nav-item" disabled>⌘ <span>Terminal · bientôt</span></button>
        <button className="nav-item" disabled>↗ <span>Automatisations · bientôt</span></button>
        <div className="sidebar-bottom">
          <span className="status-dot" /> Prototype local
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div><span className="eyebrow">PERSONAL AI COMPANION</span><h1>Assistant</h1></div>
          <div className="provider-pill"><span className="status-dot muted" /> Aucun fournisseur connecté</div>
        </header>

        <div className="conversation">
          <div className="hero">
            <RobotAvatar />
            <div>
              <h2>Bonjour, je suis NOVA.</h2>
              <p>Ton espace de travail IA, ouvert et multiplateforme.</p>
            </div>
          </div>
          <div className="messages" aria-live="polite">
            {messages.map((message) => (
              <article className={`message ${message.role}`} key={message.id}>
                <span className="message-role">{message.role === "assistant" ? "NOVA" : "VOUS"}</span>
                <p>{message.content}</p>
              </article>
            ))}
          </div>
        </div>

        <form className="composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Écris à NOVA… (prototype, sans connexion IA)"
            rows={2}
          />
          <button className="send-button" type="submit" disabled={!draft.trim()}>Envoyer ↗</button>
        </form>
        <footer className="disclaimer">Prototype d'interface · Aucun contenu n'est transmis à un fournisseur IA.</footer>
      </section>
    </main>
  );
}
