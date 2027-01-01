"""Le dernier examen : le journal d'un vrai site attaqué en 2025, jamais vu pendant les réglages. Le modèle n'est pas retouché ensuite.

python outils/examiner.py DOSSIER/organization-x
"""

import gzip
import json
import re
import sys
from collections import Counter
from pathlib import Path

RACINE = Path(__file__).parents[1]
sys.path.insert(0, str(RACINE))
from gainde.journal import lire  # noqa: E402
from gainde.modele import Modele  # noqa: E402
from gainde.regles import juger as motif  # noqa: E402
from gainde.texte import aplatir, decoder  # noqa: E402
from gainde.visite import juger  # noqa: E402

# Les règles des auteurs qui parlent de l'adresse demandée (ground-truth/organization-x.yaml).
# Les autres regardent le nom du navigateur, le code de réponse ou d'autres journaux : hors de portée ici.
REGLES = [["md5("], ["etc/passwd"], ["ipconfig"], ["java", "runtime"], ["mgmt/tm/util/bash"], ["alert", "document"], ["=http://"], ["=https://"], ["cgi-bin", ".sh"], ["command="], ["cmd="], ["<?="], ["base64"], ["<?php"],
          ["select%"], ["select+"], ["union%"], ["union+"], ["sleep%"], ["sleep+"], ["sleep("], ["concat%"], ["concat+"], ["concat("]]  # fmt: skip
# Les alertes sur des pages ordinaires du site, relues à la main : numéros de cours séparés par des barres, pages d'une liste, retour de connexion
ORDINAIRES = re.compile(
    r"\?id=[0-9]+\|[A-Z]{2}[0-9]+\||\?act=cetak&key=TM[0-9]+\|[A-Z]$|\?id_mail=[0-9]+&hal=[0-9]+$|\?code=anon[0-9a-f]+&state=anon[0-9a-f]+$|\?orderby=ipd&sortby=asc$|\?kode_verifikasi_sms="
)


def main() -> None:
    journaux = sorted((Path(sys.argv[1]) / "log" / "apache2").glob("web-access.log*"))
    visites = [v for f in journaux for li in (gzip.open if f.suffix == ".gz" else open)(f, "rt", encoding="utf8", errors="replace") if (v := lire(li))]
    modele = Modele.charger(RACINE / "frontend" / "public" / "modele")
    vus = {}
    for v in visites:
        cle = (v.url, v.referent, v.agent)
        if cle not in vus:
            vus[cle] = juger(v, modele).classe
    adresses = {v.url for v in visites}
    attaques = {u for u in adresses if any(all(m in u.lower() for m in r) for r in REGLES)}
    vues = {u for (u, _, _), c in vus.items() if c != "client"}
    fausses = Counter(v.url for v in visites if ORDINAIRES.search(decoder(v.url)) and vus[(v.url, v.referent, v.agent)] != "client")
    res = {
        "visites": len(visites), "attaques": len(attaques), "modele": round(len(attaques & vues) / len(attaques), 3),
        "motifs": round(sum(motif(aplatir(u)) != "client" for u in attaques) / len(attaques), 3),
        "fausses": fausses.total(), "fausses_motifs": sum(motif(aplatir(v.url)) != "client" for v in visites if ORDINAIRES.search(decoder(v.url))),
    }  # fmt: skip
    chemin = RACINE / "donnees" / "resultats.json"
    chemin.write_text(json.dumps(json.loads(chemin.read_text("utf8")) | {"terrain": res}, ensure_ascii=False, indent=1) + "\n", "utf8")
    print(json.dumps(res))
    print("\n".join(sorted(u for u in attaques if "=http" in u)))


if __name__ == "__main__":
    main()
