"""python -m gainde access.log : qui a essayé d'entrer ?"""

import gzip
import sys
from collections import Counter, defaultdict
from pathlib import Path

from .conduite import conduites
from .journal import lire
from .modele import Modele
from .visite import juger

NOMS = {
    "base": "faire parler la base de données", "fichiers": "lire des fichiers privés", "commande": "donner des ordres au serveur", "code": "faire exécuter son programme",
    "script": "piéger les visiteurs", "reponse": "fausser les réponses du site", "ailleurs": "se servir du site comme relais", "outil": "outil d'attaque automatique",
    "fouille": "essayer toutes les portes", "passe": "deviner un mot de passe",
}  # fmt: skip


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Usage : python -m gainde access.log")
    chemin = Path(sys.argv[1])
    ouvrir = gzip.open if chemin.suffix == ".gz" else open
    with ouvrir(chemin, "rt", encoding="utf8", errors="replace") as f:
        lignes = [li for li in f if li.strip()]
    visites = [v for li in lignes if (v := lire(li))]
    modele = Modele.charger(Path(__file__).parents[1] / "frontend" / "public" / "modele")
    faits: dict[str, Counter] = defaultdict(Counter)
    exemple = {}
    for v in visites:
        if (a := juger(v, modele)).classe != "client":
            faits[v.ip][a.classe] += 1
            exemple.setdefault((v.ip, a.classe), (v.statut, a.texte))
    for ip, c in conduites(visites).items():
        faits[ip].update(c)
    print(f"{len(visites)} visites lues, {len(lignes) - len(visites)} lignes illisibles, {len(faits)} visiteurs louches")
    for ip, c in sorted(faits.items(), key=lambda x: -x[1].total()):
        print(f"\n{ip}")
        for classe, n in c.most_common():
            statut, texte = exemple.get((ip, classe), ("", ""))
            print(f"  {n:5} fois : {NOMS[classe]}" + (f"  (ex. réponse {statut} : {texte[:90]})" if texte else ""))


if __name__ == "__main__":
    main()
