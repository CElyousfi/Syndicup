"use client";

import { useEffect, useRef, useState } from "react";
import { ambientOn } from "../../lib/feel/prefs";
import { suLoopBase, suLoopIsIcon } from "../../lib/su-loops";

/**
 * Boucle vivante : la première image tout de suite, puis la scène animée par-dessus (vidéo muette
 * en boucle ; image animée pour les pictogrammes).
 *
 *  - La scène animée n'est montée que si elle est VUE : dans l'écran (ou tout près) et réellement
 *    affichée — une affiche rendue deux fois (bandeau mobile + fond bureau) ne décode qu'une vidéo,
 *    et rien ne tourne hors écran. En revenant à l'écran elle repart de la première image, qui est
 *    l'affiche : aucun saut.
 *  - Image fixe seule si le mouvement est réduit, l'appareil modeste ou alive_v1 coupé : la vidéo
 *    n'est alors pas montée du tout ; `.su-ambient-video` (app/motion.css) la masque aussi si le
 *    réglage change pendant que la page est ouverte.
 *  - [onMissing] : l'affiche n'a pas chargé — l'appelant rend son repli (illustration d'avant).
 *
 * Le conteneur est positionné et rogné par l'appelant ; ce composant remplit sa boîte.
 */
export function LoopArt({ name, onMissing, eager = false }: { name: string; onMissing?: () => void; eager?: boolean }) {
  const base = suLoopBase(name);
  const poster = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);

  // Erreur de chargement partie avant l'hydratation : l'image est « complète » mais vide.
  useEffect(() => {
    const img = poster.current;
    if (img?.complete && img.naturalWidth === 0) onMissing?.();
  }, [onMissing]);

  useEffect(() => {
    const img = poster.current;
    if (!img || !ambientOn()) return;
    if (typeof IntersectionObserver === "undefined") {
      setLive(true);
      return;
    }
    const io = new IntersectionObserver((entries) => setLive(entries.some((e) => e.isIntersecting)), { rootMargin: "160px" });
    io.observe(img);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <img
        ref={poster}
        src={`${base}.jpg`}
        alt=""
        decoding="async"
        loading={eager ? "eager" : "lazy"}
        onError={onMissing}
        className="absolute inset-0 size-full object-cover"
      />
      {!live ? null : suLoopIsIcon(name) ? (
        <img src={`${base}.webp`} alt="" aria-hidden decoding="async" className="su-ambient-video absolute inset-0 size-full object-cover" />
      ) : (
        <video className="su-ambient-video absolute inset-0 size-full object-cover" poster={`${base}.jpg`} autoPlay muted loop playsInline preload="auto" aria-hidden>
          <source src={`${base}.webm`} type="video/webm" />
          <source src={`${base}.mp4`} type="video/mp4" />
        </video>
      )}
    </>
  );
}
