/** Juger une visite : le modèle lit l'adresse, et quelques règles sûres s'occupent du reste. La copie de gainde/visite.py. */

import type { Visite } from "./journal";
import type { Classe, Famille, Modele } from "./modele";
import { aplatir, decoder, visible } from "./texte";

const MOTIFS: [Famille, RegExp][] = [
  ["script", /<\s*(?:script|svg|img|iframe|embed|object|body)\b|\bon(?:error|load|click|mouseover|focus)\s*=|javascript:|document\.cookie/i],
  ["base", /\bunion\b.{0,20}\bselect\b|\bselect\b.{1,80}\bfrom\b|\b(?:or|and)\b\s*['"(]?\s*['"]?\w+['"]?\s*=\s*['"]?\w+|sleep\s*\(|benchmark\s*\(|waitfor\s+delay|information_schema|;\s*(?:drop|insert|update|delete)\b|extractvalue\s*\(|'\s*--/i],
  ["fichiers", /\.\.[/\\]|\/etc\/(?:passwd|shadow|hosts)|win\.ini|boot\.ini|\/\.(?:git|env|svn|htaccess|aws|ssh)\b|web-inf/i],
  ["commande", /[;|&`]\s*(?:cat|ls|id|whoami|wget|curl|nc|bash|sh|sleep|ping|uname)\b(?!\s*[=.])|\$\([^)]*\)|\/bin\/(?:ba)?sh|cmd\.exe|powershell(?:\.exe)?\s+-/i],
  ["code", /<\?php|\$\{[^}]*\}|(?:eval|system|exec|passthru|phpinfo|base64_decode|print)\s*\(|java\.lang|php:\/\/|\{\{.*\}\}.*\(/i],
  ["reponse", /[␍␊]\s*[\w-]+\s*:/i],
];
const AGENT_PIEGE: [Famille, RegExp][] = [
  ["commande", /\(\)\s*\{|\/bin\/(?:ba)?sh|\$\(|\bwget\s+http|\bcurl\s+http/],
  ["code", /\$\{|<\?php/i],
  ["script", /<\s*script/i],
  ["base", /sleep\s*\(|union\s+(?:all\s+)?select/i],
];
const OUTILS = /sqlmap|nikto|nuclei|nessus|acunetix|wpscan|masscan|zgrab|dirbuster|gobuster|arachni|havij|w3af|openvas|netsparker|burpcollaborator|zmeu/i;
const CACHE = /(?:^|\/)\.(?!well-known(?:\/|$))[\w-][^/]*/;
const AILLEURS = /[a-z]{3,6}:\/+[\w-]+\.[^/]*/i;

export interface Avis {
  classe: Classe;
  /** De 0 à 1. */
  note: number;
  ou: "adresse" | "referent" | "agent";
  /** Le texte lisible, et le passage qui a fait pencher. */
  texte: string;
  passage: [number, number] | null;
}

const trouve = (texte: string, motif: RegExp): [number, number] | null => {
  const m = motif.exec(texte);
  return m && [m.index, m.index + m[0].length];
};

export function jugerAdresse(url: string, m: Modele): Avis {
  const decode = decoder(url);
  const page = decode.split("?")[0];
  for (const [classe, motif] of [["fichiers", CACHE], ["ailleurs", AILLEURS]] as const) {
    const passage = trouve(page, motif);
    if (passage) return { classe, note: 1, ou: "adresse", texte: visible(decode), passage };
  }
  const p = aplatir(url);
  const { classe, note } = m.juger(p);
  return { classe, note, ou: "adresse", texte: p.clair, passage: classe === "client" ? null : m.passage(p, classe) };
}

export function juger(v: Visite, m: Modele): Avis {
  const outil = trouve(v.agent, OUTILS);
  if (outil) return { classe: "outil", note: 1, ou: "agent", texte: v.agent, passage: outil };
  const avis = jugerAdresse(v.url, m);
  if (avis.classe !== "client") return avis;
  // D'un site d'origine, on ne lit que ce qui suit son nom : venir de Google n'est pas louche
  const referent = aplatir(v.referent.replace(/^[a-z]+:\/\/[^/?#]*/i, ""));
  for (const [classe, motif] of MOTIFS) {
    const t = trouve(referent.plat, motif);
    if (t) return { classe, note: 1, ou: "referent", texte: referent.clair, passage: [referent.ou[t[0]], referent.ou[t[1]]] };
  }
  const agent = decoder(v.agent);
  for (const [classe, motif] of AGENT_PIEGE) {
    const passage = trouve(agent, motif);
    if (passage) return { classe, note: 1, ou: "agent", texte: visible(agent), passage };
  }
  return avis;
}

/** Les robots qui disent leur nom : Google, Bing et les autres. */
export const estRobot = (agent: string) => /bot\b|crawl|spider|slurp|feedburner|preview/i.test(agent);
