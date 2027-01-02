import { Fragment } from "react";
const routes = [
  ["tools", "Accueil", "M3 11l9-8 9 8 M5 10v11h5v-6h4v6h5V10"],
  [
    "today",
    "Aujourd’hui",
    "M3 4h7v7H3z M14 4h7v4h-7z M3 15h7v5H3z M14 12h7v8h-7z",
  ],
  [
    "projects",
    "Projets",
    "M3 7V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11H3z M3 10h18",
  ],
  ["memory", "Mémoire", "M6 3h13v18H6z M3 7h5 M3 12h5 M3 17h5 M11 7h5"],
  ["documents", "Documents", "M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4"],
  [
    "chat",
    "Chat IA",
    "M5 18a3 3 0 0 1-2-3V7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-6 3z M8 10h8 M8 14h4",
  ],
  ["terminal", "Terminal", "M3 5h18v14H3z M7 9l3 3-3 3 M13 15h4"],
  ["routines", "Routines", "M20 9a8 8 0 1 0 0 6 M20 4v5h-5 M12 7v5l3 2"],
  [
    "settings",
    "Réglages",
    "M10 3h4l1 3 3 1 3 2-1 3 1 3-3 2-3 1-1 3h-4l-1-3-3-1-3-2 1-3-1-3 3-2 3-1z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  ],
  ["quit", "Quitter", "M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5"],
];
export default function Navigation({
  page,
  go,
  unread,
  native,
}: {
  page: string;
  go: (page: string) => void;
  unread: boolean;
  native: boolean;
}) {
  return (
    <header className="navigation" aria-label="Navigation principale">
      <div className="brand">
        <svg viewBox="0 0 32 32" width="31" height="31" aria-hidden="true">
          <rect width="32" height="32" rx="10" fill="#9ce9d5" />
          <path d="M7 23 15 8h2l8 15h-5l-4-9-4 9Z" fill="#0c2531" />
          <circle cx="16" cy="22" r="2" fill="#0c2531" />
        </svg>
        <span>akasia.</span>
      </div>
      {routes.map(([id, text, d]) => {
        const label = id === "quit" && !native ? "Voir le robot" : text;
        return (
          <Fragment key={id}>
          {id==="today" && <div className="navGroup">Mon espace</div>}
          {id==="chat" && <div className="navGroup">Assistant</div>}
          {id==="settings" && <div className="navGroup">Application</div>}
          <button
            title={label}
            aria-label={label}
            aria-pressed={id === "quit" ? undefined : page === id}
            className={"nav-" + id}
            onClick={() => go(id)}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={d} />
            </svg>
            <span>{label}</span>
            {id === "routines" && unread && <i aria-label="Nouveau bilan" />}
          </button>
          </Fragment>
        );
      })}
    </header>
  );
}
