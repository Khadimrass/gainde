import type { Classe } from "../gardien/modele";
import type { Fait } from "../gardien/rapport";
import { langue, t } from "./langue";

/** Chaque famille d'attaque, en mots de tous les jours. */
export const faits = (): Record<Fait, { nom: string; voulait: string; faire: string; image: string }> => ({
  base: {
    nom: t("Faire parler la base de données", "Make the database talk"),
    voulait: t("Poser une question piégée à ta base de données, pour en sortir les clients, les réservations ou les mots de passe.", "Ask your database a trick question, to pull out customers, bookings or passwords."),
    faire: t("Mets ton site et ses extensions à jour. Si le site est fait sur mesure, demande à ton développeur s'il utilise des requêtes préparées.", "Update your site and its plugins. If it is custom made, ask your developer whether it uses prepared statements."),
    image: "v-base",
  },
  fichiers: {
    nom: t("Lire des fichiers privés", "Read private files"),
    voulait: t("Ouvrir un fichier qui n'est pas pour le public : des réglages, des mots de passe, une vieille sauvegarde.", "Open a file that is not for the public: settings, passwords, an old backup."),
    faire: t("Vérifie qu'aucune sauvegarde ni aucun fichier de réglages ne traîne dans le dossier du site.", "Check that no backup or settings file is lying around in the site folder."),
    image: "v-fichiers",
  },
  commande: {
    nom: t("Donner des ordres au serveur", "Give orders to the server"),
    voulait: t("Faire obéir la machine qui porte ton site, comme s'il était assis devant.", "Make the machine behind your site obey him, as if he were sitting at it."),
    faire: t("Mets à jour le serveur et le site. Si cette page existe chez toi, montre cette ligne à la personne qui s'en occupe.", "Update the server and the site. If this page exists on your site, show this line to the person who looks after it."),
    image: "v-commande",
  },
  code: {
    nom: t("Faire exécuter son programme", "Run his own program"),
    voulait: t("Glisser son propre programme dans ton site, pour qu'il le lance à ta place.", "Slip his own program into your site so that it runs it for him."),
    faire: t("Mets le site à jour et supprime les extensions que tu n'utilises plus.", "Update the site and remove the plugins you no longer use."),
    image: "v-code",
  },
  script: {
    nom: t("Piéger tes clients", "Trap your customers"),
    voulait: t("Cacher un petit programme dans une de tes pages, qui s'activerait chez tes clients.", "Hide a small program in one of your pages that would run on your customers' devices."),
    faire: t("Mets le site à jour, surtout les formulaires, la recherche et les commentaires.", "Update the site, especially forms, search and comments."),
    image: "v-script",
  },
  reponse: {
    nom: t("Fausser les réponses du site", "Fake the site's answers"),
    voulait: t("Ajouter ses propres lignes dans ce que ton site répond, pour tromper le navigateur d'un client.", "Add his own lines to what your site answers, to fool a customer's browser."),
    faire: t("Mets à jour le serveur web. Les versions récentes refusent ces retours à la ligne cachés.", "Update the web server. Recent versions reject these hidden line breaks."),
    image: "v-relais",
  },
  ailleurs: {
    nom: t("Se servir du site comme relais", "Use the site as a relay"),
    voulait: t("Voir si ton site accepte d'aller chercher une page ailleurs à sa place, pour se cacher derrière toi.", "See whether your site will fetch a page elsewhere for him, so he can hide behind you."),
    faire: t("Vérifie que ton site n'ouvre pas l'adresse d'un autre site quand on la lui donne.", "Check that your site does not open another site's address when someone hands it one."),
    image: "v-relais",
  },
  outil: {
    nom: t("Un outil d'attaque automatique", "An automatic attack tool"),
    voulait: t("Chercher toutes tes faiblesses d'un coup. Ce visiteur n'est pas une personne, c'est un programme fait pour ça.", "Look for all your weak spots at once. This visitor is not a person but a program made for it."),
    faire: t("Bloque son adresse, puis mets ton site à jour : il passe chez tout le monde.", "Block his address, then update your site: he visits everyone."),
    image: "v-robot",
  },
  fouille: {
    nom: t("Essayer toutes les portes", "Try every door"),
    voulait: t("Demander des dizaines de pages qui n'existent pas, en espérant en trouver une oubliée ouverte.", "Ask for dozens of pages that do not exist, hoping to find one left open."),
    faire: t("Bloque son adresse si elle revient.", "Block his address if it comes back."),
    image: "v-sac",
  },
  passe: {
    nom: t("Deviner un mot de passe", "Guess a password"),
    voulait: t("Essayer des mots de passe l'un après l'autre sur ta page de connexion.", "Try one password after another on your login page."),
    faire: t("Choisis un mot de passe long, active la double vérification, et limite le nombre d'essais.", "Pick a long password, turn on two-step login, and limit the number of attempts."),
    image: "v-cles",
  },
});

export const titreVoleur = (c: Exclude<Classe, "client">) => (c === "outil" ? t("C'est un robot voleur !", "It's a robot burglar!") : t("C'est un cambrioleur !", "It's a burglar!"));

/** Ce que le site a répondu, dit simplement. */
export function reponse(statut: number): string {
  if (statut >= 200 && statut < 300) return t(`Ton site a répondu ${statut} : il a servi la page. Ça ne veut pas dire que l'attaque a marché, mais regarde cette page en premier.`, `Your site answered ${statut}: it served the page. That does not mean the attack worked, but look at this page first.`);
  if (statut >= 300 && statut < 400) return t(`Ton site l'a envoyé vers une autre page (${statut}).`, `Your site sent him to another page (${statut}).`);
  if (statut === 404) return t("Ton site a répondu que cette page n'existe pas (404).", "Your site answered that this page does not exist (404).");
  if (statut >= 400 && statut < 500) return t(`Ton site a refusé (${statut}).`, `Your site refused (${statut}).`);
  return t(`Ton site a eu une erreur en répondant (${statut}). C'est à regarder : l'attaque l'a peut-être gêné.`, `Your site hit an error while answering (${statut}). Worth a look: the attack may have disturbed it.`);
}

/** « Poser une question » devient « Il veut poser une question ». */
export const ilVeut = (f: Fait) => {
  const v = faits()[f].voulait;
  return `${t("Il veut", "He wants to")} ${v[0].toLowerCase()}${v.slice(1)}`;
};

const local = () => (langue() === "fr" ? "fr-FR" : "en-GB");
export const nombre = (n: number) => n.toLocaleString(local());
export const pourcent = (x: number, chiffres = 1) => x.toLocaleString(local(), { style: "percent", maximumFractionDigits: chiffres });
export const jour = (ms: number) => new Date(ms).toLocaleDateString(local(), { day: "numeric", month: "long", year: "numeric" });
export const pluriel = (n: number, un: string, plusieurs: string) => `${nombre(n)} ${n > 1 || (n === 0 && langue() === "en") ? plusieurs : un}`;
