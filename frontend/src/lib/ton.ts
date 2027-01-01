import { useEffect } from "react";

export type Ton = "danger" | "calme";
const COULEURS: Record<Ton, string> = { danger: "#1e0f2c", calme: "#0d1836" };

/** Le fond de toute la page suit ce que voit le gardien : une nuit claire quand tout va bien, une lune rousse quand un voleur passe. */
export function useTon(ton: Ton) {
  useEffect(() => {
    document.documentElement.dataset.ton = ton;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COULEURS[ton]);
  }, [ton]);
}
