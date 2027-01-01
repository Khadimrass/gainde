/** Mettre à plat ce qu'un visiteur a demandé. La copie exacte de gainde/texte.py : tests/cas_communs.json vérifie les deux. */

export const LONGUEUR = 2000;
const ecrire = new TextEncoder();
// Python garde la marque d'ordre des octets, le navigateur la mange si on ne dit rien
const relire = new TextDecoder("utf-8", { ignoreBOM: true });
const hexa = (o: number) => (o >= 48 && o <= 57 ? o - 48 : o >= 65 && o <= 70 ? o - 55 : o >= 97 && o <= 102 ? o - 87 : -1);

function unTour(brut: string): string {
  const o = ecrire.encode(brut.replaceAll("+", " "));
  const s = new Uint8Array(o.length);
  let n = 0;
  for (let i = 0; i < o.length; i++) {
    const a = o[i] === 37 && i + 2 < o.length ? hexa(o[i + 1]) : -1;
    const b = a < 0 ? -1 : hexa(o[i + 2]);
    if (b < 0) s[n++] = o[i];
    else {
      s[n++] = a * 16 + b;
      i += 2;
    }
  }
  return relire.decode(s.subarray(0, n));
}

/** Défait les %27 et les + jusqu'à trois fois : les attaquants les empilent. */
export function decoder(brut: string): string {
  for (let i = 0; i < 3; i++) {
    const suite = unTour(brut);
    if (suite === brut) break;
    brut = suite;
  }
  return brut;
}

const VISIBLES: Record<string, string> = { "\r": "␍", "\n": "␊", "\0": "␀", "\t": " " };
export const visible = (s: string) => s.replace(/[\r\n\0\t]/g, (c) => VISIBLES[c]); // oxlint-disable-line no-control-regex

const A_REDUIRE = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?<![0-9a-z])(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{12,}(?![0-9a-z])/g;

export interface Plat {
  /** Ce que lit le modèle. */
  plat: string;
  /** Ce qu'on montre à l'écran : décodé, mais avec ses majuscules et ses chiffres. */
  clair: string;
  /** Pour chaque lettre de « plat », où elle commence dans « clair ». Une case de plus à la fin. */
  ou: number[];
}

/** Remplace des morceaux en gardant la trace des positions. */
function remplacer(t: string, ou: number[], motif: RegExp, par: string): [string, number[]] {
  let sortie = "";
  let dernier = 0;
  const suite: number[] = [];
  for (const m of t.matchAll(motif)) {
    sortie += t.slice(dernier, m.index) + par;
    for (let i = dernier; i < m.index; i++) suite.push(ou[i]);
    suite.push(ou[m.index]);
    dernier = m.index + m[0].length;
  }
  for (let i = dernier; i <= t.length; i++) suite.push(ou[i]);
  return [sortie + t.slice(dernier), suite];
}

export function aplatir(brut: string): Plat {
  const court = brut.length > LONGUEUR ? [...brut].slice(0, LONGUEUR).join("") : brut;
  const clair = visible(decoder(court));
  let t = "";
  let ou: number[] = [];
  let i = 0;
  for (const c of clair) {
    const petit = c.toLowerCase(); // lettre par lettre : Python et JavaScript ne traitent pas le sigma final pareil
    for (let k = 0; k < petit.length; k++) ou.push(i);
    t += petit;
    i += c.length;
  }
  ou.push(i);
  [t, ou] = remplacer(t, ou, A_REDUIRE, "u");
  [t, ou] = remplacer(t, ou, /[0-9]+/g, "0");
  return { plat: t, clair, ou };
}
