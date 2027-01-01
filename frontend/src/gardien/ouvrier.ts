import { chargerModele } from "./modele";
import { Releve, type Rapport } from "./rapport";

export type Message = { lues: number; part: number } | { rapport: Rapport } | { erreur: "modele" | "fichier" | "format" };
const dire = (m: Message) => postMessage(m);

/** Le fichier se lit par morceaux : un journal de plusieurs gigaoctets ne remplit pas la mémoire. */
async function lireFichier(fichier: File | Blob, nom: string) {
  const modele = await chargerModele().catch(() => null);
  if (!modele) return dire({ erreur: "modele" });
  const releve = new Releve(modele);
  let octets = 0;
  const compteur = new TransformStream<Uint8Array, Uint8Array>({
    transform(morceau, sortie) {
      octets += morceau.byteLength;
      sortie.enqueue(morceau);
    },
  });
  try {
    let flux: ReadableStream = fichier.stream().pipeThrough(compteur);
    if (/\.gz$/i.test(nom)) flux = flux.pipeThrough(new DecompressionStream("gzip"));
    const lecteur = flux.pipeThrough(new TextDecoderStream()).getReader();
    let reste = "";
    let dit = 0;
    for (;;) {
      const { done, value } = await lecteur.read();
      const lignes = (reste + (value ?? "")).split("\n");
      reste = done ? "" : lignes.pop()!;
      for (const l of lignes) {
        releve.ligne(l);
        if (performance.now() - dit > 120) {
          dit = performance.now();
          dire({ lues: releve.lues, part: fichier.size ? octets / fichier.size : 1 });
        }
      }
      if (done) break;
      // Mille lignes et pas une de lisible : ce n'est pas un journal de serveur
      if (!releve.lues && releve.illisibles > 1000) return dire({ erreur: "format" });
    }
  } catch {
    return dire({ erreur: "fichier" });
  }
  dire(releve.lues ? { rapport: releve.finir(nom) } : { erreur: "format" });
}

// Le modèle arrive dès l'ouverture de la page. S'il échoue, la lecture réessaiera
void chargerModele().catch(() => {});
onmessage = (e: MessageEvent<{ fichier: File | Blob; nom: string }>) => void lireFichier(e.data.fichier, e.data.nom);
