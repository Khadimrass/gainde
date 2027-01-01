import { t } from "../lib/langue";

export type Pose = "base" | "severe" | "accueil" | "the";
const POSES: Pose[] = ["base", "severe", "accueil", "the"];
const decrire = (): Record<Pose, string> => ({
  base: t("Le gardien, assis devant la porte du restaurant, lève la main", "The guard, sitting at the restaurant door, raises his hand"),
  severe: t("Le gardien, l'air sévère, refuse l'entrée", "The guard, looking stern, refuses entry"),
  accueil: t("Le gardien sourit et ouvre la porte", "The guard smiles and opens the door"),
  the: t("Le gardien boit son thé", "The guard drinks his tea"),
});

/** Quatre dessins parfaitement superposés : on passe de l'un à l'autre en fondu. */
export function Gardien({ pose }: { pose: Pose }) {
  return (
    <div className="gardien" role="img" aria-label={decrire()[pose]}>
      <span className="halo" aria-hidden="true" />
      <img className="lune" src="/images/lune.webp" alt="" width={640} height={640} />
      <img className="lune rousse" src="/images/lune-rousse.webp" alt="" width={640} height={640} />
      {POSES.map((p) => (
        <img key={p} src={`/images/gardien-${p}.webp`} alt="" width={864} height={1152} data-ici={p === pose || undefined} />
      ))}
      <i className="vapeur" aria-hidden="true" />
      <i className="vapeur" aria-hidden="true" />
      <i className="vapeur" aria-hidden="true" />
    </div>
  );
}
