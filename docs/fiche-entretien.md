# Fiche d'entretien

## Le projet en trois phrases

Gaïndé lit le journal d'un site web, reconnaît les attaques et les explique à quelqu'un qui n'est pas du métier. Le modèle pèse 229 Ko et tourne dans le navigateur : le journal, plein d'adresses IP de clients, ne quitte jamais l'ordinateur. Il repère 85,5 % d'attaques écrites par des experts qu'il n'a jamais vues, contre 18,5 % pour une vingtaine de motifs classiques. Sur un vrai site attaqué, l'écart est plus petit, et je le dis.

## La démonstration, en une minute

1. **La porte** : cliquer sur « Visiteur suivant ». Montrer le passage surligné, puis les trois réponses : ce qu'il a demandé, ce qu'il voulait, quoi faire.
2. **Mon journal** : couper le wifi, puis « Choisir un fichier ». Ça marche quand même.
3. **Le rapport** : sept visiteurs louches, et d'abord les demandes auxquelles le site a répondu.
4. **La méthode** : taper `/recherche?q=l'été`, puis `/menu?plat=1' OR 1=1 --`. La nuit vire au rouge quand c'est une attaque.

## Les choix, et pourquoi

| Choix | Raison |
|---|---|
| Pas de serveur | Un journal contient des adresses IP, donc des données personnelles. La meilleure protection est de ne pas les recevoir |
| Une régression logistique | 229 Ko, sans carte graphique, et je peux montrer quelles lettres ont pesé. Un grand modèle de langue serait lourd, cher et difficile à expliquer |
| Des morceaux de lettres, pas des mots | `UnIoN/**/SeLeCt` n'est pas un mot, mais ses morceaux restent louches |
| Des règles à côté du modèle | `/.env` ou un outil qui dit son nom n'ont pas besoin d'apprentissage. Une règle sûre se lit et se teste |
| Le modèle ignore le navigateur | Dans les données, le navigateur trahit la réponse. Dans la vraie vie, non |
| Python et TypeScript | Python pour apprendre et pour les serveurs, TypeScript pour le site. 346 cas communs empêchent les deux de diverger |

## Dix questions probables

**99 %, c'est trop beau, non ?** Oui, et je le dis sur le site. Ces attaques sortent des mêmes outils que l'entraînement. C'est pour ça qu'il y a deux autres examens, venus d'ailleurs.

**C'est quoi, la fuite que tu as trouvée ?** Presque toutes les attaques du jeu de données ont été lancées en trois jours par des outils qui se présentaient comme Firefox 70. « Firefox 70, donc attaque » donne 93,8 % sans rien comprendre. J'ai retiré le navigateur et l'heure, et j'ai cherché des examens ailleurs.

**Et les copies ?** 250 311 injections SQL, mais 2 118 formes. Un découpage au hasard mettrait la même attaque des deux côtés. Je découpe par forme : une forme est apprise ou examinée, jamais les deux.

**Comment expliques-tu une décision ?** Le modèle est une somme de notes, une par morceau de texte. Je remets chaque note sur ses lettres et je garde la suite qui pèse le plus. L'explication est le calcul lui-même.

**Une erreur que tu as corrigée ?** La première version accusait 558 visites innocentes sur un vrai site : elle prenait les liens venus de Google pour des attaques. Je ne lis plus que ce qui suit le nom du site d'origine, avec des motifs simples. Plus tard, le modèle accusait des fichiers normaux de WordPress, parce que les outils avaient frappé ces dossiers. Je lui ai appris les mêmes adresses sans attaque.

**Et sur un vrai site ?** J'ai gardé un dernier examen, passé une seule fois : 213 205 visites d'un site indonésien attaqué en 2025. Gaïndé voit 83,7 % des adresses d'attaque, les motifs simples 79,7 %. Il accuse 198 visites ordinaires, environ une sur mille, à cause d'adresses avec des barres verticales. Les motifs, aucune.

**Alors pourquoi ne pas garder les motifs ?** Je garderais les deux. Les motifs pour bloquer, parce qu'ils ne se trompent presque jamais. Le modèle pour prévenir, parce qu'il voit les formes que personne n'a encore écrites : 85,5 % contre 18,5 % sur les essais de l'OWASP.

**Pourquoi ne pas avoir corrigé ces fausses alertes ?** Parce que je les ai vues dans l'examen final. Si je corrige, je n'ai plus le droit d'afficher cette note : il me faut un nouveau journal. C'est la prochaine étape.

**Que rate-t-il ?** Tout ce qui n'est pas dans l'adresse : le contenu des formulaires, une attaque lente, un mot de passe volé. Et les ordres au serveur sont la famille la moins bien vue, 77 %.

**Comment le mettre en production ?** La commande `python -m gainde` tourne sur le serveur, chaque nuit ou en continu. Je commencerais par prévenir sans bloquer, je regarderais les fausses alertes pendant deux semaines, puis je bloquerais seulement les adresses qui insistent.

## Ce que je dois savoir expliquer

- Injection SQL et requête préparée, traversée de dossiers, script injecté (XSS), injection de commande, retour à la ligne caché dans un en-tête.
- L'encodage des adresses : pourquoi `%2527` est un double déguisement.
- Précision, rappel, seuil, et pourquoi l'exactitude seule trompe.
- Fuite de données et découpage par groupe.
- Le hachage des morceaux : collisions, et pourquoi 32 768 cases suffisent.
- Politique de sécurité du contenu (CSP), Web Worker.
- Le lien avec un SOC et un SIEM : lire des journaux, trier les alertes, expliquer.

## Ligne pour le CV

**Gaïndé** (https://gainde.onrender.com), détection d'attaques web dans les journaux de serveur (Python, scikit-learn, TypeScript, React, Web Worker) : modèle explicable de 229 Ko exécuté dans le navigateur, entraîné sur 907 814 requêtes après avoir trouvé et retiré une fuite de données. 85,5 % des attaques de l'OWASP Core Rule Set détectées sur des règles jamais vues, contre 18,5 % pour des motifs classiques.
