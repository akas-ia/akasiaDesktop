import { useState } from "react";

import { ChatMessage } from "./features/chat/types";

export default function Chat() {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Bonjour ! Je suis AKASIA. Mon interface est prête ; connectons ensuite ton premier fournisseur IA.",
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
    <section className="chat">
      <div className="messages" aria-live="polite">
        {messages.map((message) => (
          <article className={`message ${message.role}`} key={message.id}>
            <span className="message-role">
              {message.role === "assistant" ? "AKASIA" : "VOUS"}
            </span>
            <p>{message.content}</p>
          </article>
        ))}
      </div>

      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          sendMessage();
        }}
      >
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Écris à AKASIA… (prototype, sans connexion IA)"
          rows={2}
        />
        <button className="send-button" type="submit" disabled={!draft.trim()}>
          Envoyer ↗
        </button>
      </form>
      <footer className="disclaimer">
        Prototype d'interface · Aucun contenu n'est transmis à un fournisseur
        IA.
      </footer>
    </section>
  );
}
