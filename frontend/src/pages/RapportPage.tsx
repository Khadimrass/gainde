import { useState } from "react";
import { Link } from "react-router-dom";
import { Passage } from "../composants/Passage";
import type { Fait, Rapport, Suspect } from "../gardien/rapport";
import { useAnalyse } from "../lib/analyse";
import { t } from "../lib/langue";
import { faits, ilVeut, jour, nombre, pluriel, reponse } from "../lib/textes";
import { useTon } from "../lib/ton";

const CONDUITES: Fait[] = ["fouille", "passe"];
const tries = (f: Partial<Record<Fait, number>>) => (Object.entries(f) as [Fait, number][]).sort((a, b) => b[1] - a[1]);

export function RapportPage() {
  const etat = useAnalyse();
  const r = etat.etape === "pret" ? etat.rapport : null;
  useTon(r?.suspects.length ? "danger" : "calme");
  if (!r)
    return (
      <main className="page vide">
        <h1>{t("Pas encore de rapport", "No report yet")}</h1>
        <p className="intro">{etat.etape === "lecture" ? t("Le gardien est en train de lire ton journal.", "The guard is reading your log.") : t("Donne d'abord un journal au gardien. Il y a un exemple si tu n'en as pas sous la main.", "First hand the guard a log. There is a sample if you have none at hand.")}</p>
        <Link to="/journal" className="bouton">
          {t("Donner un journal", "Hand over a log")}
        </Link>
      </main>
    );
  return <Plein r={r} exemple={etat.etape === "pret" && etat.exemple} />;
}

function Plein({ r, exemple }: { r: Rapport; exemple: boolean }) {
  const [tous, setTous] = useState(false);
  const servies = r.suspects.filter((s) => s.servies).sort((a, b) => b.servies - a.servies);
  const montres = tous ? r.suspects : r.suspects.slice(0, 8);
  const periode = r.debut !== null && r.fin !== null ? (jour(r.debut) === jour(r.fin) ? t(`le ${jour(r.debut)}`, `on ${jour(r.debut)}`) : t(`du ${jour(r.debut)} au ${jour(r.fin)}`, `from ${jour(r.debut)} to ${jour(r.fin)}`)) : "";
  return (
    <main className="page rapport">
      <h1>
        {r.suspects.length
          ? t(`${pluriel(r.suspects.length, "visiteur louche", "visiteurs louches")} sur ${nombre(r.visiteurs)}`, `${pluriel(r.suspects.length, "shady visitor", "shady visitors")} out of ${nombre(r.visiteurs)}`)
          : t("Personne n'a essayé d'entrer", "Nobody tried to break in")}
      </h1>
      <p className="intro">
        {t(`Le gardien a lu ${pluriel(r.lues, "visite", "visites")} ${periode}.`, `The guard read ${pluriel(r.lues, "visit", "visits")} ${periode}.`)}{" "}
        {r.attaques > 0 && t(`${pluriel(r.attaques, "était une attaque", "étaient des attaques")}.`, `${pluriel(r.attaques, "was an attack", "were attacks")}.`)}{" "}
        {r.illisibles > 0 && t(`${pluriel(r.illisibles, "ligne n'a pas pu être lue", "lignes n'ont pas pu être lues")}.`, `${pluriel(r.illisibles, "line could not be read", "lines could not be read")}.`)}
      </p>
      {exemple && <p>{t("C'est le journal d'exemple : de vraies demandes, mais des adresses IP et des heures inventées.", "This is the sample log: real requests, but made-up IP addresses and times.")}</p>}

      {!r.suspects.length && <p>{t("Il n'a rien vu de louche dans ce journal. Il peut se tromper : la page La méthode dit ce qu'il rate.", "He saw nothing shady in this log. He can be wrong: the How it works page says what he misses.")}</p>}

      {servies.length > 0 && (
        <section>
          <h2>{t("À regarder en premier", "Look at these first")}</h2>
          <p>{t("Le site a servi une page à ces demandes. Ça ne prouve pas que l'attaque a marché, mais c'est là qu'il faut vérifier.", "The site served a page to these requests. It does not prove the attack worked, but this is where to check.")}</p>
          <ul className="demandes">
            {servies.slice(0, 5).flatMap((s) =>
              s.exemples
                .filter((e) => e.statut >= 200 && e.statut < 300)
                .slice(0, 1)
                .map((e) => (
                  <li key={s.ip}>
                    <strong translate="no">{s.ip}</strong>
                    <Passage avis={e} methode={e.methode} />
                  </li>
                )),
            )}
          </ul>
        </section>
      )}

      {r.suspects.length > 0 && (
        <>
          <section>
            <h2>{t("Qui a essayé d'entrer", "Who tried to break in")}</h2>
            <ol className="suspects">
              {montres.map((s) => (
                <Fiche key={s.ip} s={s} />
              ))}
            </ol>
            {r.suspects.length > montres.length && (
              <button type="button" className="discret" onClick={() => setTous(true)}>
                {t(`Voir les ${nombre(r.suspects.length)}`, `See all ${nombre(r.suspects.length)}`)}
              </button>
            )}
          </section>
          <div className="deux">
            <section>
              <h2>{t("Ce qu'ils cherchaient", "What they were after")}</h2>
              <Barres valeurs={tries(r.parFait).filter(([f]) => !CONDUITES.includes(f))} />
            </section>
            {r.attaques > 0 && <Heures heures={r.parHeure} />}
          </div>
          <Bloquer suspects={r.suspects} />
        </>
      )}
      <p>
        <Link to="/journal" className="bouton">
          {t("Lire un autre journal", "Read another log")}
        </Link>
      </p>
    </main>
  );
}

function Fiche({ s }: { s: Suspect }) {
  const liste = faits();
  const t3 = tries(s.faits);
  const conduite = t3.find(([f]) => CONDUITES.includes(f))?.[0];
  const principal = t3.find(([f]) => !CONDUITES.includes(f))?.[0] ?? conduite!;
  return (
    <li>
      <img src={`/images/${liste[principal].image}.webp`} alt="" loading="lazy" />
      <div>
        <h3 translate="no">{s.ip}</h3>
        <p>
          {pluriel(s.visites, t("visite", "visit"), t("visites", "visits"))}
          {s.premier !== null && `, ${jour(s.premier)}`}
        </p>
        <ul>
          {t3.map(([f, n]) => (
            <li key={f}>
              {liste[f].nom}
              {!CONDUITES.includes(f) && `, ${t(`${nombre(n)}\u00a0fois`, n === 1 ? "once" : `${nombre(n)}\u00a0times`)}`}
            </li>
          ))}
        </ul>
        <details>
          <summary>{t("Voir ce qu'il a fait", "See what he did")}</summary>
          {s.exemples.map((e) => (
            <div key={e.classe} className="exemple">
              <Passage avis={e} methode={e.methode} />
              <p>{ilVeut(e.classe)}</p>
              <p>{reponse(e.statut)}</p>
              <p>{liste[e.classe].faire}</p>
            </div>
          ))}
          {conduite && (
            <div className="exemple">
              <p>{ilVeut(conduite)}</p>
              <p>{liste[conduite].faire}</p>
            </div>
          )}
        </details>
      </div>
    </li>
  );
}

function Barres({ valeurs }: { valeurs: [Fait, number][] }) {
  const liste = faits();
  const haut = Math.max(1, ...valeurs.map((v) => v[1]));
  return (
    <ul className="barres">
      {valeurs.map(([f, n]) => (
        <li key={f}>
          <span>{liste[f].nom}</span>
          <b>{nombre(n)}</b>
          <i style={{ width: `${(100 * n) / haut}%` }} />
        </li>
      ))}
    </ul>
  );
}

function Heures({ heures }: { heures: number[] }) {
  const haut = Math.max(...heures);
  const pire = heures.indexOf(haut);
  const h = (n: number) => t(`${n} h`, `${n}:00`);
  return (
    <section>
      <h2>{t("À quelle heure ils passent", "What time they come")}</h2>
      <p>{t(`Surtout vers ${h(pire)}, à l'heure du serveur : ${pluriel(haut, "attaque", "attaques")}.`, `Mostly around ${h(pire)}, server time: ${pluriel(haut, "attack", "attacks")}.`)}</p>
      <div className="heures" role="img" aria-label={heures.map((n, i) => (n ? `${h(i)} : ${n}` : "")).filter(Boolean).join(", ")}>
        {heures.map((n, i) => (
          <i key={h(i)} style={{ height: `${n ? Math.max(3, (100 * n) / haut) : 0}%` }} title={`${h(i)} : ${nombre(n)}`} />
        ))}
      </div>
      <div className="axe" aria-hidden="true">
        {[0, 6, 12, 18].map((n) => (
          <span key={n}>{h(n)}</span>
        ))}
      </div>
    </section>
  );
}

function Bloquer({ suspects }: { suspects: Suspect[] }) {
  const [copie, setCopie] = useState<"non" | "oui" | "rate">("non");
  const texte = suspects.map((s) => `deny ${s.ip};`).join("\n");
  const copier = () =>
    navigator.clipboard.writeText(texte).then(
      () => setCopie("oui"),
      () => setCopie("rate"),
    );
  return (
    <section>
      <h2>{t("Bloquer ces adresses", "Block these addresses")}</h2>
      <p>
        {t("Voici les lignes à donner à la personne qui s'occupe de ton serveur nginx. Une adresse peut être partagée par plusieurs personnes : vérifie la liste avant. Et mets ton site à jour dans tous les cas, le prochain voleur viendra d'une autre adresse.", "Here are the lines to give to whoever looks after your nginx server. An address can be shared by several people: check the list first. And update your site in any case, the next burglar will come from another address.")}
      </p>
      <pre translate="no">{texte}</pre>
      <button type="button" className="bouton" onClick={copier}>
        {t("Copier la liste", "Copy the list")}
      </button>
      <span role="status" className="copie">
        {copie === "oui" ? t("Liste copiée", "List copied") : copie === "rate" ? t("La copie est refusée par le navigateur. Sélectionne la liste à la main.", "The browser refused to copy. Select the list by hand.") : ""}
      </span>
    </section>
  );
}
