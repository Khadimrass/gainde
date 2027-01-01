import { useEffect } from "react";

export type Ton = "danger" | "calme";
const COULEURS: Record<Ton, string> = { danger: "#ff8b6a", calme: "#bde5df" };

/** Le fond de toute la page suit ce que voit le gardien : corail pour un voleur, lagon quand tout va bien. */
export function useTon(ton: Ton) {
  useEffect(() => {
    document.documentElement.dataset.ton = ton;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COULEURS[ton]);
  }, [ton]);
}
