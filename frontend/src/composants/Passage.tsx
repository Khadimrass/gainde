import type { Avis } from "../gardien/visite";
import { t } from "../lib/langue";

const AVANT = 46;
const APRES = 26;
const DEDANS = 130;

/** Ce que le visiteur a demandé, avec le passage suspect surligné. */
export function Passage({ avis, methode }: { avis: Avis; methode: string }) {
  const { texte, passage, ou } = avis;
  const [a, b] = passage ?? [texte.length, texte.length];
  const avant = texte.slice(0, a);
  const dedans = texte.slice(a, b);
  const apres = texte.slice(b);
  return (
    <p className="passage" translate="no">
      {ou === "adresse" ? `${methode} ` : ou === "agent" ? t("Navigateur : ", "Browser: ") : t("Il dit venir de : ", "He claims to come from: ")}
      {passage ? (avant.length > AVANT ? `…${avant.slice(-AVANT)}` : avant) : avant.length > 150 ? `${avant.slice(0, 150)}…` : avant}
      {passage && <mark>{dedans.length > DEDANS ? `${dedans.slice(0, DEDANS)}…` : dedans}</mark>}
      {apres.length > APRES ? `${apres.slice(0, APRES)}…` : apres}
    </p>
  );
}
