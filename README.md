# Gaïndé, le gardien du resto

**Essayer le site : https://gainde.onrender.com**

[English](README.en.md)

Un site web écrit chaque visite dans un fichier, le journal. Personne ne le lit, et c'est dommage : les voleurs y laissent leurs traces. Gaïndé le lit pour toi, reconnaît les attaques et les explique avec des mots simples. « Gaïndé » veut dire « lion » en wolof.

![Des visiteurs marchent vers la porte du restaurant. Le vieux gardien laisse entrer les clients et renvoie les cambrioleurs, qui s'enfuient](docs/captures/porte.webp)

- **La porte :** de vraies demandes reçues par un site, rejouées une par une. Le gardien surligne ce qui l'a alerté et dit quoi faire. Quand il se trompe, c'est écrit.
- **Mon journal :** dépose ton fichier nginx ou Apache, même compressé. Tout se passe dans ton navigateur : rien n'est envoyé, et ça marche internet coupé.
- **Le rapport :** qui a essayé d'entrer, comment, à quelle heure, les demandes à vérifier en premier, et la liste des adresses à bloquer.
- **La méthode :** ses notes d'examen, ses limites, et un essai libre.
- En français et en anglais, sur ordinateur et téléphone.

| Le rapport | La méthode |
|---|---|
| ![Le rapport : sept visiteurs louches, avec ce que chacun a tenté](docs/captures/rapport.webp) | ![La méthode : une adresse tapée à la main, jugée tout de suite](docs/captures/methode.webp) |

## Est-ce qu'il voit juste ?

Part des attaques repérées, face à une vingtaine de motifs comme ceux d'un petit pare-feu :

| Examen | Motifs simples | **Gaïndé** |
|---|---|---|
| Les mêmes outils, 444 formes d'attaque jamais vues | 78,2 % | **99,4 %** |
| 1 684 essais écrits par les experts de l'OWASP, 150 règles | 18,5 % | **85,5 %** |
| Un vrai site attaqué en 2025, 300 adresses d'attaque | 79,7 % | **83,7 %** |

Le premier examen est facile : les attaques sortent des mêmes outils que les leçons. Au deuxième, chaque règle est jugée par un modèle qui n'en a vu aucun essai.

Le troisième est le plus honnête : 213 205 visites d'un site indonésien, étiquetées par des chercheurs, passées une seule fois et sans retoucher le modèle ensuite. Face à un outil d'attaque courant, **les motifs simples font presque aussi bien**. L'écart se creuse sur les attaques plus variées de l'OWASP.

Et les fausses alertes ?

- Sur le site de 2025 : 198 visites ordinaires accusées, environ une sur mille. Presque toutes viennent de pages à l'adresse inhabituelle, comme `id=2023|UG4913|2025|1|B`. Les motifs simples : aucune. Ces alertes ont été relues à la main.
- Sur 3 914 visites d'un autre site : 0, mais ce site avait servi à corriger le modèle. Ce n'est donc pas une preuve.
- Sur 420 textes sans danger, écrits par l'OWASP pour ressembler à des attaques : 52 % sont accusés à tort. Il se méfie trop du jargon.

Tout se refait, voir [donnees/LISEZMOI.md](donnees/LISEZMOI.md).

## Le piège des données

Le jeu SR-BH 2020 contient 907 814 demandes. Mais presque toutes ses attaques ont été lancées en trois jours, par des outils qui se présentaient tous comme Firefox 70. Une règle qui ne regarde que ça, sans rien comprendre, a 93,8 % de bonnes réponses. Un modèle entraîné sans y penser l'apprend, affiche un beau score, et ne vaut rien ailleurs.

Le modèle ne lit donc jamais le navigateur ni l'heure. Et comme 250 311 injections SQL n'y ont que 2 118 formes différentes, chaque forme est entièrement du côté des leçons ou du côté de l'examen, jamais des deux.

## Comment c'est fait

```
           une ligne du journal
                    │
   règles sûres ────┼──── le modèle ──── passage surligné
   outil connu,     │     lit l'adresse
   fichier caché    │
                    │
           tout le journal ──── conduites : essayer toutes les portes,
                                deviner un mot de passe
```

1. **Mettre à plat** (`gainde/texte.py`). Les attaquants empilent les déguisements : `%2527` redevient une apostrophe. Les nombres et les identifiants sont effacés.
2. **Le modèle** (`gainde/modele.py`). Une régression logistique sur des morceaux de deux à cinq lettres, rangés dans 32 768 cases. Sept classes, un octet par poids : 229 Ko.
3. **L'explication** (`frontend/src/gardien/modele.ts`). Chaque morceau a une note. Le passage surligné est la suite de lettres qui pèse le plus vers la famille choisie : ce n'est pas une explication ajoutée après coup.
4. **Les conduites** (`gainde/conduite.py`). Dix pages introuvables en dix minutes et presque rien d'autre, ou dix envois sur une page de connexion.
5. **Deux langages, une réponse.** L'entraînement est en Python, le site en TypeScript. 346 cas communs vérifient qu'ils donnent la même famille et la même note.
6. **Le site** (`frontend/`). React et TypeScript, sans serveur. Le journal est lu par morceaux dans un Web Worker, et la politique de sécurité interdit au navigateur de parler à un autre site.

## Lancer

Le site :

```
cd frontend
npm install
npm run dev
```

Le gardien en ligne de commande, sur un serveur :

```
pip install -e .
python -m gainde /var/log/nginx/access.log
```

Les tests : `pytest`, puis `npm test` dans `frontend`.

## Limites

- Il lit l'adresse demandée, pas le contenu des formulaires : le journal d'un serveur ne le garde pas.
- Il prévient, il ne bloque pas. Il ne remplace ni les mises à jour, ni un vrai pare-feu.
- Une réponse « 200 » à une attaque ne prouve pas qu'elle a marché. Le rapport la met en premier pour qu'on vérifie.
- Il a appris surtout sur un blog WordPress. Un site très différent peut le surprendre.

## Sources

- **SR-BH 2020** : Sureda Riera et al., Harvard Dataverse, [doi:10.7910/DVN/OGOIXX](https://doi.org/10.7910/DVN/OGOIXX), CC0. Étiquettes corrigées par [SR-BH2020-fix](https://huggingface.co/datasets/mattebit/SR-BH2020-fix), CC0.
- **Essais d'attaque** : [OWASP Core Rule Set](https://github.com/coreruleset/coreruleset), Apache 2.0.
- **Journal du site attaqué en 2025** : [Web Server Log Dataset](https://zenodo.org/records/20001206), Zenodo, MIT. Il sert au dernier examen et n'est pas recopié ici.
- **Journal ordinaire, pour les réglages** : [elastic/examples](https://github.com/elastic/examples), Apache 2.0. Il sert aux mesures et n'est pas recopié ici.
- **Polices** : Gabarito et Nunito Sans, licence OFL.
- **Personnages** : dessinés par une IA dans Subframe, pour ce projet.

Dans le journal d'exemple, les demandes sont vraies, mais les heures et les adresses IP sont inventées. Elles viennent des plages réservées aux exemples.
