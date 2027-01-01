/** Le modèle : une note par morceau de deux à cinq lettres, additionnées. La copie de gainde/modele.py. */

import { aplatir, type Plat } from "./texte";

const CASES = 1 << 15;
const PETIT = 2;
const GRAND = 5;

export type Famille = "base" | "fichiers" | "commande" | "code" | "script" | "reponse" | "ailleurs" | "outil";
export type Classe = "client" | Famille;

export interface Reglages {
  classes: Classe[];
  echelles: number[];
  biais: number[];
  seuil: number;
}

/** Chaque morceau de texte tombe dans une case numérotée (FNV-1a), avec l'endroit où on l'a lu. */
function morceaux(plat: string): Map<number, number[]> {
  const t = ` ${plat} `;
  const cases = new Map<number, number[]>();
  for (let i = 0; i < t.length; i++) {
    let h = 2166136261;
    for (let k = 1; k <= GRAND && i + k <= t.length; k++) {
      h = Math.imul(h ^ t.charCodeAt(i + k - 1), 16777619) >>> 0;
      if (k < PETIT) continue;
      const c = ((h ^ (h >>> 16)) >>> 0) % CASES;
      const ou = cases.get(c);
      if (ou) ou.push(i - 1, i - 1 + k);
      else cases.set(c, [i - 1, i - 1 + k]);
    }
  }
  return cases;
}

export class Modele {
  private poids: Int8Array;
  private r: Reglages;
  constructor(poids: Int8Array, reglages: Reglages) {
    this.poids = poids;
    this.r = reglages;
  }

  /** La famille, et la probabilité que ce soit une attaque. */
  juger(p: Plat): { classe: Classe; note: number } {
    const { classes, echelles, biais, seuil } = this.r;
    const cases = morceaux(p.plat);
    const z = classes.map((_, c) => {
      let s = 0;
      for (const k of cases.keys()) s += this.poids[c * CASES + k];
      return s * echelles[c] + biais[c];
    });
    const haut = Math.max(...z);
    const e = z.map((v) => Math.exp(v - haut));
    const note = 1 - e[0] / e.reduce((a, b) => a + b, 0);
    const pire = e.indexOf(Math.max(...e.slice(1)), 1);
    return { classe: note >= seuil ? classes[pire] : "client", note };
  }

  /** Les lettres qui ont fait pencher vers cette famille : le passage de plus fort total, rendu en positions du texte clair. */
  passage(p: Plat, classe: Classe): [number, number] | null {
    const c = this.r.classes.indexOf(classe);
    if (c < 1 || !p.plat) return null;
    const force = new Float64Array(p.plat.length);
    for (const [k, ou] of morceaux(p.plat)) {
      const w = this.poids[c * CASES + k] * this.r.echelles[c] - this.poids[k] * this.r.echelles[0];
      for (let j = 0; j < ou.length; j += 2) for (let i = Math.max(0, ou[j]); i < Math.min(force.length, ou[j + 1]); i++) force[i] += w / (ou.length / 2) / (ou[j + 1] - ou[j]);
    }
    // La somme de la plus forte suite de lettres. Le petit prix par lettre évite de surligner toute la ligne
    const prix = Math.max(...force) * 0.06;
    let [mieux, debut, fin, somme, depart] = [0, 0, 0, 0, 0];
    for (let i = 0; i < force.length; i++) {
      if (somme <= 0) [somme, depart] = [0, i];
      somme += force[i] - prix;
      if (somme > mieux) [mieux, debut, fin] = [somme, depart, i + 1];
    }
    if (!mieux) return null;
    // Jamais un mot coupé en deux
    while (debut > 0 && /\w/.test(p.plat[debut]) && /\w/.test(p.plat[debut - 1])) debut--;
    while (fin < p.plat.length && /\w/.test(p.plat[fin - 1]) && /\w/.test(p.plat[fin])) fin++;
    return [p.ou[debut], p.ou[fin]];
  }

  noter(brut: string) {
    return this.juger(aplatir(brut));
  }
}

let attente: Promise<Modele> | null = null;
export function chargerModele(): Promise<Modele> {
  attente ??= Promise.all([
    fetch("/modele/modele.json").then((r) => (r.ok ? (r.json() as Promise<Reglages>) : Promise.reject(new Error(String(r.status))))),
    fetch("/modele/modele.bin").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))),
  ])
    .then(([r, b]) => {
      if (b.byteLength !== CASES * r.classes.length) throw new Error("modèle incomplet");
      return new Modele(new Int8Array(b), r);
    })
    .catch((e) => {
      attente = null; // pour pouvoir réessayer
      throw e;
    });
  return attente;
}
