import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, Group, LinearFilter, SRGBColorSpace } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const shell = new RoundedBoxGeometry(2.35, 1.56, 1.45, 5, 0.57);
const glass = new RoundedBoxGeometry(2.03, 1.18, 0.68, 5, 0.34);
import { useCompanion, palettes } from "../companion";

// Paint onto the physical glass, so text follows the head rotation and scale.
function TerminalScreen({ text, color }: { text: string | null; color: string }) {
  const display = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.generateMipmaps = false;
    return { canvas, ctx, texture };
  }, []);
  useEffect(() => () => display.texture.dispose(), [display]);
  useEffect(() => {
    const { ctx, canvas, texture } = display;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (text !== null) {
      ctx.font = "bold 94px monospace";
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText(text, 20, 128, 472);
    }
    texture.needsUpdate = true;
  }, [display, text, color]);
  return (
    <mesh position={[0, 0, 0.85]} visible={text !== null}>
      <planeGeometry args={[1.65, 0.825]} />
      <meshBasicMaterial map={display.texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Model({
  active,
  colors,
  still,
  face,
}: {
  active: boolean;
  colors: (typeof palettes)[number];
  still: boolean;
  face: string | null;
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
        <group ref={eyes} visible={face === null}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.43, 0.02, 0.84]}>
              <capsuleGeometry args={[0.092, 0.18, 6, 16]} />
              <meshBasicMaterial color={mint} />
            </mesh>
          ))}
        </group>
        <mesh rotation={[0, 0, Math.PI]} position={[0, -0.12, 0.845]} visible={face === null}>
          <torusGeometry args={[0.13, 0.025, 8, 24, Math.PI]} />
          <meshBasicMaterial color={mint} />
        </mesh>
        <TerminalScreen text={face} color={mint} />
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

export default function Robot3D({active, face}: {active: boolean; face: string | null}) {
  const { colors, still } = useCompanion();
  return (
    <Canvas
      frameloop={still ? "demand" : "always"}
      dpr={[1, 1.6]}
      camera={{ position: [0, 0, 6], fov: 36 }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.35} />
      <directionalLight position={[-3, 5, 4]} intensity={2.2} />
      <directionalLight position={[4, 1, -2]} intensity={3} color="#7abaff" />
      <Model active={active} colors={colors} still={still} face={face} />
    </Canvas>
  );
}
