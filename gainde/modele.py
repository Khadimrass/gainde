"""Le modèle : une note par morceau de deux à cinq lettres, additionnées. Rien d'autre.

Il est assez petit pour tourner dans le navigateur, et on peut lui demander quelles lettres l'ont alerté."""

import json
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix

from .texte import aplatir

CASES = 1 << 15
TAILLES = (2, 3, 4, 5)
CLASSES = ["client", "base", "fichiers", "commande", "code", "script", "reponse"]


def morceaux(plat: str) -> dict[int, list[tuple[int, int]]]:
    """Chaque morceau de texte tombe dans une case numérotée (FNV-1a, sur les unités UTF-16 comme en JavaScript)."""
    u = np.frombuffer(f" {plat} ".encode("utf-16-le", "surrogatepass"), dtype="<u2").tolist()
    cases: dict[int, list[tuple[int, int]]] = {}
    for i in range(len(u)):
        h = 2166136261
        for k, c in enumerate(u[i : i + TAILLES[-1]], 1):
            h = ((h ^ c) * 16777619) & 0xFFFFFFFF
            if k >= TAILLES[0]:
                cases.setdefault((h ^ (h >> 16)) % CASES, []).append((i - 1, i - 1 + k))
    return cases


def matrice(plats: list[str]) -> csr_matrix:
    colonnes, debuts = [], [0]
    for p in plats:
        colonnes.extend(sorted(morceaux(p)))
        debuts.append(len(colonnes))
    return csr_matrix((np.ones(len(colonnes), np.float32), np.asarray(colonnes, np.int32), np.asarray(debuts, np.int64)), shape=(len(plats), CASES))


class Modele:
    def __init__(self, poids: np.ndarray, biais: np.ndarray, seuil: float):
        self.poids, self.biais, self.seuil = poids, biais, seuil

    @classmethod
    def charger(cls, dossier: Path) -> "Modele":
        """Les poids sont rangés sur un octet : 229 Ko en tout."""
        m = json.loads((dossier / "modele.json").read_text("utf8"))
        q = np.frombuffer((dossier / "modele.bin").read_bytes(), np.int8).reshape(len(CLASSES), CASES)
        return cls(q * np.asarray(m["echelles"])[:, None], np.asarray(m["biais"]), m["seuil"])

    def notes(self, plats: list[str]) -> np.ndarray:
        z = matrice(plats) @ self.poids.T + self.biais
        z = np.exp(z - z.max(1, keepdims=True))
        return z / z.sum(1, keepdims=True)

    def juger(self, brut: str) -> tuple[str, float]:
        """La classe, et la probabilité que ce soit une attaque."""
        p = self.notes([aplatir(brut)])[0]
        attaque = 1 - p[0]
        return (CLASSES[1 + int(p[1:].argmax())] if attaque >= self.seuil else "client"), float(attaque)
