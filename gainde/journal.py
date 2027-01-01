"""Lire une ligne de journal nginx ou Apache (format « combined » ou « common »)."""

import re
from dataclasses import dataclass
from datetime import datetime

_LIGNE = re.compile(
    r'^(?P<ip>\S+) \S+ (?P<qui>\S+) \[(?P<quand>[^\]]+)\] "(?P<demande>(?:[^"\\]|\\.)*)" (?P<statut>\d{3}) (?P<taille>\S+)'
    r'(?: "(?P<referent>(?:[^"\\]|\\.)*)" "(?P<agent>(?:[^"\\]|\\.)*)")?'
)


@dataclass(frozen=True)
class Visite:
    ip: str
    quand: datetime | None
    methode: str
    url: str
    statut: int
    referent: str
    agent: str


def _clair(s: str | None) -> str:
    """Apache écrit les octets bizarres en \\xNN et échappe les guillemets."""
    if not s or s == "-":
        return ""
    s = re.sub(r"\\x([0-9a-fA-F]{2})", r"%\1", s)
    return s.replace('\\"', '"').replace("\\\\", "\\")


def lire(ligne: str) -> Visite | None:
    m = _LIGNE.match(ligne.strip())
    if not m:
        return None
    morceaux = _clair(m["demande"]).split(" ")
    # Une vraie demande tient en trois mots, mais une attaque peut glisser des espaces dans l'adresse
    if len(morceaux) >= 3 and morceaux[-1].startswith("HTTP/"):
        methode, url = morceaux[0], " ".join(morceaux[1:-1])
    elif len(morceaux) == 2:
        methode, url = morceaux
    else:
        methode, url = "", " ".join(morceaux)
    try:
        quand = datetime.strptime(m["quand"], "%d/%b/%Y:%H:%M:%S %z")
    except ValueError:
        quand = None
    return Visite(m["ip"], quand, methode, url, int(m["statut"]), _clair(m["referent"]), _clair(m["agent"]))
