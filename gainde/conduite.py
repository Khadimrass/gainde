"""Ce qu'une ligne seule ne montre pas : un visiteur qui essaie toutes les portes, ou qui devine un mot de passe."""

import re
from collections import defaultdict
from datetime import timedelta

from .journal import Visite

ENTREE = re.compile(r"login|signin|connexion|xmlrpc\.php|wp-admin|administrator|/admin\b", re.I)
PORTES, ESSAIS = 10, 10
FENETRE = timedelta(minutes=10)


def _serre(instants: list, n: int) -> bool:
    """Au moins n fois en dix minutes."""
    instants = sorted(instants)
    return any(instants[i + n - 1] - instants[i] <= FENETRE for i in range(len(instants) - n + 1))


def conduites(visites: list[Visite]) -> dict[str, set[str]]:
    """Par visiteur : « fouille » (dix pages différentes qui n'existent pas,
    et presque rien d'autre : un robot qui suit des liens cassés visite aussi de vraies pages) et « passe » (dix envois sur une page de connexion)."""
    perdues: dict[str, dict] = defaultdict(dict)
    envois: dict[str, list] = defaultdict(list)
    ratees: dict[str, int] = defaultdict(int)
    total: dict[str, int] = defaultdict(int)
    for v in visites:
        if v.quand is None:
            continue
        total[v.ip] += 1
        if v.statut in (403, 404):
            ratees[v.ip] += 1
            perdues[v.ip].setdefault(v.url.split("?")[0], v.quand)
        if v.methode == "POST" and ENTREE.search(v.url):
            envois[v.ip].append(v.quand)
    avis: dict[str, set[str]] = defaultdict(set)
    for ip, pages in perdues.items():
        if ratees[ip] >= 0.8 * total[ip] and _serre(list(pages.values()), PORTES):
            avis[ip].add("fouille")
    for ip, instants in envois.items():
        if _serre(instants, ESSAIS):
            avis[ip].add("passe")
    return dict(avis)
