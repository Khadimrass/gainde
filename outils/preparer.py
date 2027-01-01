"""Construit les jeux d'entraînement et d'examen dans donnees/travail (non versionné).

Sources à télécharger avant (voir donnees/LISEZMOI.md) :
  python outils/preparer.py SRBH_FIX.csv CHEMIN/coreruleset CHEMIN/apache_logs
"""

import collections
import glob
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote, quote_plus

import numpy as np
import pandas as pd
import yaml

sys.path.insert(0, str(Path(__file__).parents[1]))
from gainde.journal import lire  # noqa: E402
from gainde.texte import aplatir, decoder  # noqa: E402

SORTIE = Path(__file__).parents[1] / "donnees" / "travail"
CAPEC = {
    "66 - SQL Injection": "base",
    "126 - Path Traversal": "fichiers",
    "88 - OS Command Injection": "commande",
    "242 - Code Injection": "code",
    "194 - Fake the Source of Data": "ailleurs",
    "34 - HTTP Response Splitting": "reponse",
}
CRS = {930: "fichiers", 932: "commande", 933: "code", 934: "code", 941: "script", 942: "base", 944: "code"}


def pile(cle: str, n: int = 100) -> int:
    """Un tirage stable : la même clé tombe toujours du même côté."""
    return int(hashlib.sha256(cle.encode()).hexdigest()[:8], 16) % n


def noyau(url: str, connus: set[str]) -> str:
    """Ce qui reste d'une adresse quand on retire les pages du site : la charge de l'attaque."""
    d = re.sub(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", "u", decoder(url))
    reste = [m for m in re.split(r"(?<![/.])/(?![/.])|[?&]", d) if m and m not in connus and not re.fullmatch(r"[\w.\-]+(=[\w.\-,]*)?", m)]
    r = re.sub(r"^[\w.\-]+(?=\W)", "", " ".join(reste))
    return re.sub(r"[0-9]+", "0", r).strip()


MOTS_SQL = set(
    "and or select union all null sleep from where in not like having order by group as case when then else end concat char chr print waitfor delay exec cat etc passwd insert into update drop table information_schema".split()
)


def famille(n: str) -> str:
    """Les outils changent des mots au hasard à chaque essai. Ici, ils comptent pour une seule forme."""
    f = re.sub(r"[a-z_]{3,}", lambda m: m[0] if m[0] in MOTS_SQL else "x", n.lower())
    f = re.sub(r"0x[0-9a-f]+|\b[0-9a-z]*[0-9][0-9a-z]*\b", "0", f)
    return re.sub(r"(null[ ,]*)+", "null", re.sub(r"\s+", " ", f))[:160]


# Là où l'étiquette d'origine se trompe visiblement de famille, la forme de l'attaque décide
CORRECTIONS = [
    (r"<\s*script|onmouseover|onerror|javascript:", "script"),
    (r"set-cookie", "reponse"),
    (r"print\s*\(\s*chr|\$\{@|<!--#exec|allow_url_include", "code"),
    (r"[;&|`\n]\s*(?:cat|sleep|ls|id|whoami|timeout)\b(?!\s*\()|\(\)\s*\{", "commande"),
    (r"(?:https?|url=|www\.google\.|owasp\.org)", "ailleurs"),
    (r"\.\.[/\\\\]|etc/passwd|^/*etc$|win\.ini|web-inf", "fichiers"),
]


SAGE = re.compile(r"(?!.*(?:/\.|etc/|owasp|google))(?:/[\w.\-~]+)*/?(?:\?[\w=&.,:\-/\[\]@ ]*)?", re.S)


def srbh(chemin: str) -> pd.DataFrame:
    d = pd.read_csv(chemin, dtype=str, keep_default_na=False)
    d["normal"] = d["000 - Normal"] == "1"
    sain = d[d.normal & ~d.timestamp.str.contains("1[789]/Jul/2020")]
    connus = {m for u in sain.request_http_request.unique() for m in re.split(r"[/?&]", u)}
    d["noyau"] = d.request_http_request.map({u: noyau(u, connus) for u in d.request_http_request.unique()})
    lignes, vus = [], collections.Counter()
    # Un noyau vu dans plusieurs catégories prend la plus fréquente ; s'il n'y en a pas de nette, on l'écarte
    for n, g in d[d.noyau != ""].groupby("noyau", sort=False):
        voix = collections.Counter({c: int((g[k] == "1").sum()) for k, c in CAPEC.items()})
        classe, v = voix.most_common(1)[0]
        forcee = next((c for motif, c in CORRECTIONS if re.search(motif, n, re.I)), None)
        if forcee:
            classe = forcee
        elif v < 0.5 * len(g) or v <= sum(voix.values()) * 0.6:
            continue
        if classe == "ailleurs" or n.startswith("{{"):  # un site étranger collé dans l'adresse relève d'une règle simple, et un lien cassé n'est pas une attaque
            continue
        if len(re.findall(r"\W", n)) < 3:  # un guillemet seul n'est pas encore une attaque
            continue
        for u in g.request_http_request.drop_duplicates().sample(frac=1, random_state=0)[:6]:
            if vus[famille(n)] < 40:  # une forme répétée mille fois n'apprend rien de plus
                vus[famille(n)] += 1
                lignes.append((u, classe, famille(n), "srbh"))
    # Les jumeaux sains : les mêmes adresses, sans charge. Sans elles, le modèle accuse les dossiers où les outils ont frappé
    propres = d[(d.noyau == "") & (d["310 - Scanning for Vulnerable Software"] == "0")].request_http_request.unique()
    for u in propres:
        if not SAGE.fullmatch(decoder(u)):  # un reste d'attaque que le découpage n'a pas vu
            continue
        lignes.append((u, "client", "sain " + re.sub(r"[0-9a-f-]{20,}|[0-9]+", "0", u)[:60], "srbh"))
    return pd.DataFrame(lignes, columns=["texte", "classe", "groupe", "source"])


def crs(racine: str) -> pd.DataFrame:
    niveau = {}
    for f in glob.glob(f"{racine}/rules/*.conf"):
        for bloc in re.split(r"\n(?=SecRule|SecAction)", Path(f).read_text("utf8")):
            i, p = re.search(r"id:(\d{6})", bloc), re.search(r"paranoia-level/(\d)", bloc)
            if i and p:
                niveau[int(i[1])] = int(p[1])
    lignes = []
    for f in sorted(glob.glob(f"{racine}/tests/regression/tests/REQUEST-9[34]*/*.yaml")):
        d = yaml.safe_load(Path(f).read_text("utf8"))
        if not d or "tests" not in d or d["rule_id"] // 1000 not in CRS or niveau.get(d["rule_id"], 9) > 2:
            continue
        for t in d["tests"]:
            if len(t["stages"]) != 1:
                continue
            e, s = t["stages"][0]["input"], t["stages"][0]["output"].get("log", {})
            vise, ecarte = d["rule_id"] in s.get("expect_ids", []), d["rule_id"] in s.get("no_expect_ids", [])
            corps = e.get("data") if isinstance(e.get("data"), str) else ""
            uri = str(e.get("uri", "/"))
            if corps and re.fullmatch(r"[\w.\-\[\]]+=[^\n]*", corps.strip()) and "&" not in corps:
                uri, corps = uri + "?" + corps.strip(), ""  # le même essai, envoyé dans l'adresse
            if corps or uri in ("/", "/get", "/post") or not (vise or ecarte):
                continue
            if vise:
                lignes.append((uri, CRS[d["rule_id"] // 1000], f"crs {d['rule_id']}", f"crs{niveau[d['rule_id']]}"))
            elif not re.search(r"expect_ids", json.dumps(s).replace("no_expect_ids", "")):
                lignes.append((uri, "client?", f"crs {d['rule_id']}", f"crs{niveau[d['rule_id']]}"))
    return pd.DataFrame(lignes, columns=["texte", "classe", "groupe", "source"])


PAGES = "menu carte reservation contact a-propos livraison commande panier compte connexion recettes plats desserts boissons traiteur groupe avis horaires acces blog actualites galerie evenements cadeaux fidelite emplois mentions-legales cgv en/menu en/booking tr/menu tr/rezervasyon".split()
MOTS = """thieboudienne|yassa poulet|mafé|pastels|dibi d'agneau|crevettes à l'ail|poisson braisé|jus de bissap|thé à la menthe|l'été à Dakar|menu "découverte"|plats < 15 €|2 + 1 offert|sel & poivre|sans gluten|végétarien|O'Brien|D'Angelo|aujourd'hui|select menu|union des commerçants|drop-off|order by phone|table 4 personnes|script de la pièce|cat food|insert coin|what's new|rock 'n' roll|50% de réduction|c'est quoi ?|où êtes-vous ?|köfte|şiş kebap|çorba|İzmit|attiéké; alloco|(nouveau) burger|prix: 12,50|fish & chips|crème brûlée|anniversaire 30 ans|menu du jour -- midi|from paris with love|where to eat|like à la maison|null|admin|root beer|sleep well|etc.|windows|home sweet home|exec chef|print menu|echo bay|passe-partout|and/or|all you can eat|set menu|delete my account|update booking|create account""".split(
    "|"
)
PHRASES = (Path(__file__).parents[1] / "donnees" / "phrases.txt").read_text("utf8").splitlines()
CLES = "q s recherche search query nom name ville plat categorie date heure personnes note message page tri".split()


def inventees() -> pd.DataFrame:
    """Des adresses ordinaires de site de restaurant, écrites pour l'entraînement seulement.

    Les journaux publics manquent de recherches avec apostrophes ou guillemets : sans elles, le modèle
    prendrait « l'été » pour une attaque."""
    h = np.random.default_rng(0)
    code = lambda m: (quote_plus if h.random() < 0.5 else quote)(m)  # noqa: E731
    t = set()
    for _ in range(9000):
        p = "/" + h.choice(PAGES) + h.choice(["", "/", ".html", ".php"], p=[0.5, 0.3, 0.1, 0.1])
        r = h.random()
        if r < 0.3:
            mots = h.choice(PHRASES).split()
            i = h.integers(0, len(mots))
            t.add(f"{p}?{h.choice(CLES)}={code(' '.join(mots[i : i + h.integers(1, 9)]))}")
        elif r < 0.5:
            q = [f"{h.choice(CLES)}={code(h.choice(MOTS))}"]
            if h.random() < 0.3:
                q.append(f"page={h.integers(1, 30)}")
            t.add(p + "?" + "&".join(q))
        elif r < 0.62:
            t.add(f"{p}?utm_source={h.choice(['google', 'instagram', 'newsletter'])}&utm_medium={h.choice(['cpc', 'social', 'email'])}&utm_campaign={code(h.choice(MOTS))}")
        elif r < 0.72:
            t.add(f"/connexion?{h.choice(['next', 'redirect_to', 'retour', 'return_url'])}={quote(h.choice(['', 'https://resto.example']) + '/' + h.choice(PAGES), safe='')}")
        elif r < 0.82:
            t.add(f"/panier?items%5B{h.integers(0, 5)}%5D%5Bid%5D={h.integers(1, 99)}&items%5B0%5D%5Bqte%5D={h.integers(1, 9)}")
        elif r < 0.9:
            t.add(
                f"{p}?date=2026-{h.integers(1, 13):02}-{h.integers(1, 29):02}&heure={h.integers(11, 23)}%3A{h.choice(['00', '30'])}&personnes={h.integers(1, 12)}&email={quote(h.choice(['awa', 'jean.paul', 'm-diop']) + '@example.com')}"
            )
        else:
            if h.random() < 0.4:  # des dossiers et des fichiers ordinaires, dont les noms peuvent surprendre
                d, n = h.choice(["scripts", "downloads", "projects", "files", "backup", "code", "python", "java", "javascript", "docs", "system", "data", "admin-guide"], 2)
                t.add(
                    f"/{d}/{n}/" + h.choice(["", "index.html", "main.py", "wrap.pyc", "config.xsl", "config.xml", "archive.tar.gz", "readme.txt", "?C=N;O=D", "?C=M;O=A", "setup.sh", "notes.sql.html"])
                )
                t.add(
                    "/"
                    + h.choice(
                        [
                            "robots.txt",
                            "sitemap.xml",
                            "browserconfig.xml",
                            "site.webmanifest",
                            "ads.txt",
                            "favicon.ico",
                            "apple-touch-icon-120x120.png",
                            "feed/rss2",
                            ".well-known/security.txt",
                            ".well-known/acme-challenge/x7Kd",
                            ".well-known/assetlinks.json",
                            "index.php",
                            "xmlrpc.html",
                        ]
                    )
                )
            t.add(
                f"/{h.choice(['images', 'assets', 'static/js', 'uploads/2026/05'])}/{h.choice(MOTS).split()[0].encode('ascii', 'ignore').decode().lower() or 'plat'}-{h.integers(1, 999)}.{h.choice(['jpg', 'png', 'webp', 'css', 'js', 'svg', 'woff2', 'pdf'])}?v={h.integers(1, 99)}.{h.integers(0, 9)}"
            )
    return pd.DataFrame([(u, "client", "inv " + str(pile(u, 400)), "inventee") for u in sorted(t)], columns=["texte", "classe", "groupe", "source"])


def main() -> None:
    SORTIE.mkdir(parents=True, exist_ok=True)
    a, b, c = srbh(sys.argv[1]), crs(sys.argv[2]), inventees()
    d = pd.concat([a, b, c], ignore_index=True)
    d["plat"] = d.texte.map(aplatir)
    d = d.drop_duplicates(["plat", "classe"])
    # Une forme d'attaque, ou une règle, est tout entière d'un côté ou de l'autre
    d["examen"] = [(pile(g) < 50) if s[:3] == "crs" else (pile(g) < 20) for g, s in zip(d.groupe, d.source, strict=True)]
    d.to_json(SORTIE / "exemples.jsonl", orient="records", lines=True, force_ascii=False)
    print(d.groupby(["source", "classe", "examen"]).agg(lignes=("plat", "size"), formes=("groupe", "nunique")).to_string())
    vraies = [v for li in Path(sys.argv[3]).read_text("utf8", "replace").splitlines() if (v := lire(li))]
    print("journal réel :", len(vraies), "lignes lues,", len({v.url for v in vraies}), "adresses")


if __name__ == "__main__":
    main()
