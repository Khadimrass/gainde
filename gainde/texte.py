"""Mettre à plat ce qu'un visiteur a demandé, pour que les déguisements ne changent rien.

Le site fait exactement la même chose en TypeScript (frontend/src/modele/texte.ts) :
tests/cas_communs.json vérifie que les deux donnent le même résultat.
"""

import re

_POURCENT = re.compile(rb"%([0-9a-fA-F]{2})")
_IDENTIFIANT = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|(?<![0-9a-z])(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{12,}(?![0-9a-z])")
_CHIFFRES = re.compile(r"[0-9]+")
LONGUEUR = 2000


def decoder(brut: str) -> str:
    """Défait les %27 et les + jusqu'à trois fois : les attaquants les empilent."""
    for _ in range(3):
        octets = brut.replace("+", " ").encode("utf-8", "replace")
        suite = _POURCENT.sub(lambda m: bytes([int(m[1], 16)]), octets).decode("utf-8", "replace")
        if suite == brut:
            break
        brut = suite
    return brut


def aplatir(brut: str) -> str:
    """Le texte que lit le modèle : décodé, en minuscules, sans les détails qui changent à chaque fois."""
    t = decoder(brut[:LONGUEUR])
    t = t.replace("\r", "␍").replace("\n", "␊").replace("\0", "␀").replace("\t", " ")
    t = "".join(c.lower() for c in t)  # lettre par lettre : Python et JavaScript ne traitent pas le sigma final pareil
    t = _IDENTIFIANT.sub("u", t)
    return _CHIFFRES.sub("0", t)
