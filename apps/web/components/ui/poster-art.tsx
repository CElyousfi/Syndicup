"use client";

import { useRef, useState } from "react";
import { useLottieArt } from "../../lib/feel/lottie-art";
import { suArtFor, suArtSrc } from "../../lib/su-art";
import { suLoopHas } from "../../lib/su-loops";
import { LoopArt } from "./loop-art";

/**
 * Affiche animée (public/illustrations/poster-*.png + .json, 1600×1000, art à droite) cadrée
 * « cover » sur son extrémité — miroitée en arabe pour libérer le côté du texte. Le cadrage de
 * l'animation (xMaxYMid slice) est exactement celui de l'image (object-cover object-right).
 * Le conteneur porte la taille et la position (className) ; il doit être positionné.
 *
 * Affiche vivante (déc. 2026, lib/su-loops.ts) : la scène peinte animée, carrée, calée à
 * l'extrémité sur toute la hauteur et montrée EN ENTIER — pas de parallaxe ici : son agrandissement
 * rognait le bas et le bord de la scène, qui vit déjà par elle-même. La scène se fond dans la
 * couleur de l'affiche par un dégradé de transparence côté texte (`.su-poster-scene`,
 * app/motion.css) : aucune arête, aucune bande plus sombre à la jointure. Long sur le vert (le
 * fond peint y est plus sombre que l'aplat de la carte), plus court sur l'encre (les fonds se
 * confondent déjà, et le sujet y est plus près du bord). Rien à miroiter en arabe : l'extrémité
 * suit le sens de lecture, le dégradé aussi.
 */
export function PosterArt({ name, className = "", ratio = false }: { name: string; className?: string; ratio?: boolean }) {
  const [ok, setOk] = useState(false);
  const [loopMissing, setLoopMissing] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const loop = suLoopHas(name) && !loopMissing;
  // Affiche du set de marque (lib/su-art.ts, variante P 1600×1000) : image fixe, sans Lottie.
  const art = suArtFor(name);
  const phase = useLottieArt(box, art || loop ? "" : name, { fit: "cover-end" });
  if (loop) {
    // Fond de l'affiche : encre pour l'annonce et la bienvenue, vert de marque pour les autres.
    const ink = name === "poster-annonce" || name === "poster-onboarding";
    const tone = ink ? "var(--color-ink)" : "var(--color-brand)";
    return (
      <span
        aria-hidden
        className={`overflow-hidden ${ratio ? "aspect-[8/5]" : ""} ${className.replace(/\bsu-parallax\b/, "")}`}
        style={{ backgroundColor: tone }}
      >
        <span data-tone={ink ? "ink" : "brand"} className="su-poster-scene absolute inset-y-0 end-0 aspect-square h-full overflow-hidden">
          <LoopArt name={name} onMissing={() => setLoopMissing(true)} />
        </span>
      </span>
    );
  }
  if (art) {
    return (
      <span aria-hidden className={`overflow-hidden ${ratio ? "aspect-[8/5]" : ""} ${className}`}>
        <img src={suArtSrc(art, "P").src} alt="" className="absolute inset-0 size-full object-cover object-right rtl:-scale-x-100" />
      </span>
    );
  }
  return (
    <span aria-hidden className={`overflow-hidden ${ratio ? "aspect-[8/5]" : ""} ${className}`}>
      <img
        src={`/illustrations/${name}.png`}
        alt=""
        ref={(img) => {
          if (img?.complete && img.naturalWidth > 0 && !ok) setOk(true);
        }}
        onLoad={() => setOk(true)}
        className={`absolute inset-0 size-full object-cover object-right transition-opacity rtl:-scale-x-100 duration-300 ${ok && phase === "rest" ? "opacity-100" : "opacity-0"}`}
      />
      <span ref={box} className={`pointer-events-none absolute inset-0 rtl:-scale-x-100 ${phase === "live" ? "" : "invisible"}`} />
    </span>
  );
}
