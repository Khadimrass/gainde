import { useSyncExternalStore } from "react";
import type { Message } from "../gardien/ouvrier";
import type { Rapport } from "../gardien/rapport";
import { faits } from "./textes";

export type Etat =
  | { etape: "vide" }
  | { etape: "lecture"; nom: string; lues: number; part: number }
  | { etape: "erreur"; raison: "modele" | "fichier" | "format" | "exemple"; nom: string }
  | { etape: "pret"; rapport: Rapport; exemple: boolean };

/** Le rapport reste ici, dans la page ouverte. Il n'est ni envoyé ni gardé : fermer l'onglet l'efface. */
let etat: Etat = { etape: "vide" };
let ouvrier: Worker | null = null;
let tour = 0;
const images: HTMLImageElement[] = [];
const abonnes = new Set<() => void>();
export function poser(e: Etat) {
  etat = e;
  for (const f of abonnes) f();
}
export const useAnalyse = () =>
  useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
  );

/** Charge tout d'avance : l'ouvrier, le modèle et les dessins du rapport. Après ça, la page marche sans internet. */
export function preparer() {
  ouvrier ??= new Worker(new URL("../gardien/ouvrier.ts", import.meta.url), { type: "module" });
  if (!images.length)
    for (const { image } of Object.values(faits())) {
      const i = new Image();
      i.src = `/images/${image}.webp`;
      images.push(i);
    }
  return ouvrier;
}

export function arreter() {
  tour++;
  ouvrier?.terminate();
  ouvrier = null;
  preparer();
  poser({ etape: "vide" });
}

export function analyser(fichier: File | Blob, nom: string, exemple = false) {
  const moi = ++tour;
  const o = preparer();
  poser({ etape: "lecture", nom, lues: 0, part: 0 });
  o.onmessage = ({ data }: MessageEvent<Message>) => {
    if (moi !== tour) return;
    if ("lues" in data) poser({ etape: "lecture", nom, ...data });
    else if ("erreur" in data) poser({ etape: "erreur", raison: data.erreur, nom });
    else poser({ etape: "pret", rapport: data.rapport, exemple });
  };
  o.onerror = () => {
    ouvrier = null;
    if (moi === tour) poser({ etape: "erreur", raison: "modele", nom });
  };
  o.postMessage({ fichier, nom });
}

export async function analyserExemple() {
  const nom = "exemple.log";
  const moi = ++tour;
  poser({ etape: "lecture", nom, lues: 0, part: 0 });
  try {
    const r = await fetch("/donnees/exemple.log");
    if (!r.ok) throw new Error(String(r.status));
    const b = await r.blob();
    if (moi === tour) analyser(b, nom, true); // sauf si on a cliqué sur « Arrêter » entre-temps
  } catch {
    if (moi === tour) poser({ etape: "erreur", raison: "exemple", nom });
  }
}
