"""Prépare ce que le site montre : la file de visiteurs, le journal d'exemple, et les cas communs à Python et TypeScript.

python outils/exporter.py SRBH_FIX.csv SRBH_ORIGINE.csv
"""

import json
import re
import sys
from datetime import UTC, datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd

RACINE = Path(__file__).parents[1]
sys.path.insert(0, str(RACINE))
from preparer import CAPEC, CORRECTIONS, famille, noyau  # noqa: E402

from gainde.conduite import conduites  # noqa: E402
from gainde.journal import lire  # noqa: E402
from gainde.modele import Modele  # noqa: E402
from gainde.visite import OUTILS, juger  # noqa: E402

PUBLIC = RACINE / "frontend" / "public"
PART = {"client": 84, "base": 14, "fichiers": 10, "commande": 9, "code": 7, "script": 5, "reponse": 5, "ailleurs": 7, "outil": 5}


def etiqueter(d: pd.DataFrame) -> pd.DataFrame:
    """La famille de chaque ligne, d'après les données corrigées, sans demander son avis au modèle."""
    sain = d[(d["000 - Normal"] == "1") & ~d.timestamp.str.contains("1[789]/Jul/2020")]
    connus = {m for u in sain.request_http_request.unique() for m in re.split(r"[/?&]", u)}
    d["noyau"] = d.request_http_request.map({u: noyau(u, connus) for u in d.request_http_request.unique()})

    def famille_de(r) -> str:
        if OUTILS.search(r.request_user_agent):
            return "outil"
        if r.noyau == "":
            # Les outils d'attaque demandent aussi des pages banales ou des copies de sauvegarde : ce ne sont pas des clients
            return "client" if r["000 - Normal"] == "1" and "Firefox/70.0" not in r.request_user_agent else ""
        if c := next((c for m, c in CORRECTIONS if re.search(m, r.noyau, re.I)), None):
            return c
        return next((c for k, c in CAPEC.items() if r[k] == "1"), "")

    u = d.drop_duplicates(["request_http_method", "request_http_request", "request_user_agent"]).copy()
    u["famille"] = u.apply(famille_de, axis=1)
    return u


def main() -> None:
    d = pd.read_csv(sys.argv[1], dtype=str, keep_default_na=False)
    origine = pd.read_csv(sys.argv[2], dtype=str, keep_default_na=False, usecols=["000 - Normal"])["000 - Normal"] == "1"
    normal, renard = d["000 - Normal"] == "1", d.request_user_agent.str.contains("Firefox/70.0", regex=False)
    sql = d[d["66 - SQL Injection"] == "1"]
    u = etiqueter(d)
    res = json.loads((RACINE / "donnees" / "resultats.json").read_text("utf8"))
    res["origine"] = {
        "requetes": len(d) - 1, "attaques": int((~normal).sum()), "corrigees": int((origine & ~normal).sum()),
        "jours_d_attaque": sorted(d[~origine].timestamp.str[:11].unique()),
        "firefox": {"exactitude": round(float((renard == ~normal).mean()), 3), "precision": round(float((~normal)[renard].mean()), 3), "rappel": round(float(renard[~normal].mean()), 3)},
        "sql": {"requetes": len(sql), "formes": int(u[u.index.isin(sql.index)].noyau.map(famille).nunique())},
    }  # fmt: skip

    appris = set(pd.read_json(RACINE / "donnees" / "travail" / "exemples.jsonl", lines=True).query("classe != 'client'").texte)
    modele = Modele.charger(PUBLIC / "modele")
    h = np.random.default_rng(7)

    def ligne(r, ip: str, quand: datetime) -> str:
        e = lambda s: (s or "-").replace("\\", "\\\\").replace('"', '\\"')  # noqa: E731
        statut = int(float(r.response_http_status_code or 200))
        taille = int(float(r.response_content_length or 0))
        return f'{ip} - - [{quand:%d/%b/%Y:%H:%M:%S %z}] "{r.request_http_method} {e(r.request_http_request)} HTTP/1.1" {statut} {taille} "{e(r.request_referer)}" "{e(r.request_user_agent)}"'

    # La file : tirée au hasard dans chaque famille, sans regarder si le gardien a raison, et jamais apprise telle quelle
    tirage = []
    for f, n in PART.items():
        g = u[(u.famille == f) & ~u.request_http_request.isin(appris) & (u.request_http_request.str.len() < 190)]
        g = g.assign(forme=g.noyau.map(famille)).sample(frac=1, random_state=7)
        g = g.drop_duplicates("request_http_request") if f in ("client", "outil") else pd.concat([g.drop_duplicates("forme"), g[g.duplicated("forme")]])
        tirage += [(r, f) for _, r in g[:n].iterrows()]
    reste, ordre = [int(i) for i in h.permutation(len(tirage))], []
    while reste:  # jamais deux attaques de la même famille à la suite, quand c'est possible : la file se regarde mieux
        avant = tirage[ordre[-1]][1] if ordre else ""
        k = next((k for k, i in enumerate(reste) if tirage[i][1] == "client" or tirage[i][1] != avant), 0)
        ordre.append(reste.pop(k))
    file, juste = [], 0
    for i in ordre:
        r, f = tirage[i]
        v = lire(ligne(r, "192.0.2.1", datetime(2020, 7, 18, tzinfo=UTC)))
        a = juger(v, modele).classe
        juste += (a == "client") == (f == "client")
        file.append({"m": v.methode, "u": v.url, "s": v.statut, "r": v.referent, "a": v.agent, "f": f})
    (PUBLIC / "donnees").mkdir(exist_ok=True)
    (PUBLIC / "donnees" / "file.json").write_text(json.dumps(file, ensure_ascii=False, separators=(",", ":")), "utf8")
    res["file"] = {"visites": len(file), "justes": juste}

    # Le journal d'exemple : de vraies requêtes, mais des heures et des adresses IP inventées (plages réservées aux exemples)
    zone, jour = timezone(timedelta(hours=2)), datetime(2026, 5, 4, tzinfo=timezone(timedelta(hours=2)))
    lignes: list[tuple[datetime, str]] = []
    sains = u[u.famille == "client"]
    vrais = d[(normal) & origine & ~renard & d.request_http_request.isin(sains.request_http_request)]
    for _, r in vrais.sample(2400, random_state=3).iterrows():
        q = jour + timedelta(days=int(h.integers(0, 7)), hours=float(h.normal(16, 4) % 24))
        lignes.append((q, ligne(r, f"192.0.2.{h.integers(1, 250)}", q)))
    parcours = [
        ("203.0.113.24", 1, 3.2, ["base"], 140, 9),
        ("203.0.113.81", 2, 2.5, ["fichiers", "commande"], 60, 14),
        ("198.51.100.7", 4, 23.1, ["script", "code", "reponse"], 34, 20),
        ("198.51.100.66", 5, 4.7, ["outil"], 48, 4),
        ("203.0.113.150", 6, 13.4, ["ailleurs"], 12, 40),
    ]
    for ip, j, heure, familles, n, pas in parcours:
        q = jour + timedelta(days=j, hours=heure)
        g = u[u.famille.isin(familles)]
        for _, r in g.sample(min(n, len(g)), random_state=5).iterrows():
            q += timedelta(seconds=float(h.exponential(pas)))
            lignes.append((q, ligne(r, ip, q)))
    q = jour + timedelta(days=3, hours=1.4)
    for _, r in d[(d["16 - Dictionary-based Password Attack"] == "1") & (d.request_http_request == "/blog/wp-login.php")][:60].iterrows():
        q += timedelta(seconds=float(h.exponential(3)))
        lignes.append((q, ligne(r, "198.51.100.200", q)))
    perdues = u[(u["310 - Scanning for Vulnerable Software"] == "1") & (u.response_http_status_code.str.startswith("404")) & (u.famille != "outil")]
    q = jour + timedelta(days=0, hours=5.1)
    for _, r in perdues.sample(min(80, len(perdues)), random_state=5).iterrows():
        q += timedelta(seconds=float(h.exponential(2)))
        lignes.append((q, ligne(r, "203.0.113.99", q)))
    texte = "\n".join(li for _, li in sorted(lignes, key=lambda x: x[0])) + "\n"
    (PUBLIC / "donnees" / "exemple.log").write_text(texte, "utf8")
    vis = [v for li in texte.splitlines() if (v := lire(li))]
    print(len(vis), "lignes d'exemple ;", {ip: sorted(c) for ip, c in conduites(vis).items()})

    # Les cas communs : le site doit donner la même classe et la même note que Python
    cas = [*(ligne(tirage[i][0], "192.0.2.1", datetime(2020, 7, 18, tzinfo=zone)) for i in range(len(tirage))), *h.choice(texte.splitlines(), 200, replace=False)]
    cas += ['192.0.2.1 - - [04/May/2026:10:00:00 +0200] "GET /menu?q=l%27%C3%A9t%C3%A9+%F0%9F%8D%B5+%ff+ΑΣ+İ HTTP/1.1" 200 1 "-" "-"', '192.0.2.1 - - [04/May/2026:10:00:00 +0200] "\\x16\\x03" 400 0']
    sortie = []
    for li in cas:
        a = juger(lire(li), modele)
        sortie.append({"ligne": str(li), "classe": a.classe, "note": round(a.note, 4), "ou": a.ou})
    (RACINE / "tests" / "cas_communs.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=0), "utf8")
    (RACINE / "donnees" / "resultats.json").write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", "utf8")
    print(json.dumps({k: res[k] for k in ("origine", "file", "vrai_site", "memes_outils")}, ensure_ascii=False))
    for i in range(len(file)):
        v = lire(ligne(tirage[ordre[i]][0], "192.0.2.1", datetime(2020, 7, 18, tzinfo=zone)))
        a = juger(v, modele)
        if (a.classe == "client") != (file[i]["f"] == "client"):
            print("  erreur", file[i]["f"], "->", a.classe, round(a.note, 2), v.url[:120])


if __name__ == "__main__":
    main()
