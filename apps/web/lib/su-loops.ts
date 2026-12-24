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
 * Série peinte de l'accueil et des photos par défaut (`welcome-hero-v2`, `photo-<clé>.jpg`, mêmes
 * fichiers posés au build) : `SU_PAINTED` dit si elle est en place — décidé au build par
 * next.config.mjs (les fichiers sont posés avant `next dev|build`). Absente : vidéo et photos d'origine.
 */
export const SU_PAINTED = process.env.NEXT_PUBLIC_SU_PAINTED === "1";
const SCENES = [
  "empty-ag", "empty-annonces", "empty-appels", "empty-documents", "empty-incidents", "empty-lcd", "empty-litiges", "empty-lots",
  "empty-notifications", "empty-parkings", "empty-personnel", "empty-reservations", "empty-residences", "empty-search", "empty-taches",
  "empty-visites", "offline", "ok-general", "ok-incident", "ok-invitation", "ok-paiement", "ok-reservation", "ok-visiteur", "ok-vote",
  "poster-ag", "poster-annonce", "poster-onboarding", "poster-securite", "poster-transparence",
  // Tour 2 (24 déc.) : accès et états de compte, erreurs, états vides qui n'avaient qu'un pictogramme.
  "auth-invitation", "auth-login", "auth-suspendu", "auth-update", "auth-validation", "err-erreur", "err-interdit",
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
/** Rayon des coins selon la taille affichée : 28 en grand, plus serré en petit (comme le mobile). */
export const suLoopRadius = (size: number) => Math.min(28, Math.max(10, Math.round(size * 0.14)));
