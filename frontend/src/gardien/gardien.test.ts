import { readFileSync } from "node:fs";
import { vraiModele } from "../test/modele";
import { Conduites } from "./conduite";
import { lire } from "./journal";
import { aplatir, decoder } from "./texte";
import { juger, jugerAdresse } from "./visite";

const m = vraiModele();

test("donne exactement les mêmes réponses que la version Python", () => {
  const cas = JSON.parse(readFileSync("../tests/cas_communs.json", "utf8")) as { ligne: string; classe: string; note: number; ou: string }[];
  expect(cas.length).toBeGreaterThan(300);
  for (const c of cas) {
    const a = juger(lire(c.ligne)!, m);
    expect([c.ligne, a.classe, a.ou]).toEqual([c.ligne, c.classe, c.ou]);
    expect(Math.abs(a.note - c.note)).toBeLessThan(0.0002);
  }
});

test("les positions ramènent au texte affiché", () => {
  const p = aplatir("/Menu?id=12345'+OR+1%3D1&x=c88a75c6-b439-3e82-99dd-0aca7c568b15&y=Fin");
  expect(p.plat).toBe("/menu?id=0' or 0=0&x=u&y=fin");
  expect(p.ou.length).toBe(p.plat.length + 1);
  expect(p.clair.slice(p.ou[p.plat.indexOf("' or")], p.ou[p.plat.indexOf("&x")])).toBe("' OR 1=1");
  expect(p.clair.slice(p.ou[p.plat.indexOf("fin")])).toBe("Fin");
  expect(decoder("%252527")).toBe("'");
});

test.each([
  ["/menu?plat=12'+UNION+SELECT+login,pass+FROM+users--+", "base", "UNION SELECT"],
  ["/telecharger?fichier=../../../../etc/passwd", "fichiers", "etc/passwd"],
  ["/recherche?q=<script>alert(1)</script>", "script", "script"],
  ["/.env", "fichiers", ".env"],
  ["/http://ailleurs.example/", "ailleurs", "ailleurs.example"],
])("surligne le passage suspect de %s", (url, classe, attendu) => {
  const a = jugerAdresse(url, m);
  expect(a.classe).toBe(classe);
  expect(a.texte.slice(...a.passage!)).toContain(attendu);
});

test("laisse entrer les clients, même avec une apostrophe", () => {
  for (const u of ["/", "/menu?q=l'été", "/reservation?nom=O'Brien&personnes=4", "/recherche?q=poulet+%26+riz"]) expect(jugerAdresse(u, m).classe).toBe("client");
});

test("reconnaît une fouille, mais pas un robot qui suit des liens cassés", () => {
  const c = new Conduites();
  const v = (ip: string, i: number, statut: number, methode = "GET", url = `/p${i}`) => c.noter({ ip, quand: i * 1000, heure: 0, methode, url, statut, referent: "", agent: "" });
  for (let i = 0; i < 12; i++) {
    v("fouineur", i, 404);
    v("robot", i, i % 2 ? 404 : 200);
    v("devineur", i, 200, "POST", "/connexion");
  }
  expect(c.avis("fouineur")).toEqual(["fouille"]);
  expect(c.avis("robot")).toEqual([]);
  expect(c.avis("devineur")).toEqual(["passe"]);
});
