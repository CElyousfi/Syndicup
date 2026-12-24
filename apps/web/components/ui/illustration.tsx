"use client";

import { useRef, useState, type ReactNode } from "react";
import { useLottieArt } from "../../lib/feel/lottie-art";
import { suArtDefaultVariant, suArtFor, suArtSrc } from "../../lib/su-art";
import { suLoopHas, suLoopRadius } from "../../lib/su-loops";
import { LoopArt } from "./loop-art";

/**
 * Illustration de marque (public/illustrations/<nom>.png + <nom>.json, mêmes fichiers que le
 * mobile). Vivante : quand elle apparaît, elle se construit (intro ≈ 1 s), puis respire
 * doucement quelques secondes avant de se poser (lib/feel/lottie-art).
 *
 *  - Premier rendu (serveur, hydratation) : l'image de repos, identique à la dernière image de
 *    l'intro — aucun saut quand l'animation prend le relais.
 *  - Montée côté client (navigation, modale, écran de succès) : l'image reste cachée le temps
 *    de jouer l'intro (700 ms au plus, sinon l'image de repos s'affiche).
 *  - Mouvement coupé (alive_v1, « Réduites », préférence système) : image de repos seule.
 *  - Fichier absent : le repli dessiné — jamais d'icône d'image cassée.
 *
 * Boucle vivante (déc. 2026, lib/su-loops.ts) : quand ce nom a sa scène peinte animée, elle
 * prend la place de l'illustration (carré aux coins arrondis) ; si ses fichiers manquent, tout
 * ce qui précède reste le repli.
 *
 * `sceneSize` : taille de la scène peinte quand elle doit être plus grande que l'illustration
 * d'avant — c'est une image pleine, pas un pictogramme détouré : à la taille d'une vignette elle
 * fait « timbre-poste ». Le repli garde `size`. Jamais plus large que l'écran d'un téléphone.
 */
export function Illustration({
  name,
  size = 160,
  sceneSize,
  fallback,
  className = "",
  idle = true,
}: {
  name: string;
  size?: number;
  /** Taille de la scène peinte (boucle vivante) ; par défaut `size`. */
  sceneSize?: number;
  fallback?: ReactNode;
  className?: string;
  /** Respiration après l'intro (désactivée pour les pictogrammes en grille). */
  idle?: boolean;
}) {
  const [png, setPng] = useState<"loading" | "ok" | "absent">("loading");
  const [loopMissing, setLoopMissing] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  const loop = suLoopHas(name) && !loopMissing;
  // Planche du set de marque (lib/su-art.ts) livrée pour ce nom : image fixe, pas de Lottie.
  const art = suArtFor(name);
  const phase = useLottieArt(box, art || loop ? "" : name, { idle: idle && !name.startsWith("quick-") });
  if (loop) {
    const s = sceneSize ?? size;
    return (
      <span
        className={`relative inline-flex shrink-0 overflow-hidden ${className}`}
        style={{ width: s, height: s, maxWidth: "72vw", maxHeight: "72vw", borderRadius: suLoopRadius(s) }}
      >
        <LoopArt name={name} onMissing={() => setLoopMissing(true)} />
      </span>
    );
  }
  if (art) {
    const { src, srcSet } = suArtSrc(art, suArtDefaultVariant(art));
    return (
      <span className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
        <img src={src} srcSet={srcSet} alt="" width={size} height={size} decoding="async" className="size-full object-contain" />
      </span>
    );
  }
  const showPng = png === "ok" && phase === "rest";
  return (
    <span className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      {png === "absent" || (png === "loading" && phase === "rest") ? (
        <span className="absolute inset-0 flex items-center justify-center">{fallback}</span>
      ) : null}
      {png !== "absent" ? (
        <img
          src={`/illustrations/${name}.png`}
          alt=""
          width={size}
          height={size}
          ref={(img) => {
            // Image déjà en cache avant l'hydratation : onLoad ne repasse pas.
            if (img?.complete && img.naturalWidth > 0 && png === "loading") setPng("ok");
          }}
          onLoad={() => setPng("ok")}
          onError={() => setPng("absent")}
          className={`relative size-full object-contain transition-opacity duration-300 ${showPng ? "opacity-100" : "opacity-0"}`}
        />
      ) : null}
      <span ref={box} aria-hidden className={`pointer-events-none absolute inset-0 ${phase === "live" ? "" : "invisible"}`} />
    </span>
  );
}
