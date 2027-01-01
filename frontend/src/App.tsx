import { useEffect } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import { changerLangue, t, titrer, useLangue, type Langue } from "./lib/langue";
import { Journal } from "./pages/Journal";
import { Methode } from "./pages/Methode";
import { Porte } from "./pages/Porte";
import { RapportPage } from "./pages/RapportPage";

const pages = () => [
  ["/", t("La porte", "The door")],
  ["/journal", t("Mon journal", "My log")],
  ["/rapport", t("Le rapport", "The report")],
  ["/methode", t("La méthode", "How it works")],
];

export function App() {
  const langue = useLangue();
  const { pathname } = useLocation();
  const nom = pages().find(([p]) => p === pathname)?.[1];
  useEffect(() => {
    titrer(`${nom && pathname !== "/" ? `${nom}, ` : ""}Gaïndé${pathname === "/" ? t(", le gardien du resto", ", the restaurant's guard") : ""}`, t("Un vieux gardien lit le journal de ton site web, reconnaît les attaques et les explique avec des mots simples.", "An old guard reads your website's log, spots the attacks and explains them in plain words."));
  }, [langue, nom, pathname]);
  useEffect(() => {
    window.scrollTo(0, 0); // certains navigateurs renvoient une promesse, que React prendrait pour un ménage à faire
  }, [pathname]);
  return (
    <>
      <header className="barre">
        <NavLink to="/" className="logo">
          Gaïndé
        </NavLink>
        <nav aria-label={t("Pages", "Pages")}>
          {pages().map(([vers, mot]) => (
            <NavLink key={vers} to={vers} end data-mot={mot}>
              {mot}
            </NavLink>
          ))}
        </nav>
        <div className="langues">
          {(["fr", "en"] as Langue[]).map((l) => (
            <button type="button" key={l} lang={l} aria-pressed={langue === l} data-mot={l === "fr" ? "Français" : "English"} onClick={() => changerLangue(l)}>
              {l === "fr" ? "Français" : "English"}
            </button>
          ))}
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Porte />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/rapport" element={<RapportPage />} />
        <Route path="/methode" element={<Methode />} />
        <Route path="*" element={<Perdu />} />
      </Routes>
    </>
  );
}

const Perdu = () => (
  <main className="page vide">
    <h1>{t("Cette porte n'existe pas", "This door does not exist")}</h1>
    <NavLink to="/" className="bouton">
      {t("Retourner à l'entrée", "Back to the entrance")}
    </NavLink>
  </main>
);
