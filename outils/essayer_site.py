"""Un tour complet du site dans un vrai navigateur : python outils/essayer_site.py http://localhost:4173"""

import gzip
import sys
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1].rstrip("/")
EXEMPLE = Path(__file__).parents[1] / "frontend" / "public" / "donnees" / "exemple.log"

with sync_playwright() as p, tempfile.TemporaryDirectory() as dossier:
    nav = p.chromium.launch()
    for largeur, hauteur in ((1440, 900), (375, 812)):
        ctx = nav.new_context(viewport={"width": largeur, "height": hauteur}, locale="fr-FR")
        page = ctx.new_page()
        erreurs, dehors = [], []
        page.on("pageerror", lambda e, o=erreurs: o.append(str(e)))
        page.on("console", lambda m, o=erreurs: o.append(m.text) if m.type == "error" else None)
        page.on("request", lambda r, o=dehors: o.append(r.url) if not r.url.startswith((BASE, "blob:", "data:")) else None)

        page.goto(f"{BASE}/")
        expect(page.get_by_text("Ce qu’il a demandé")).to_be_visible(timeout=20_000)
        suivant = page.get_by_role("button", name="Visiteur suivant")
        suivant.click()
        expect(suivant).to_be_enabled(timeout=10_000)

        # Internet coupé : le journal est lu quand même
        page.goto(f"{BASE}/journal")
        page.wait_for_load_state("networkidle")
        ctx.set_offline(True)
        archive = Path(dossier) / "access.log.gz"
        archive.write_bytes(gzip.compress(EXEMPLE.read_bytes()))
        page.set_input_files("input[type=file]", archive)
        expect(page.get_by_role("heading", level=1)).to_contain_text("7 visiteurs louches", timeout=20_000)
        ctx.set_offline(False)

        page.goto(f"{BASE}/methode?lang=en")
        expect(page.get_by_role("heading", name="It’s a burglar!")).to_be_visible(timeout=20_000)
        page.get_by_label("Type a page address").fill("/menu?q=what's new")
        expect(page.get_by_role("heading", name="It’s a customer")).to_be_visible()
        for chemin in ("/", "/journal", "/rapport", "/methode"):
            page.goto(BASE + chemin)
            page.wait_for_timeout(300)
            assert page.evaluate("document.documentElement.scrollWidth") <= largeur, f"{chemin} déborde à {largeur}"
        assert not erreurs, erreurs
        assert not dehors, f"le site a parlé à quelqu'un d'autre : {dehors}"
        print(f"{largeur} x {hauteur} : tout va bien")
        ctx.close()
    nav.close()
