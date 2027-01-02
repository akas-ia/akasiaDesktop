import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const shell = new RoundedBoxGeometry(2.35, 1.56, 1.45, 5, 0.57);
const glass = new RoundedBoxGeometry(2.03, 1.18, 0.68, 5, 0.34);
import { useCompanion, palettes } from "../companion";

function Model({
  active,
  colors,
  still,
}: {
  active: boolean;
  colors: (typeof palettes)[number];
  still: boolean;
}) {
  const mint = colors.light;
  const body = useRef<Group>(null!),
    eyes = useRef<Group>(null!),
    hand = useRef<Group>(null!);
  useFrame(({ clock, pointer }) => {
    if (still) {
      body.current.position.y = 0.06;
      body.current.rotation.set(-0.08, -0.22, 0);
      eyes.current.scale.y = 1;
      hand.current.rotation.z = 0.42;
      return;
    }
    const t = clock.elapsedTime;
    body.current.position.y = 0.06 + 0.11 * Math.sin(t * 2.3);
    body.current.rotation.y = -0.22 + pointer.x * 0.43 + Math.sin(t) * 0.12;
    body.current.rotation.x = -0.08 - pointer.y * 0.23;
    eyes.current.scale.y = Math.min(1, 0.08 + Math.abs((t % 4) - 3) * 13);
    hand.current.rotation.z = active
      ? 2.2 + 0.34 * Math.sin(10 * t)
      : 0.42 + 0.12 * Math.sin(2 * t);
  });
  return (
    <group ref={body}>
      <group position={[0, 0.42, 0]}>
        <mesh geometry={shell}>
          <meshStandardMaterial color={colors.shell} />
        </mesh>
        <mesh geometry={glass} position={[0, 0, 0.49]}>
          <meshStandardMaterial color="#09152c" roughness={0.28} />
        </mesh>
        <group ref={eyes}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.43, 0.02, 0.84]}>
              <capsuleGeometry args={[0.092, 0.18, 6, 16]} />
              <meshBasicMaterial color={mint} />
            </mesh>
          ))}
        </group>
        <mesh rotation={[0, 0, Math.PI]} position={[0, -0.12, 0.845]}>
          <torusGeometry args={[0.13, 0.025, 8, 24, Math.PI]} />
          <meshBasicMaterial color={mint} />
        </mesh>
        <mesh position={[0, 0.87, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.32]} />
          <meshStandardMaterial color="#385173" />
        </mesh>
        <mesh position={[0, 1.08, 0]}>
          <sphereGeometry args={[0.14]} />
          <meshStandardMaterial
            color="#ff865d"
            emissive="#ff5522"
            emissiveIntensity={0.5}
          />
        </mesh>
      </group>
      <mesh position={[0, -0.85, 0]} scale={[0.69, 0.67, 0.59]}>
        <sphereGeometry />
        <meshStandardMaterial color={colors.body} />
      </mesh>
      <mesh position={[0, -0.84, 0.58]}>
        <torusGeometry args={[0.16, 0.045, 10, 32]} />
        <meshBasicMaterial color={colors.trim} />
      </mesh>
      {[-1, 1].map((s) => (
        <group
          key={s}
          position={[s * 0.78, -0.56, 0]}
          ref={s === 1 ? hand : undefined}
          rotation={[0, 0, -0.42]}
        >
          <mesh position={[0, -0.31, 0]}>
            <capsuleGeometry args={[0.19, 0.38, 8, 16]} />
            <meshStandardMaterial color={colors.shell} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const webgl = !!document.createElement("canvas").getContext("webgl2");
export function RobotAvatar({ active = false }: { active?: boolean }) {
  const { colors, still } = useCompanion();
  return webgl ? (
    <Canvas
      frameloop={still ? "demand" : "always"}
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 6], fov: 36 }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[-3, 5, 4]} intensity={2.2} />
      <directionalLight position={[4, 1, -2]} intensity={3} color="#7abaff" />
      <Model active={active} colors={colors} still={still} />
    </Canvas>
  ) : (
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
