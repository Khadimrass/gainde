import { readFileSync } from "node:fs";
import { Modele } from "../gardien/modele";

/** Le vrai modèle du site, lu sur le disque. */
export const vraiModele = () => new Modele(new Int8Array(readFileSync("public/modele/modele.bin")), JSON.parse(readFileSync("public/modele/modele.json", "utf8")));
