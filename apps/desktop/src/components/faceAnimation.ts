import { useEffect, useState } from "react";

// The screen has its own cycle; the robot's body and hover gestures are unchanged.
export function faceAt(elapsedMs: number): string | null {
  const phase = elapsedMs % 9000;
  if (phase < 5000) return null;
  const typing = phase - 5000;
  const count = Math.min(6, Math.floor(typing / 220));
  const cursor = count < 6 || Math.floor((typing - 1320) / 450) % 2 === 0;
  return ">" + "akasia".slice(0, count) + (cursor ? "_" : "");
}

export function useFaceAnimation(still: boolean): string | null {
  const [face, setFace] = useState<string | null>(null);
  useEffect(() => {
    setFace(null);
    if (still) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      setFace(faceAt(performance.now() - start));
    }, 80);
    return () => window.clearInterval(timer);
  }, [still]);
  return still ? null : face;
}
