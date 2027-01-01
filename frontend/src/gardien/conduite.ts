/** Ce qu'une ligne seule ne montre pas : essayer toutes les portes, ou deviner un mot de passe. La copie de gainde/conduite.py. */

import type { Visite } from "./journal";

export type Conduite = "fouille" | "passe";
const ENTREE = /login|signin|connexion|xmlrpc\.php|wp-admin|administrator|\/admin\b/i;
const PORTES = 10;
const ESSAIS = 10;
const FENETRE = 10 * 60_000;

/** Au moins n fois en dix minutes. */
function serre(instants: number[], n: number): boolean {
  const t = [...instants].sort((a, b) => a - b);
  return t.some((_, i) => i + n <= t.length && t[i + n - 1] - t[i] <= FENETRE);
}

/** Se remplit ligne après ligne, pour ne jamais garder tout le journal en mémoire. */
export class Conduites {
  private gens = new Map<string, { total: number; ratees: number; perdues: Map<string, number>; envois: number[] }>();

  noter(v: Visite) {
    if (v.quand === null) return;
    let g = this.gens.get(v.ip);
    if (!g) this.gens.set(v.ip, (g = { total: 0, ratees: 0, perdues: new Map(), envois: [] }));
    g.total++;
    if (v.statut === 403 || v.statut === 404) {
      g.ratees++;
      const page = v.url.split("?")[0];
      if (!g.perdues.has(page)) g.perdues.set(page, v.quand);
    }
    if (v.methode === "POST" && ENTREE.test(v.url)) g.envois.push(v.quand);
  }

  /** « fouille » : dix pages différentes qui n'existent pas, et presque rien d'autre. « passe » : dix envois sur une page de connexion. */
  avis(ip: string): Conduite[] {
    const g = this.gens.get(ip);
    if (!g) return [];
    const a: Conduite[] = [];
    if (g.ratees >= 0.8 * g.total && serre([...g.perdues.values()], PORTES)) a.push("fouille");
    if (serre(g.envois, ESSAIS)) a.push("passe");
    return a;
  }

  ips() {
    return this.gens.keys();
  }
}
