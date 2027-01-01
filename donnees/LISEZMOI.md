# Les données

Les gros fichiers ne sont pas dans ce dépôt. Pour tout refaire, les télécharger dans un dossier à part.

| Fichier | Où | Licence | Empreinte sha256 |
|---|---|---|---|
| `data_capec_multilabel.csv` | [Harvard Dataverse](https://doi.org/10.7910/DVN/OGOIXX) | CC0 | `9c73c90ce6564ae48b14f7179cd864d037a6a130ef69c68c1626ec5d7ce4a910` |
| `data_capec_multilabel_fix.csv` | [SR-BH2020-fix](https://huggingface.co/datasets/mattebit/SR-BH2020-fix) | CC0 | `211d386cebc715613b070c82b3aad2b47eabcf7a7babffddc2240765cc59b99c` |
| Le dépôt `coreruleset` | [GitHub](https://github.com/coreruleset/coreruleset), version `b8531dd` | Apache 2.0 | |
| `apache_logs` | [elastic/examples](https://github.com/elastic/examples), version `6d86454` | Apache 2.0 | |
| `organization-x.zip` | [Web Server Log Dataset](https://zenodo.org/records/20001206) | MIT | |

Puis, dans cet ordre :

```
pip install -e ".[dev]"
python outils/preparer.py data_capec_multilabel_fix.csv CHEMIN/coreruleset CHEMIN/apache_logs
python outils/entrainer.py CHEMIN/apache_logs
python outils/exporter.py data_capec_multilabel_fix.csv data_capec_multilabel.csv
python outils/examiner.py CHEMIN/organization-x
```

Le dernier examen ne sert qu'une fois. Si on corrige le modèle après l'avoir regardé, il faut en trouver un autre.

## Ce qui a été nettoyé

- **Des étiquettes fausses.** La première version de SR-BH 2020 marque 126 003 attaques comme normales. SR-BH2020-fix les corrige, mais en laisse : certaines adresses avec `sleep(15)` restent « normales ». Les demandes des trois jours d'attaque ne servent donc jamais de modèle de bon client, sauf les adresses sans rien de suspect.
- **Des familles confondues.** Quand l'étiquette contredit le texte, c'est la forme de l'attaque qui décide (`CORRECTIONS`, dans `outils/preparer.py`).
- **Des copies par milliers.** 250 311 injections SQL, mais 2 118 formes. Une forme est apprise quelques fois, pas cent, et reste tout entière du côté des leçons ou de l'examen.

## Ce qui a été ajouté

Les journaux publics manquent de recherches avec des apostrophes. Sans elles, « l'été » passait pour une attaque. `outils/preparer.py` fabrique des adresses de site de restaurant, et `phrases.txt` contient des phrases ordinaires tirées de mes autres projets. Tout cela sert aux leçons, jamais aux examens.

## Les fichiers produits

- `resultats.json` : toutes les mesures affichées sur le site.
- `../frontend/public/modele` : le modèle, un octet par poids.
- `../frontend/public/donnees/file.json` : 144 visites tirées au hasard dans chaque famille. Aucune attaque de la file n'a servi aux leçons.
- `../frontend/public/donnees/exemple.log` : de vraies demandes, avec des heures et des adresses IP inventées.
- `../tests/cas_communs.json` : les 346 cas où Python et TypeScript doivent répondre pareil.
