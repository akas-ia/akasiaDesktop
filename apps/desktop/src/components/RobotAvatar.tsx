import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Group } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const shell = new RoundedBoxGeometry(2.35, 1.56, 1.45, 5, 0.57);
const glass = new RoundedBoxGeometry(2.03, 1.18, 0.68, 5, 0.34);
const mint = "#67ffde";

function Model({ active }: { active: boolean }) {
  const body = useRef<Group>(null!),
    eyes = useRef<Group>(null!),
    hand = useRef<Group>(null!);
  useFrame(({ clock, pointer }) => {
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
          <meshStandardMaterial color="#e1edff" />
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
        <meshStandardMaterial color="#cadbf5" />
      </mesh>
      <mesh position={[0, -0.84, 0.58]}>
        <torusGeometry args={[0.16, 0.045, 10, 32]} />
        <meshBasicMaterial color="#00b6a2" />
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
            <meshStandardMaterial color="#eef6ff" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const webgl = !!document.createElement("canvas").getContext("webgl2");
export function RobotAvatar({ active = false }: { active?: boolean }) {
  return webgl ? (
    <Canvas
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 6], fov: 36 }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[-3, 5, 4]} intensity={2.2} />
      <directionalLight position={[4, 1, -2]} intensity={3} color="#7abaff" />
      <Model active={active} />
    </Canvas>
  ) : (
    <span className="fallback" role="img" aria-label="Akasia">
      🤖
    </span>
  );
}
