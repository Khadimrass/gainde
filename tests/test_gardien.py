from pathlib import Path

import pytest

from gainde.conduite import conduites
from gainde.journal import lire
from gainde.modele import CASES, CLASSES, Modele, morceaux
from gainde.texte import aplatir, decoder
from gainde.visite import ailleurs, cache, juger

MODELE = Modele.charger(Path(__file__).parents[1] / "frontend" / "public" / "modele")


def ligne(demande: str, statut: int = 200, ip: str = "203.0.113.7", heure: str = "12:00:00", referent: str = "-", agent: str = "Mozilla/5.0 (Windows NT 10.0) Firefox/128.0") -> str:
    return f'{ip} - - [05/May/2026:{heure} +0200] "{demande}" {statut} 512 "{referent}" "{agent}"'


def avis(demande: str, **k) -> str:
    return juger(lire(ligne(demande, **k)), MODELE).classe


def test_lit_une_ligne_de_journal():
    v = lire(ligne("GET /menu?q=yassa HTTP/1.1", 404))
    assert (v.methode, v.url, v.statut, v.ip) == ("GET", "/menu?q=yassa", 404, "203.0.113.7")
    assert v.quand.hour == 12 and v.referent == ""


def test_lit_les_lignes_tordues():
    assert lire("n'importe quoi") is None
    assert lire(ligne("GET /a b c HTTP/1.1")).url == "/a b c"
    assert lire('1.2.3.4 - - [05/May/2026:12:00:00 +0200] "GET / HTTP/1.0" 200 -').agent == ""
    assert lire(ligne('GET /?q=\\"oui\\" HTTP/1.1')).url == '/?q="oui"'
    assert lire(ligne("\\x16\\x03\\x01")).methode == ""


def test_defait_les_deguisements():
    assert decoder("%2527") == "'"
    assert aplatir("/X?id=12%27%20OR%2034") == "/x?id=0' or 0"
    assert aplatir("/p/587d69f7-b2e2-363b-b76a-5fd0bcf0c834.png") == "/p/u.png"
    assert aplatir("a%0d%0ab") == "a␍␊b"
    assert aplatir("%ff%E9") == "��"  # des octets invalides ne font pas tomber la lecture


def test_les_morceaux_restent_dans_les_cases():
    assert all(0 <= c < CASES for c in morceaux("/menu?q=thé 🍵"))


@pytest.mark.parametrize(
    "demande",
    ["GET /menu?q=l%27%C3%A9t%C3%A9+%C3%A0+Dakar HTTP/1.1", "GET /carte?plat=O%27Brien HTTP/1.1", "GET /recherche?q=select+menu HTTP/1.1", "GET /images/plat-12.jpg?v=3.1 HTTP/1.1",
     "GET /connexion?next=%2Freservation HTTP/1.1", "GET / HTTP/1.1", "GET /.well-known/security.txt HTTP/1.1", "POST /panier HTTP/1.1"],
)  # fmt: skip
def test_laisse_entrer_les_clients(demande):
    assert avis(demande) == "client"


@pytest.mark.parametrize(
    ("demande", "classe"),
    [("GET /menu?id=1%27+UNION+ALL+SELECT+NULL,NULL--+ HTTP/1.1", "base"), ("GET /plat?nom=x%27%20or%20%271%27=%271 HTTP/1.1", "base"), ("GET /voir?f=..%2f..%2f..%2fetc%2fpasswd HTTP/1.1", "fichiers"),
     ("GET /.env HTTP/1.1", "fichiers"), ("GET /q?x=;cat+/etc/passwd; HTTP/1.1", "commande"), ("GET /?q=%3Cscript%3Ealert(1)%3C/script%3E HTTP/1.1", "script"),
     ("GET /a%0d%0aSet-cookie:%20x=1 HTTP/1.1", "reponse"), ("GET /http://autre-site.example/page HTTP/1.1", "ailleurs")],
)  # fmt: skip
def test_refoule_les_voleurs(demande, classe):
    assert avis(demande) == classe


def test_venir_de_google_n_est_pas_louche():
    assert avis("GET / HTTP/1.1", referent="https://www.google.com/url?sa=t&rct=j&q=&esrc=s&source=web&cd=1&ved=0CCYQFjAA&url=http%3A%2F%2Fexample.com%2F") == "client"


def test_le_navigateur_peut_trahir():
    assert avis("GET / HTTP/1.1", agent="sqlmap/1.8") == "outil"
    assert avis("GET / HTTP/1.1", agent="() { :;}; /bin/bash -c id") == "commande"
    assert avis("GET / HTTP/1.1", agent="Opera/9.80 (Opera Mini/2.1; U; id) Presto/2.8") == "client"  # un téléphone indonésien


def test_le_modele_ne_triche_pas_avec_le_navigateur():
    """Dans les données, « Firefox/70.0 » veut presque toujours dire attaque. Le modèle n'a pas le droit de s'en servir."""
    assert avis("GET /menu HTTP/1.1", agent="Mozilla/5.0 (X11; Linux x86_64; rv:70.0) Gecko/20100101 Firefox/70.0") == "client"


def test_regles_simples():
    assert cache("/.git/config") and cache("/app/%2eenv") and not cache("/menu/v1.2/") and not cache("/../x")
    assert ailleurs("/blog/https%3A%2F%2Fexample.com%2Fx") and not ailleurs("/partager?url=https://example.com")


def test_conduites():
    fouille = [lire(ligne(f"GET /page-{i} HTTP/1.1", 404, heure=f"12:00:{i:02}")) for i in range(10)]
    lent = [lire(ligne(f"GET /page-{i} HTTP/1.1", 404, ip="203.0.113.8", heure=f"{i + 2:02}:00:00")) for i in range(10)]
    passe = [lire(ligne("POST /wp-login.php HTTP/1.1", ip="203.0.113.9", heure=f"12:01:{i:02}")) for i in range(10)]
    assert conduites(fouille + lent + passe) == {"203.0.113.7": {"fouille"}, "203.0.113.9": {"passe"}}


def test_toutes_les_familles_ont_des_poids():
    assert MODELE.poids.shape == (len(CLASSES), CASES) and (abs(MODELE.poids).max(1) > 0).all()
