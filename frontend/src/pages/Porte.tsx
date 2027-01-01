import { useEffect, useMemo, useState } from "react";
import { Gardien, type Pose } from "../composants/Gardien";
import { Passage } from "../composants/Passage";
import { chargerModele, type Modele } from "../gardien/modele";
import { estRobot, juger, type Avis } from "../gardien/visite";
import { useFile } from "../lib/file";
import { t } from "../lib/langue";
import { faits, reponse, titreVoleur } from "../lib/textes";
import { useTon } from "../lib/ton";

interface Brut {
  m: string;
  u: string;
  s: number;
  r: string;
  a: string;
  /** La famille d'après les données, pour dire quand le gardien se trompe. */
  f: string;
}
interface Visiteur {
  methode: string;
  statut: number;
  avis: Avis;
  robot: boolean;
  juste: boolean;
  image: string;
}
const CLIENTS = ["c-cliente", "c-etudiante", "c-monsieur", "c-passant"];

function preparer(file: Brut[], m: Modele): Visiteur[] {
  const images = faits();
  let n = 0;
  return file.map((b) => {
    const avis = juger({ ip: "", quand: null, heure: -1, methode: b.m, url: b.u, statut: b.s, referent: b.r, agent: b.a }, m);
    const robot = avis.classe === "client" && estRobot(b.a);
    const image = avis.classe !== "client" ? images[avis.classe].image : robot ? "c-robot" : CLIENTS[n++ % CLIENTS.length];
    return { methode: b.m, statut: b.s, avis, robot, image, juste: (avis.classe === "client") === (b.f === "client") };
  });
}

export function Porte() {
  const [file, setFile] = useState<Visiteur[] | "erreur" | null>(null);
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let ici = true;
    Promise.all([chargerModele(), fetch("/donnees/file.json").then((r) => (r.ok ? (r.json() as Promise<Brut[]>) : Promise.reject(new Error(String(r.status)))))])
      .then(([m, f]) => ici && setFile(preparer(f, m)))
      .catch(() => ici && setFile("erreur"));
    return () => {
      ici = false;
    };
  }, [essai]);

  if (file === "erreur")
    return (
      <main className="porte">
        <div className="scene">
          <Gardien pose="base" />
        </div>
        <section className="explication">
          <h1>{t("La porte est coincée", "The door is stuck")}</h1>
          <p>{t("Les visiteurs n'ont pas pu être chargés. Vérifie ta connexion, puis réessaie.", "The visitors could not be loaded. Check your connection, then try again.")}</p>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              setFile(null);
              setEssai((n) => n + 1);
            }}
          >
            {t("Réessayer", "Try again")}
          </button>
        </section>
      </main>
    );
  return <File file={file} />;
}

function File({ file }: { file: Visiteur[] | null }) {
  const total = file?.length ?? 0;
  const { i, phase, pause, suivant, basculer } = useFile(total, (k) => file![k].avis.classe !== "client");
  const a = (k: number) => file![k % total];
  // Pendant qu'un nouveau visiteur marche, l'explication reste sur celui qui s'en va
  const montre = file && a(phase === "verdict" ? i : i - 1);
  const voleur = montre?.avis.classe !== "client";
  useTon(montre && voleur ? "danger" : "calme");

  const [the, boire] = useState(false);
  useEffect(() => {
    boire(false);
    if (phase !== "verdict" || voleur) return;
    const m = setTimeout(() => boire(true), 2600);
    return () => clearTimeout(m);
  }, [phase, voleur, i]);
  const pose: Pose = !file ? "the" : phase === "regarde" ? "base" : voleur ? "severe" : the ? "the" : "accueil";

  // Les images des prochains visiteurs arrivent avant eux
  const prochain = file ? a(i + 4).image : null;
  useEffect(() => {
    if (prochain) new Image().src = `/images/${prochain}.webp`;
  }, [prochain]);
  useEffect(() => {
    new Image().src = "/images/v-fuite.webp";
  }, []);

  const places = useMemo(() => [-1, 0, 1, 2, 3], []);
  return (
    <main className="porte">
      <div className="scene" data-phase={phase}>
        {file &&
          places
            .filter((p) => i + p >= 0 && (p >= 0 || phase !== "verdict"))
            .map((p) => {
              const v = a(i + p);
              const parti = p < 0 ? (v.avis.classe === "client" ? "entre" : "fuit") : undefined;
              return (
                <div key={i + p} className="visiteur" data-place={p} data-parti={parti} style={{ "--retard": `${((i + p) * 37) % 5}` } as React.CSSProperties}>
                  <img src={`/images/${parti === "fuit" ? "v-fuite" : v.image}.webp`} alt="" />
                </div>
              );
            })}
        <Gardien pose={pose} />
      </div>
      <section className="explication" aria-live={pause ? "polite" : "off"}>
        {montre ? <Verdict v={montre} key={phase === "verdict" ? i : i - 1} /> : <Attente />}
        <div className="boutons">
          <button type="button" className="bouton" onClick={suivant} disabled={!file || phase !== "verdict"}>
            {t("Visiteur suivant", "Next visitor")}
          </button>
          <button type="button" className="discret" onClick={basculer} disabled={!file} aria-pressed={pause}>
            {pause ? t("Reprendre", "Resume") : "Pause"}
          </button>
        </div>
      </section>
      <p className="legende">{t("De vraies demandes reçues par un site web en juillet 2020, rejouées ici. Les voleurs sont plus nombreux que dans la vie normale d'un site.", "Real requests received by a website in July 2020, replayed here. There are more burglars than in a site's normal life.")}</p>
    </main>
  );
}

const Attente = () => (
  <div className="verdict">
    <h1>{t("Le gardien s'installe", "The guard is settling in")}</h1>
    <p>{t("Il apprend à reconnaître les voleurs. Ça prend une seconde.", "He is learning to spot burglars. It takes a second.")}</p>
  </div>
);

function Verdict({ v }: { v: Visiteur }) {
  const { classe } = v.avis;
  const voleur = classe === "client" ? null : faits()[classe];
  return (
    <div className="verdict">
      <h1>{classe !== "client" ? titreVoleur(classe) : v.robot ? t("C'est un robot poli", "It's a polite robot") : t("C'est un client", "It's a customer")}</h1>
      <h2>{t("Ce qu'il a demandé", "What he asked for")}</h2>
      <Passage avis={v.avis} methode={v.methode} />
      <h2>{t("Ce qu'il voulait", "What he wanted")}</h2>
      <p>{voleur?.voulait ?? (v.robot ? t("Lire les pages, comme le font les moteurs de recherche.", "Read the pages, as search engines do.") : t("Voir une page du site.", "See a page of the site."))}</p>
      <h2>{t("Ce que tu dois faire", "What you should do")}</h2>
      <p>{voleur?.faire ?? t("Rien, il est le bienvenu.", "Nothing, he is welcome.")}</p>
      {voleur && v.statut >= 200 && v.statut < 300 && <p>{reponse(v.statut)}</p>}
      {!v.juste && <p className="erreur-gardien">{voleur ? t("Ici, le gardien s'est trompé : c'était un simple client.", "Here the guard was wrong: it was just a customer.") : t("Ici, le gardien s'est trompé : c'était un voleur.", "Here the guard was wrong: it was a burglar.")}</p>}
    </div>
  );
}
