/** Lire une ligne de journal nginx ou Apache. La copie de gainde/journal.py. */

const LIGNE = /^(\S+) \S+ (\S+) \[([^\]]+)\] "((?:[^"\\]|\\.)*)" (\d{3}) (\S+)(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/;
const MOIS = "JanFebMarAprMayJunJulAugSepOctNovDec";

export interface Visite {
  ip: string;
  /** En millisecondes, ou null si la date est illisible. */
  quand: number | null;
  /** L'heure écrite dans le journal, celle du serveur. */
  heure: number;
  methode: string;
  url: string;
  statut: number;
  referent: string;
  agent: string;
}

/** Apache écrit les octets bizarres en \xNN et échappe les guillemets. */
function clair(s: string | undefined): string {
  if (!s || s === "-") return "";
  return s
    .replace(/\\x([0-9a-fA-F]{2})/g, "%$1")
    .replaceAll('\\"', '"')
    .replaceAll("\\\\", "\\");
}

function date(s: string): number | null {
  const m = /^(\d{1,2})\/(\w{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})$/.exec(s);
  const mois = m ? MOIS.indexOf(m[2]) / 3 : -1;
  if (!m || mois < 0 || mois % 1) return null;
  const decalage = (m[7] === "+" ? 1 : -1) * (+m[8] * 60 + +m[9]) * 60_000;
  return Date.UTC(+m[3], mois, +m[1], +m[4], +m[5], +m[6]) - decalage;
}

export function lire(ligne: string): Visite | null {
  const m = LIGNE.exec(ligne.trim());
  if (!m) return null;
  const mots = clair(m[4]).split(" ");
  let methode = "";
  let url = mots.join(" ");
  // Une vraie demande tient en trois mots, mais une attaque peut glisser des espaces dans l'adresse
  if (mots.length >= 3 && mots[mots.length - 1].startsWith("HTTP/")) [methode, url] = [mots[0], mots.slice(1, -1).join(" ")];
  else if (mots.length === 2) [methode, url] = mots;
  const quand = date(m[3]);
  return { ip: m[1], quand, heure: quand === null ? -1 : +m[3].split(":")[1], methode, url, statut: +m[5], referent: clair(m[7]), agent: clair(m[8]) };
}
