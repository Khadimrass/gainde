"""Juger une visite : le modèle lit l'adresse, et quelques règles sûres s'occupent du reste."""

import re
from dataclasses import dataclass

from .journal import Visite
from .modele import Modele
from .regles import juger as motif
from .texte import aplatir, decoder

# Les attaques qu'on glisse dans le nom du navigateur ont des formes bien à elles
AGENT_PIEGE = {
    "commande": re.compile(r"\(\)\s*\{|/bin/(?:ba)?sh|\$\(|\bwget\s+http|\bcurl\s+http"),
    "code": re.compile(r"\$\{|<\?php", re.I),
    "script": re.compile(r"<\s*script", re.I),
    "base": re.compile(r"sleep\s*\(|union\s+(?:all\s+)?select", re.I),
}
# Des outils qui se présentent par leur nom : personne ne visite un restaurant avec
OUTILS = re.compile(r"sqlmap|nikto|nuclei|nessus|acunetix|wpscan|masscan|zgrab|dirbuster|gobuster|arachni|havij|w3af|openvas|netsparker|burpcollaborator|zmeu", re.I)


@dataclass(frozen=True)
class Avis:
    classe: str  # "client" ou une famille d'attaque
    note: float  # de 0 à 1
    ou: str  # "adresse", "referent" ou "agent"
    texte: str  # le bout de texte qui a fait pencher


def apres_le_nom(referent: str) -> str:
    """D'un site d'origine, on ne lit que ce qui suit son nom : venir de Google n'est pas louche.
    Et seuls les motifs le lisent : le modèle connaît les adresses d'un site, pas celles du reste du monde."""
    return re.sub(r"^[a-z]+://[^/?#]*", "", referent, flags=re.I)


def cache(url: str) -> bool:
    """Un fichier caché (/.env, /.git/config) n'est jamais une page du site."""
    return bool(re.search(r"(?:^|/)\.(?!well-known(?:/|$))[\w-]", decoder(url).split("?")[0], re.A))


def ailleurs(url: str) -> bool:
    """L'adresse d'un autre site collée à la place d'une page : il teste si ton site peut servir de relais."""
    return bool(re.search(r"[a-z]{3,6}:/+[\w-]+\.", decoder(url).split("?")[0], re.I | re.A))


def juger(v: Visite, m: Modele) -> Avis:
    if OUTILS.search(v.agent):
        return Avis("outil", 1.0, "agent", v.agent)
    if cache(v.url):
        return Avis("fichiers", 1.0, "adresse", v.url)
    if ailleurs(v.url):
        return Avis("ailleurs", 1.0, "adresse", v.url)
    classe, note = m.juger(v.url)
    if classe != "client":
        return Avis(classe, note, "adresse", v.url)
    referent = apres_le_nom(v.referent)
    if (c := motif(aplatir(referent))) != "client":
        return Avis(c, 1.0, "referent", referent)
    agent = decoder(v.agent)
    if c := next((c for c, r in AGENT_PIEGE.items() if r.search(agent)), None):
        return Avis(c, 1.0, "agent", v.agent)
    return Avis("client", note, "adresse", v.url)
