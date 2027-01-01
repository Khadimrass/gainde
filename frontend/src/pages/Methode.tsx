import { useEffect, useState } from "react";
import resultats from "../../../donnees/resultats.json";
import { Passage } from "../composants/Passage";
import { chargerModele, type Modele } from "../gardien/modele";
import { jugerAdresse } from "../gardien/visite";
import { t } from "../lib/langue";
import { faits, ilVeut, nombre, pourcent, titreVoleur } from "../lib/textes";
import { useTon } from "../lib/ton";

const ESSAIS = ["/menu?plat=12' OR 1=1 --", "/recherche?q=l'été à Dakar", "/images/../../etc/passwd", "/reservation?nom=O'Brien&personnes=4"];

export function Methode() {
  const [modele, setModele] = useState<Modele | null>(null);
  const [erreur, setErreur] = useState(false);
  const [url, setUrl] = useState(ESSAIS[0]);
  useEffect(() => {
    chargerModele().then(setModele, () => setErreur(true));
  }, []);
  const avis = modele && url.trim() ? jugerAdresse(url.trim(), modele) : null;
  useTon(avis && avis.classe !== "client" ? "danger" : "calme");
  const { owasp, memes_outils: memes, terrain, origine, file } = resultats;
  return (
    <main className="page methode">
      <h1>{t("Comment il reconnaît un voleur", "How he spots a burglar")}</h1>
      <p className="intro">
        {t("Il ne connaît pas une liste d'attaques par cœur. Il regarde les petits morceaux de l'adresse demandée, de deux à cinq lettres, et chaque morceau fait pencher la balance d'un côté ou de l'autre.", "He does not know a list of attacks by heart. He looks at small pieces of the requested address, two to five letters long, and each piece tips the scale one way or the other.")}
      </p>

      <section>
        <h2>{t("Essaie toi-même", "Try it yourself")}</h2>
        <label htmlFor="essai">{t("Écris une adresse de page, le gardien répond tout de suite", "Type a page address, the guard answers right away")}</label>
        <input id="essai" value={url} onChange={(e) => setUrl(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="off" maxLength={2000} />
        <div className="idees">
          {ESSAIS.map((e) => (
            <button type="button" key={e} className="discret" aria-pressed={url === e} onClick={() => setUrl(e)} translate="no">
              {e}
            </button>
          ))}
        </div>
        <div className="reponse" aria-live="polite">
          {erreur && <p role="alert">{t("Le gardien n'a pas pu être chargé. Recharge la page pour réessayer.", "The guard could not be loaded. Reload the page to try again.")}</p>}
          {avis && (
            <>
              <h3>{avis.classe === "client" ? t("C'est un client", "It's a customer") : titreVoleur(avis.classe)}</h3>
              <Passage avis={avis} methode="GET" />
              <p>
                {avis.classe !== "client" && `${ilVeut(avis.classe)} `}
                {t(`Soupçon : ${pourcent(avis.note, 0)}.`, `Suspicion: ${pourcent(avis.note, 0)}.`)}
              </p>
            </>
          )}
        </div>
      </section>

      <section>
        <h2>{t("Trois examens", "Three exams")}</h2>
        <p>{t("À côté, la méthode simple : une vingtaine de motifs à chercher, comme dans un petit pare-feu.", "Next to him, the simple method: some twenty patterns to look for, as in a small firewall.")}</p>
        <div className="examens">
          <div>
            <h3>{t("Les mêmes outils, des attaques jamais vues", "Same tools, attacks never seen")}</h3>
            <Duel modele={memes.modele} motifs={memes.motifs} />
            <p>{t(`${nombre(memes.attaques)} attaques de ${nombre(memes.formes)} formes, mises de côté avant l'apprentissage. C'est l'examen facile : elles sortent des mêmes outils que ses leçons.`, `${nombre(memes.attaques)} attacks of ${nombre(memes.formes)} shapes, set aside before training. This is the easy exam: they come from the same tools as his lessons.`)}</p>
          </div>
          <div>
            <h3>{t("Les attaques écrites par des experts", "Attacks written by experts")}</h3>
            <Duel modele={owasp.modele} motifs={owasp.motifs} />
            <p>{t(`${nombre(owasp.attaques)} essais publiés par le projet OWASP Core Rule Set, pour ${nombre(owasp.regles)} règles. Chaque règle est jugée par un gardien qui n'en a vu aucun essai.`, `${nombre(owasp.attaques)} tests published by the OWASP Core Rule Set project, for ${nombre(owasp.regles)} rules. Each rule is judged by a guard who has seen none of its tests.`)}</p>
          </div>
          <div>
            <h3>{t("Un vrai site attaqué en 2025", "A real site attacked in 2025")}</h3>
            <Duel modele={terrain.modele} motifs={terrain.motifs} />
            <p>{t(`Le journal d'un organisme indonésien : ${nombre(terrain.visites)} visites, et ${nombre(terrain.attaques)} adresses d'attaque désignées par les règles de ses chercheurs. Passé une seule fois, sans retoucher le modèle ensuite : c'est l'examen le plus honnête. Ici, les motifs simples font presque aussi bien.`, `The log of an Indonesian organisation: ${nombre(terrain.visites)} visits, and ${nombre(terrain.attaques)} attack addresses singled out by its researchers' rules. Taken only once, with no change to the model afterwards: the most honest exam. Here, the simple patterns do almost as well.`)}</p>
          </div>
        </div>
      </section>

      <section>
        <h2>{t("Ce qu'il voit bien, ce qu'il voit moins bien", "What he sees well, and less well")}</h2>
        <p>{t("Les essais des experts repérés par le gardien, famille par famille.", "The experts' tests caught by the guard, family by family.")}</p>
        <ul className="barres familles">
          {(Object.entries(owasp.par_famille) as [keyof typeof owasp.par_famille, { attaques: number; modele: number; motifs: number }][])
            .sort((a, b) => b[1].modele - a[1].modele)
            .map(([f, s]) => (
              <li key={f}>
                <span>{faits()[f].nom}</span>
                <b>{pourcent(s.modele, 0)}</b>
                <i style={{ width: pour(s.modele) }} />
                <small>{t(`${nombre(s.attaques)} essais, motifs simples : ${pourcent(s.motifs, 0)}`, `${nombre(s.attaques)} tests, simple patterns: ${pourcent(s.motifs, 0)}`)}</small>
              </li>
            ))}
        </ul>
      </section>

      <section className="texte">
        <h2>{t("Le piège caché dans les données", "The trap hidden in the data")}</h2>
        <p>
          {t(`Il a appris sur ${nombre(origine.requetes)} demandes reçues par un vrai site en 2020. Mais presque toutes les attaques ont été lancées en trois jours, par des outils qui se présentaient comme le même navigateur, Firefox 70.`, `He learned from ${nombre(origine.requetes)} requests received by a real site in 2020. But nearly all the attacks were launched over three days, by tools that claimed to be the same browser, Firefox 70.`)}
        </p>
        <p>
          {t(`Une règle bête, « si c'est Firefox 70, c'est un voleur », a donc ${pourcent(origine.firefox.exactitude)} de bonnes réponses, sans rien comprendre. C'est pour ça que ce modèle ne lit jamais le navigateur ni l'heure, et qu'il passe aussi un examen écrit par d'autres.`, `So a silly rule, “if it is Firefox 70, it is a burglar”, gets ${pourcent(origine.firefox.exactitude)} of answers right while understanding nothing. That is why this model never reads the browser or the time, and also takes an exam written by other people.`)}
        </p>
        <p>
          {t(`Autre surprise : ${nombre(origine.sql.requetes)} attaques contre la base de données, mais seulement ${nombre(origine.sql.formes)} façons différentes de les écrire. Il apprend donc chaque forme une fois, pas cent.`, `Another surprise: ${nombre(origine.sql.requetes)} attacks on the database, but only ${nombre(origine.sql.formes)} different ways of writing them. So he learns each shape once, not a hundred times.`)}
        </p>
      </section>

      <section className="texte">
        <h2>{t("Ce qu'il ne sait pas faire", "What he cannot do")}</h2>
        <p>{t(`Il crie parfois pour rien. Sur le vrai site de 2025, il a accusé ${nombre(terrain.fausses)} visites ordinaires, environ une sur mille, presque toutes sur des pages à l'adresse inhabituelle, comme « id=2023|UG4913|2025 ». Les motifs simples n'en ont accusé aucune.`, `He sometimes shouts for nothing. On the real 2025 site he accused ${nombre(terrain.fausses)} ordinary visits, about one in a thousand, nearly all on pages with an unusual address, such as “id=2023|UG4913|2025”. The simple patterns accused none.`)}</p>
        <p>{t("Il lit l'adresse demandée, pas ce qui est écrit dans un formulaire : le journal d'un serveur ne le garde pas. Une attaque cachée là lui échappe.", "He reads the requested address, not what is typed into a form: a server log does not keep it. An attack hidden there gets past him.")}</p>
        <p>{t(`Il se méfie trop du jargon. Sur ${nombre(owasp.pieges.textes)} textes sans danger écrits par les experts pour ressembler à des attaques, il en accuse ${pourcent(owasp.pieges.modele, 0)}.`, `He is too wary of jargon. Out of ${nombre(owasp.pieges.textes)} harmless texts written by the experts to look like attacks, he accuses ${pourcent(owasp.pieges.modele, 0)}.`)}</p>
        <p>{t(`Dans la file de La porte, tirée au hasard, il a raison ${nombre(file.justes)} fois sur ${nombre(file.visites)}. Quand il se trompe, c'est écrit.`, `In the randomly drawn queue at The door, he is right ${nombre(file.justes)} times out of ${nombre(file.visites)}. When he is wrong, it says so.`)}</p>
        <p>{t("Il prévient, il ne bloque pas. Il ne remplace ni les mises à jour, ni un vrai pare-feu.", "He warns, he does not block. He replaces neither updates nor a real firewall.")}</p>
      </section>

      <section className="texte sources">
        <h2>{t("D'où viennent les données", "Where the data comes from")}</h2>
        <ul>
          <li>
            <a href="https://doi.org/10.7910/DVN/OGOIXX">SR-BH 2020</a>, {t("les demandes, domaine public (CC0). Étiquettes corrigées par", "the requests, public domain (CC0). Labels corrected by")} <a href="https://huggingface.co/datasets/mattebit/SR-BH2020-fix">SR-BH2020-fix</a> (CC0).
          </li>
          <li>
            <a href="https://github.com/coreruleset/coreruleset">OWASP Core Rule Set</a>, {t("les attaques des experts (Apache 2.0).", "the experts' attacks (Apache 2.0).")}
          </li>
          <li>
            <a href="https://github.com/elastic/examples">elastic/examples</a>, {t("un journal ordinaire, pour les réglages (Apache 2.0).", "an ordinary log, for tuning (Apache 2.0).")}
          </li>
          <li>
            <a href="https://zenodo.org/records/20001206">Web Server Log Dataset</a>, {t("le journal du site attaqué (MIT).", "the log of the attacked site (MIT).")}
          </li>
          <li>{t("Les personnages ont été dessinés par une IA dans Subframe.", "The characters were drawn by an AI in Subframe.")}</li>
        </ul>
        <p>
          <a href="https://github.com/Khadimrass/gainde">{t("Le code du projet", "The project's code")}</a>
        </p>
      </section>
    </main>
  );
}

const pour = (x: number) => `${100 * x}%`;

function Duel({ modele, motifs }: { modele: number; motifs: number }) {
  return (
    <ul className="barres duel">
      <li>
        <span>{t("Le gardien", "The guard")}</span>
        <b>{pourcent(modele)}</b>
        <i style={{ width: pour(modele) }} />
      </li>
      <li>
        <span>{t("Motifs simples", "Simple patterns")}</span>
        <b>{pourcent(motifs)}</b>
        <i style={{ width: pour(motifs) }} data-pale />
      </li>
    </ul>
  );
}
