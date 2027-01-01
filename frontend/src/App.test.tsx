import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { App } from "./App";
import { Releve } from "./gardien/rapport";
import { poser } from "./lib/analyse";
import { changerLangue } from "./lib/langue";
import { faits } from "./lib/textes";
import { vraiModele } from "./test/modele";

const lireExemple = () => {
  const r = new Releve(vraiModele());
  for (const l of readFileSync("public/donnees/exemple.log", "utf8").split("\n")) r.ligne(l);
  return r.finir("exemple.log");
};
const ouvrir = (page: string) =>
  render(
    <MemoryRouter initialEntries={[page]}>
      <App />
    </MemoryRouter>,
  );

beforeEach(() => {
  changerLangue("fr");
  poser({ etape: "vide" });
  // Les fichiers du site, lus sur le disque
  vi.stubGlobal("fetch", (u: string) => Promise.resolve(new Response(readFileSync(`public${u}`))));
  vi.stubGlobal("Worker", class {
    postMessage() {}
    terminate() {}
  });
  vi.stubGlobal("scrollTo", () => {});
});
afterEach(cleanup);

test("le premier visiteur est jugé, et on peut faire une pause", async () => {
  ouvrir("/");
  expect(await screen.findByText("Ce qu’il a demandé")).toBeVisible();
  const pause = screen.getByRole("button", { name: "Pause" });
  await userEvent.click(pause);
  expect(screen.getByRole("button", { name: "Reprendre" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "Visiteur suivant" }));
  expect(screen.getByRole("button", { name: "Visiteur suivant" })).toBeDisabled();
});

test("une panne se dit, et on peut réessayer", async () => {
  const vrai = globalThis.fetch;
  vi.stubGlobal("fetch", (u: string) => (u.includes("file") ? Promise.reject(new Error("coupé")) : vrai(u)));
  ouvrir("/");
  await screen.findByRole("heading", { name: "La porte est coincée" });
  vi.stubGlobal("fetch", vrai);
  await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByText("Ce qu’il a demandé")).toBeVisible();
});

test("le journal d'exemple : sept visiteurs louches, retrouvés un par un", () => {
  const r = lireExemple();
  expect(r.illisibles).toBe(0);
  expect(r.suspects.map((s) => s.ip).sort()).toEqual(["198.51.100.200", "198.51.100.66", "198.51.100.7", "203.0.113.150", "203.0.113.24", "203.0.113.81", "203.0.113.99"]);
  expect(r.suspects[0].ip).toBe("203.0.113.24");
  expect(r.suspects.find((s) => s.ip === "198.51.100.200")!.faits).toEqual({ passe: 1 });
  expect(r.parHeure.reduce((a, b) => a + b)).toBe(r.attaques);
});

test("le rapport montre qui, quoi, et la liste à bloquer", () => {
  poser({ etape: "pret", rapport: lireExemple(), exemple: true });
  ouvrir("/rapport");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("7 visiteurs louches sur");
  expect(screen.getByText(/deny 203\.0\.113\.24;/)).toBeVisible();
  expect(screen.getAllByText("Voir ce qu’il a fait")).toHaveLength(7);
});

test("un rapport vide invite à donner un journal", () => {
  ouvrir("/rapport");
  expect(screen.getByRole("link", { name: "Donner un journal" })).toHaveAttribute("href", "/journal");
});

test("l'essai libre répond à ce qu'on écrit", async () => {
  ouvrir("/methode");
  expect(await screen.findByRole("heading", { name: /cambrioleur/ })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "/recherche?q=l'été à Dakar" }));
  expect(screen.getByRole("heading", { name: "C’est un client" })).toBeVisible();
});

test("tout change de langue", async () => {
  ouvrir("/journal");
  await userEvent.click(screen.getByRole("button", { name: "English" }));
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hand the guard your log");
  expect(document.documentElement.lang).toBe("en");
  for (const f of Object.values(faits())) expect(`${f.nom}${f.voulait}${f.faire}`).not.toMatch(/[éèàç]/);
});
