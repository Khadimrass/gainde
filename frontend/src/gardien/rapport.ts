/** Lire tout un journal et en faire un rapport. Tourne dans un Web Worker : la page reste fluide, et rien ne part sur internet. */

import { Conduites, type Conduite } from "./conduite";
import { lire, type Visite } from "./journal";
import type { Famille, Modele } from "./modele";
import { juger, type Avis } from "./visite";

export type Fait = Famille | Conduite;
export interface Exemple extends Avis {
  classe: Famille;
  methode: string;
  statut: number;
  quand: number | null;
  fois: number;
}
export interface Suspect {
  ip: string;
  visites: number;
  faits: Partial<Record<Fait, number>>;
  /** Le nombre de ses attaques auxquelles le site a répondu « voici la page » (2xx). */
  servies: number;
  premier: number | null;
  dernier: number | null;
  exemples: Exemple[];
}
export interface Rapport {
  nom: string;
  lues: number;
  illisibles: number;
  visiteurs: number;
  attaques: number;
  debut: number | null;
  fin: number | null;
  suspects: Suspect[];
  parFait: Partial<Record<Fait, number>>;
  /** Les attaques, heure par heure, à l'heure du serveur. */
  parHeure: number[];
}

const EXEMPLES = 4;
const MEMOIRE = 50_000;

export class Releve {
  private m: Modele;
  private vus = new Map<string, Avis>();
  private gens = new Map<string, number>();
  private suspects = new Map<string, Suspect>();
  private conduites = new Conduites();
  private parFait: Partial<Record<Fait, number>> = {};
  private parHeure: number[] = Array.from({ length: 24 }, () => 0);
  private debut = Infinity;
  private fin = -Infinity;
  private attaques = 0;
  lues = 0;
  illisibles = 0;
  constructor(m: Modele) {
    this.m = m;
  }

  ligne(texte: string) {
    if (!texte.trim()) return;
    const v = lire(texte);
    if (!v) {
      this.illisibles++;
      return;
    }
    this.lues++;
    this.gens.set(v.ip, (this.gens.get(v.ip) ?? 0) + 1);
    if (v.quand !== null) {
      this.debut = Math.min(this.debut, v.quand);
      this.fin = Math.max(this.fin, v.quand);
    }
    this.conduites.noter(v);
    // Les mêmes pages reviennent sans cesse : on ne les juge qu'une fois
    const cle = `${v.url}\n${v.referent}\n${v.agent}`;
    let avis = this.vus.get(cle);
    if (!avis) {
      avis = juger(v, this.m);
      if (this.vus.size < MEMOIRE) this.vus.set(cle, avis);
    }
    if (avis.classe !== "client") this.attaque(v, avis, avis.classe);
  }

  private suspect(ip: string): Suspect {
    let s = this.suspects.get(ip);
    if (!s) this.suspects.set(ip, (s = { ip, visites: 0, faits: {}, servies: 0, premier: null, dernier: null, exemples: [] }));
    return s;
  }

  private attaque(v: Visite, avis: Avis, classe: Famille) {
    const s = this.suspect(v.ip);
    this.attaques++;
    s.faits[classe] = (s.faits[classe] ?? 0) + 1;
    this.parFait[classe] = (this.parFait[classe] ?? 0) + 1;
    const servie = v.statut >= 200 && v.statut < 300;
    if (servie) s.servies++;
    if (v.heure >= 0) this.parHeure[v.heure]++;
    if (v.quand !== null) {
      s.premier = Math.min(s.premier ?? Infinity, v.quand);
      s.dernier = Math.max(s.dernier ?? -Infinity, v.quand);
    }
    // Un exemple par famille, et de préférence une demande à laquelle le site a répondu
    const meme = s.exemples.find((e) => e.classe === classe);
    const exemple = { ...avis, classe, methode: v.methode, statut: v.statut, quand: v.quand, fois: 1 };
    if (meme) {
      if (servie && !(meme.statut >= 200 && meme.statut < 300)) Object.assign(meme, exemple, { fois: meme.fois });
      meme.fois++;
    } else if (s.exemples.length < EXEMPLES) s.exemples.push(exemple);
  }

  finir(nom: string): Rapport {
    for (const ip of this.conduites.ips())
      for (const c of this.conduites.avis(ip)) {
        this.suspect(ip).faits[c] = 1;
        this.parFait[c] = (this.parFait[c] ?? 0) + 1;
      }
    const poids = (s: Suspect) => Object.values(s.faits).reduce((a, b) => a + b, 0);
    const suspects = [...this.suspects.values()].map((s) => ({ ...s, visites: this.gens.get(s.ip) ?? 0 }));
    return {
      nom,
      lues: this.lues,
      illisibles: this.illisibles,
      visiteurs: this.gens.size,
      attaques: this.attaques,
      debut: Number.isFinite(this.debut) ? this.debut : null,
      fin: Number.isFinite(this.fin) ? this.fin : null,
      suspects: suspects.sort((a, b) => poids(b) - poids(a)),
      parFait: this.parFait,
      parHeure: this.parHeure,
    };
  }
}
