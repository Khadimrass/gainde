"""Entraîne le modèle, lui fait passer les examens et l'écrit pour le site. À lancer après preparer.py.

python outils/entrainer.py CHEMIN/apache_logs
"""

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

RACINE = Path(__file__).parents[1]
sys.path.insert(0, str(RACINE))
from preparer import pile  # noqa: E402

from gainde.journal import lire  # noqa: E402
from gainde.modele import CLASSES, Modele, matrice  # noqa: E402
from gainde.regles import juger as regle  # noqa: E402
from gainde.visite import ailleurs, cache, juger  # noqa: E402

SITE = RACINE / "frontend" / "public" / "modele"
C = 0.3


def apprendre(d: pd.DataFrame) -> Modele:
    # Chaque famille compte autant que les autres. Une forme répétée cent fois compte à peine plus qu'une forme vue une fois
    w = 1 / d.groupby(["classe", "groupe"]).plat.transform("size") ** 0.7
    w = w / w.groupby(d.classe).transform("sum") * len(d) / d.classe.nunique()
    w = w * d.classe.map(lambda x: 3 if x == "client" else 1)
    m = LogisticRegression(C=C, max_iter=400).fit(matrice(d.plat.tolist()), d.classe.map(CLASSES.index), sample_weight=w)
    return Modele(m.coef_, m.intercept_, 0.5)


def vues(m: Modele, d: pd.DataFrame, seuil: float) -> np.ndarray:
    """Modèle et règles ensemble, comme sur le site."""
    return (1 - m.notes(d.plat.tolist())[:, 0] >= seuil) | d.texte.map(lambda t: cache(t) or ailleurs(t)).to_numpy()


def main() -> None:
    d = pd.read_json(RACINE / "donnees" / "travail" / "exemples.jsonl", lines=True)
    # Les contre-exemples de l'OWASP qu'un motif simple signale : certains sont de vraies attaques, on les écarte
    d = d[~((d.classe == "client?") & (d.plat.map(regle) != "client"))].replace({"classe": {"client?": "client"}}).reset_index(drop=True)
    app, exa = d[~d.examen].reset_index(drop=True), d[d.examen].reset_index(drop=True)
    visites = [v for li in Path(sys.argv[1]).read_text("utf8", "replace").splitlines() if (v := lire(li))]
    reglage = [v for v in visites if pile(v.ip) < 50]
    examen = [v for v in visites if pile(v.ip) >= 50]

    # Le seuil se règle sur la première moitié du vrai site : au plus une alerte du modèle pour mille lignes
    m = apprendre(app)
    notes = np.sort([a.note for v in reglage if (a := juger(v, Modele(m.poids, m.biais, 0.0))) and a.ou != "agent" and a.note < 1])[::-1]
    seuil = round(float(max(0.5, notes[len(reglage) // 1000] + 0.01)), 2)
    res: dict = {"seuil": seuil, "reglage": len(reglage)}

    # Examen 1 : les mêmes outils, mais des formes d'attaque jamais vues
    e = exa[(exa.source == "srbh") & (exa.classe != "client")]
    v = vues(m, e, seuil)
    res["memes_outils"] = {"attaques": len(e), "formes": int(e.groupe.nunique()), "modele": round(float(v.mean()), 3), "motifs": round(float((e.plat.map(regle) != "client").mean()), 3)}

    # Examen 2 : les essais de l'OWASP. Chaque règle est jugée par un modèle qui n'en a vu aucun essai
    crs = d[d.source.str.startswith("crs")].reset_index(drop=True)
    socle = d[~d.source.str.startswith("crs") & ~d.examen]
    hors = np.zeros(len(crs), bool)
    for a, b in GroupKFold(5).split(crs, groups=crs.groupe):
        hors[b] = vues(apprendre(pd.concat([socle, crs.iloc[a]], ignore_index=True)), crs.iloc[b], seuil)
    k = crs.classe != "client"
    mot = crs.plat.map(regle) != "client"
    res["owasp"] = {"attaques": int(k.sum()), "regles": int(crs[k].groupe.nunique()), "modele": round(float(hors[k].mean()), 3), "motifs": round(float(mot[k].mean()), 3),
                    "par_famille": {c: {"attaques": int(g.sum()), "modele": round(float(hors[g].mean()), 3), "motifs": round(float(mot[g].mean()), 3)} for c in CLASSES[1:] if (g := crs.classe == c).any()},
                    "pieges": {"textes": int((~k).sum()), "modele": round(float(hors[~k].mean()), 3)}}  # fmt: skip

    # Le modèle du site apprend de tout, puis ses poids sont rangés sur un octet
    final = apprendre(d)
    echelles = np.abs(final.poids).max(1) / 127
    SITE.mkdir(parents=True, exist_ok=True)
    (SITE / "modele.bin").write_bytes(np.round(final.poids / echelles[:, None]).astype(np.int8).tobytes())
    (SITE / "modele.json").write_text(json.dumps({"classes": CLASSES, "echelles": echelles.tolist(), "biais": final.biais.tolist(), "seuil": seuil}), "utf8")
    site = Modele.charger(SITE)

    # Examen 3 : l'autre moitié du vrai site, jamais regardée pendant les réglages
    avis = [(v, a) for v in examen if (a := juger(v, site)).classe != "client"]
    res["vrai_site"] = {"lignes": len(examen), "alertes": len(avis)}
    (RACINE / "donnees" / "resultats.json").write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", "utf8")
    print(json.dumps(res, ensure_ascii=False, indent=1))
    for v, a in avis:
        print("  ", a.classe, round(a.note, 2), a.ou, v.statut, a.texte[:170])


if __name__ == "__main__":
    main()
