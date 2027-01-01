import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gardien } from "../composants/Gardien";
import { analyser, analyserExemple, arreter, preparer, useAnalyse } from "../lib/analyse";
import { t } from "../lib/langue";
import { nombre, pluriel } from "../lib/textes";
import { useTon } from "../lib/ton";

const erreurs = () => ({
  format: t("Ce fichier ne ressemble pas à un journal de serveur web. Chaque ligne doit commencer par une adresse IP, puis une date entre crochets.", "This file does not look like a web server log. Each line should start with an IP address, then a date in square brackets."),
  fichier: t("Ce fichier n'a pas pu être lu jusqu'au bout. S'il est compressé, son nom doit finir par .gz.", "This file could not be read to the end. If it is compressed, its name must end in .gz."),
  modele: t("Le gardien n'a pas pu être chargé. Vérifie ta connexion, puis réessaie.", "The guard could not be loaded. Check your connection, then try again."),
  exemple: t("Le journal d'exemple n'a pas pu être chargé. Vérifie ta connexion, puis réessaie.", "The sample log could not be loaded. Check your connection, then try again."),
});

export function Journal() {
  const etat = useAnalyse();
  const aller = useNavigate();
  const [dessus, setDessus] = useState(false);
  const [colle, setColle] = useState("");
  const choix = useRef<HTMLInputElement>(null);
  const lancee = useRef(false);
  useTon(etat.etape === "erreur" ? "danger" : "calme");

  useEffect(() => void preparer(), []);
  // Dès que le rapport est prêt, on l'ouvre, mais seulement si c'est cette page qui l'a demandé
  useEffect(() => {
    if (etat.etape === "pret" && lancee.current) void aller("/rapport");
  }, [etat, aller]);
  const lancer = (f: () => void) => {
    lancee.current = true;
    f();
  };
  const prendre = (f: File | undefined) => f && lancer(() => analyser(f, f.name));

  return (
    <main className="journal">
      <Gardien pose={etat.etape === "erreur" ? "severe" : etat.etape === "lecture" ? "base" : "the"} />
      <div>
        <h1>{t("Donne ton journal au gardien", "Hand the guard your log")}</h1>
        <p className="intro">
          {t("Ton site écrit chaque visite dans un fichier, le journal. Le gardien le lit ligne par ligne et te dit qui a essayé d'entrer.", "Your site writes every visit in a file, the log. The guard reads it line by line and tells you who tried to break in.")}
        </p>
        {etat.etape === "lecture" ? (
          <section className="lecture" aria-live="polite">
            <h2>{t("Il lit…", "He is reading…")}</h2>
            <progress max={1} value={Math.min(1, etat.part)} aria-label={t("Lecture du journal", "Reading the log")} />
            <p>{pluriel(etat.lues, t("visite lue", "visit read"), t("visites lues", "visits read"))}</p>
            <button type="button" className="discret" onClick={arreter}>
              {t("Arrêter", "Stop")}
            </button>
          </section>
        ) : (
          <>
            {etat.etape === "erreur" && (
              <p role="alert" className="alerte">
                {erreurs()[etat.raison]}
              </p>
            )}
            <section
              className="depot"
              data-dessus={dessus || undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setDessus(true);
              }}
              onDragLeave={() => setDessus(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDessus(false);
                prendre(e.dataTransfer.files[0]);
              }}
            >
              <p>{t("Glisse ton fichier access.log ici. Un fichier .gz marche aussi.", "Drop your access.log file here. A .gz file works too.")}</p>
              <div className="boutons">
                <button type="button" className="bouton" onClick={() => choix.current?.click()}>
                  {t("Choisir un fichier", "Choose a file")}
                </button>
                <button type="button" className="discret" onClick={() => lancer(() => void analyserExemple())}>
                  {t("Essayer avec un exemple", "Try a sample")}
                </button>
              </div>
              <input ref={choix} type="file" hidden aria-label={t("Fichier journal", "Log file")} onChange={(e) => prendre(e.target.files?.[0])} />
            </section>
            <details>
              <summary>{t("Ou coller quelques lignes", "Or paste a few lines")}</summary>
              <textarea value={colle} onChange={(e) => setColle(e.target.value)} rows={6} spellCheck={false} aria-label={t("Lignes du journal", "Log lines")} placeholder='203.0.113.9 - - [04/May/2026:10:00:00 +0200] "GET /menu HTTP/1.1" 200 512 "-" "Mozilla/5.0"' />
              <button type="button" className="bouton" disabled={!colle.trim()} onClick={() => lancer(() => analyser(new Blob([colle]), t("lignes collées", "pasted lines")))}>
                {t("Lire ces lignes", "Read these lines")}
              </button>
            </details>
            <details>
              <summary>{t("Où trouver ce fichier ?", "Where do I find this file?")}</summary>
              <p>{t("Chez ton hébergeur, cherche « journaux d'accès » ou « logs » dans l'espace d'administration du site.", "With your web host, look for “access logs” in the site's admin area.")}</p>
              <p translate="no">nginx : /var/log/nginx/access.log</p>
              <p translate="no">Apache : /var/log/apache2/access.log</p>
            </details>
            {etat.etape === "pret" && (
              <p>
                <Link to="/rapport" className="lien">
                  {t(`Revoir le rapport de ${etat.rapport.nom}, ${nombre(etat.rapport.lues)} visites`, `See the report on ${etat.rapport.nom} again, ${nombre(etat.rapport.lues)} visits`)}
                </Link>
              </p>
            )}
          </>
        )}
        <h2>{t("Ton journal reste chez toi", "Your log stays with you")}</h2>
        <p>
          {t("Il contient les adresses IP de tes clients. Le gardien travaille dans ton navigateur : rien n'est envoyé, rien n'est gardé. Quand cette page est ouverte, tu peux même couper internet avant de choisir ton fichier.", "It contains your customers' IP addresses. The guard works inside your browser: nothing is sent, nothing is kept. Once this page is open, you can even go offline before choosing your file.")}
        </p>
      </div>
    </main>
  );
}
