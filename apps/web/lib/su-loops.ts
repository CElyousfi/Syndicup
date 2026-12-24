/**
 * Boucles vivantes (déc. 2026) — scènes peintes animées, dans le style du site vitrine, qui
 * prennent la place des illustrations partout où ces noms sont affichés. Mêmes noms et mêmes
 * fichiers que le mobile (apps/mobile/assets/videos/<nom>.*).
 *
 * Fichiers : public/videos/loops/<nom>.jpg (première image) + .webm + .mp4 (boucle muette sans
 * couture, carrée) ; pour les pictogrammes : .jpg + .webp (image animée, pas de lecteur vidéo).
 * Ils sont posés au build par scripts/illustrations/fetch-loops.mjs. Fichier absent : l'affiche
 * ne charge pas et le composant retombe sur l'illustration d'avant — jamais d'image cassée.
 *
 * Images par défaut de la résidence, peintes (`photo-<clé>.jpg`, posées au build avec les boucles) :
 * `SU_PAINTED` dit si elles sont en place — décidé au build par next.config.mjs (les fichiers sont
 * posés avant `next dev|build`). Absentes : photos d'origine. Le panneau de connexion, lui, garde
 * son illustration d'origine (décision du 24/12).
 */
export const SU_PAINTED = process.env.NEXT_PUBLIC_SU_PAINTED === "1";
const SCENES = [
  "empty-ag", "empty-annonces", "empty-appels", "empty-documents", "empty-incidents", "empty-lcd", "empty-litiges", "empty-lots",
  "empty-notifications", "empty-parkings", "empty-personnel", "empty-reservations", "empty-residences", "empty-search", "empty-taches",
  "empty-visites", "offline", "ok-general", "ok-incident", "ok-invitation", "ok-paiement", "ok-reservation", "ok-visiteur", "ok-vote",
  "poster-ag", "poster-annonce", "poster-onboarding", "poster-securite", "poster-transparence",
  // Tour 2 (24 déc.) : accès et états de compte, erreurs, états vides qui n'avaient qu'un pictogramme.
  "auth-invitation", "auth-suspendu", "auth-update", "auth-validation", "err-erreur", "err-interdit",
  "empty-agenda", "empty-cabinet", "empty-invitations", "empty-occupants", "empty-resolutions",
] as const;

const ICONS = [
  "quick-ag", "quick-appel", "quick-copropriete", "quick-incident", "quick-invitation", "quick-paiement", "quick-payer", "quick-reservation",
  "quick-sejour", "quick-visiteur",
] as const;

const SCENE_SET: ReadonlySet<string> = new Set(SCENES);
const ICON_SET: ReadonlySet<string> = new Set(ICONS);

/** Une boucle vivante existe pour ce nom d'illustration. */
export const suLoopHas = (name: string) => SCENE_SET.has(name) || ICON_SET.has(name);
/** Petit format : image animée (.webp) plutôt que vidéo. */
export const suLoopIsIcon = (name: string) => ICON_SET.has(name);
/** Chemin sans extension. */
export const suLoopBase = (name: string) => `/videos/loops/${name}`;
/**
 * Tailles d'affichage d'une scène peinte (côté du carré, px) — une scène est une image pleine :
 * trop petite, elle fait « vignette » et l'écran paraît vide autour.
 *  - PAGE : l'état vide ou l'écran de résultat EST le contenu (liste vide, accès refusé, 404).
 *  - SECTION : dans une carte, sous un titre de section, une colonne étroite, une erreur de section.
 *  - PUBLIC : écrans d'accès (colonne de 400 px : invitation, compte en attente, suspendu).
 *  - MODAL : dans une fenêtre modale.
 * Toujours bornées à 72 % de la largeur de l'écran (components/ui/illustration.tsx).
 */
export const SU_SCENE_PAGE = 280;
export const SU_SCENE_SECTION = 200;
export const SU_SCENE_PUBLIC = 220;
export const SU_SCENE_MODAL = 168;
/** Rayon des coins selon la taille affichée : 28 en grand, plus serré en petit (comme le mobile). */
export const suLoopRadius = (size: number) => Math.min(28, Math.max(10, Math.round(size * 0.14)));
