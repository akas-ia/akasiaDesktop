import { Component, lazy, Suspense, type ReactNode } from "react";
import { useCompanion } from "../companion";
import { useFaceAnimation } from "./faceAnimation";

const Robot3D = lazy(() => import("./Robot3D"));
let supported: boolean | undefined;
function hasWebGL() {
  if (supported === undefined) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      supported = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { supported = false; }
  }
  return supported;
}

class AvatarBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function RobotAvatar({ active = false }: { active?: boolean }) {
  const { still } = useCompanion();
  const face = useFaceAnimation(still);
  const fallback = <Drawing active={active} face={face} />;
  if (!hasWebGL()) return fallback;
  return (
    <AvatarBoundary fallback={fallback}>
      <Suspense fallback={fallback}><Robot3D active={active} face={face} /></Suspense>
    </AvatarBoundary>
  );
}

function Drawing({ active, face }: { active: boolean; face: string | null }) {
  const { colors, still } = useCompanion();
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 124 124"
      role="img"
      aria-label="Akasia"
    >
      <g stroke="#243754" strokeWidth="2">
        <path d="M62 23V11" strokeWidth="4" />
        <circle cx="62" cy="10" r="5" fill="#ff875d" />
        <rect x="38" y="69" width="48" height="44" rx="21" fill={colors.body} />
        <rect
          x="23"
          y="74"
          width="14"
          height="29"
          rx="7"
          fill={colors.shell}
          transform="rotate(18 30 88)"
        />
        <rect
          x="87"
          y="74"
          width="14"
          height="29"
          rx="7"
          fill={colors.shell}
          transform={
            active && !still ? "rotate(-145 94 79)" : "rotate(-18 94 88)"
          }
        />
        <rect
          x="14"
          y="19"
          width="96"
          height="59"
          rx="23"
          fill={colors.shell}
        />
        <rect x="22" y="27" width="80" height="42" rx="16" fill="#0b1830" />
      </g>
      {face === null ? <>
      <path
        d="M45 42v9M79 42v9"
        stroke={colors.light}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M56 52q6 8 12 0"
        fill="none"
        stroke={colors.light}
        strokeWidth="3"
        strokeLinecap="round"
      />
      </> : (
        <text x="27" y="52" fontFamily="monospace" fontSize="14.3"
          fontWeight="bold" fill={colors.light} data-screen="terminal">{face}</text>
      )}
      <circle
        cx="62"
        cy="93"
        r="6"
        fill="none"
        stroke={colors.trim}
        strokeWidth="4"
      />
    </svg>
  );
}
