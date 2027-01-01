import { useCallback, useEffect, useRef, useState } from "react";

export type Phase = "marche" | "regarde" | "verdict";
/** Le temps de marcher, de regarder, puis de lire l'explication. */
const MARCHE = 1100;
const REGARDE = 550;
const LIRE = { client: 4500, voleur: 9500 };

/** La file devant la porte : qui est devant, et où en est le gardien. */
export function useFile(total: number, voleur: (i: number) => boolean) {
  const [{ i, phase }, poser] = useState<{ i: number; phase: Phase }>({ i: 0, phase: "verdict" });
  const [pause, mettrePause] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const dernier = useRef(voleur);
  dernier.current = voleur;
  const suivant = useCallback(() => poser((e) => (e.phase === "verdict" ? { i: e.i + 1, phase: "marche" } : e)), []);

  useEffect(() => {
    if (!total) return;
    // En pause, un visiteur déjà en route finit quand même d'arriver
    if (phase === "verdict" && pause) return;
    const attente = phase === "marche" ? MARCHE : phase === "regarde" ? REGARDE : dernier.current(i % total) ? LIRE.voleur : LIRE.client;
    const m = setTimeout(() => (phase === "verdict" ? suivant() : poser({ i, phase: phase === "marche" ? "regarde" : "verdict" })), attente);
    return () => clearTimeout(m);
  }, [i, phase, pause, total, suivant]);

  return { i, phase, pause, suivant, basculer: () => mettrePause((p) => !p) };
}
