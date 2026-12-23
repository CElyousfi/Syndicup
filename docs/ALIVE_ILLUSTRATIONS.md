# Illustrations vivantes (alive_v1)

Les 43 illustrations de l'app (accueil, onboarding, écrans de succès, états vides, actions
rapides, affiches) sont **dessinées en vectoriel et animées**, une seule source pour le web et le
mobile. Elles remplacent les PNG générés par IA (styles inégaux, mains réalistes, artefacts).

## Langage visuel

- Formes plates et épaisses, une **profondeur pleine** dans le ton plus sombre (lumière en haut à
  gauche), coins arrondis partout, aucun dégradé, aucun texte.
- Palette de marque uniquement : verts (`#1E7552` et ses tons), lime `#E3EF8D` pour l'accent
  (coches, pièces, lumière), sauge, greige, blanc, encre.
- Le **symbole** de la marque (deux chevrons montants, le bas sur une courte tige) est le motif
  récurrent, à sa géométrie exacte — tracée depuis `apps/mobile/assets/images/logo-foreground.png`
  (`objects.symbol`, `objects.app_tile`) : marque sur les urnes et le pupitre, tuile d'app sur le
  téléphone, badge carré arrondi du succès général. `welcome-hero` et `poster-onboarding`
  (`scenes_logo.py`) : la résidence se pose, la tige et le chevron du bas montent derrière le toit,
  le chevron du haut se pose au-dessus ; ensuite, une lente poussée vers le haut.
- `syndicuplogo.png` (racine du repo) est l'ancien logo : ne plus s'en servir.
- Une scène = une « scène » teintée (disque sauge pâle) + l'objet + 2–3 étincelles lime.

## Ce que fait chaque famille

| Famille | Intro (à l'apparition) | Respiration (après) |
|---|---|---|
| `ok-*` succès | l'objet arrive, le badge lime saute, la coche se trace, confettis | l'objet flotte, confettis scintillent |
| `empty-*`, `offline` | l'objet se pose (≈ 1 s) | un seul geste propre à l'objet : l'étiquette se balance, la cloche oscille, la loupe cherche, la balance hésite |
| `ob-*`, `welcome-hero` | la scène se construit en séquence (≈ 1,3 s) | fenêtres qui s'allument, arbres, nuages, votes qui voyagent jusqu'à l'urne, goutte qui tombe |
| `quick-*` (grilles, 48 px) | assemblage court (≈ 0,6 s) | **aucune** (plusieurs côte à côte) |
| `poster-*` | l'art entre dans la moitié droite | ondes du mégaphone, bulletin qui tombe dans l'urne, barres qui respirent |

La respiration est **plafonnée à 3 cycles (≈ 12 s)**, puis l'illustration se pose — même règle
que les pastilles (rien ne boucle indéfiniment).

## Contrat d'exécution (les deux apps)

- Fichiers frères dans `apps/web/public/illustrations/` et `apps/mobile/assets/illustrations/` :
  `<nom>.json` (Lottie) et `<nom>.png` (**image de repos**, rendue depuis l'animation : identique
  pixel pour pixel à la fin de l'intro — la bascule est invisible).
- Frise : marqueur `intro` = `[0, repos)`, marqueur `idle` = `[repos, fin)`.
- Mouvement coupé (alive_v1 à OFF, « Animations réduites », préférence système) : image de repos
  seule — sur le web, le lecteur n'est même pas téléchargé.
- Mode lite / appareil modeste : intro oui, respiration non.
- Hors écran : pause (web : IntersectionObserver ; mobile : TickerMode).

### Web (`lib/feel/lottie-art.ts`)

- `lottie-web` **light** (rendu SVG, sans expressions ni `eval`), 163 kB / ≈ 45 kB gz, dans un
  chunk paresseux chargé à la **première illustration visible** — aucune page ne le charge
  d'emblée, les pages publiques ne bougent pas (D5 ; règle ESLint : seul `lib/feel/lottie-art`
  peut l'importer).
- Rendu serveur / hydratation : l'image de repos s'affiche, l'animation prend le relais sur la
  même image puis respire. Montée côté client (navigation, modale, écran de succès) : l'intro
  joue (si le lecteur n'est pas prêt en 700 ms, l'image de repos s'affiche).
- Le middleware laisse passer `illustrations/` (les `.json` étaient sinon redirigés vers une URL
  localisée).
- La page publique de connexion garde l'image de repos statique de `welcome-hero` (D5).

### Mobile (`lib/core/widgets/illustration.dart`)

- Paquet `lottie` ; `SuIllustration` et `PosterArt` jouent l'intro au montage puis la
  respiration ; sinon `Image.asset` du PNG.
- Tests : `test/illustration_test.dart` (repli, image de repos sans `.json`, mouvement réduit).

## Modifier ou ajouter une illustration

Tout est du code dans `scripts/illustrations/` (voir son README) : objets réutilisables
(`objects.py`), scènes par famille (`scenes_*.py`), export vers les deux apps (`tools/export.py`).
Ne jamais modifier un `.json` ou un `.png` à la main : ils sont régénérés.

## Illustrations vidéo (accueil et onboarding)

L'accueil (`welcome-hero`) et les quatre pages d'onboarding (`ob-1` → `ob-4`) utilisent des
illustrations **éditoriales** (style collage mid-century, grain d'impression) animées en vidéo.

- **Fabrication** : images générées (Higgsfield, ChatGPT/GPT Image) sur références de style, puis
  animées image→vidéo ; le premier plan doit rester identique à l'image.
- **Mise en boucle** : `scripts/illustrations/tools/video_loop.py in.mp4 out.mp4 out.png` —
  fondu des 12 dernières images dans les premières (boucle sans couture), suppression des textes
  inventés sur les boutons (`--erase x0,y0,x1,y1`), H.264 720 px sans son (≈ 400 Ko), première
  image en affiche. Web : une copie WebM/VP9 en plus (`ffmpeg … -c:v libvpx-vp9 -crf 33 -b:v 0`).
- **Fichiers** : `apps/mobile/assets/videos/<nom>.mp4|.jpg` ; web (panneau de connexion)
  `apps/web/public/videos/welcome-hero.webm|.mp4|.jpg`.
- **Lecture** : mobile `SuVideoArt` (`core/widgets/video_art.dart`, paquet `video_player`) — muette,
  en boucle, seulement sur la page visible ; image fixe si mouvement réduit, mode lite ou alive_v1
  coupé ; repli sur l'illustration Lottie si les fichiers manquent. Web : `<video>` sans JavaScript,
  masquée par CSS (`.su-ambient-video`, `app/motion.css`) dans les mêmes cas ; le middleware laisse
  passer `videos/`.

## Boucles vivantes (déc. 2026) — états vides, succès, affiches, pictogrammes

39 visuels des deux apps ont leur **scène peinte animée**, dans le style du site vitrine (gouache,
mêmes personnages, Dari) : 16 états vides (`empty-*`), 7 succès (`ok-*`), `offline`, 5 affiches du
tableau de bord (`poster-*`) et 10 pictogrammes d'actions rapides (`quick-*`). Aucune fonctionnalité
ne change : ce sont les mêmes noms, aux mêmes endroits ; seule l'image affichée est remplacée.
L'accueil, l'onboarding et les images animées de Dari restent tels quels.

- **Fichiers** (mêmes noms que les illustrations) :
  - scènes et affiches : `<nom>.mp4` (H.264, 624×624, muette, 7,9 s) + `<nom>.jpg` (première image) ;
    web : `<nom>.webm` (VP9) en plus ;
  - pictogrammes : `<nom>.webp` (image animée 144×144, boucle infinie) + `<nom>.jpg`.
  - mobile `apps/mobile/assets/videos/` (78 fichiers, ≈ 9,7 Mo) ; web `apps/web/public/videos/loops/`.
- **Boucle sans couture** : chaque clip est joué à l'endroit puis à l'envers (aller-retour) : la
  dernière image est la première, sans fondu ni saut.
- **Ils ne sont pas dans le dépôt** : `scripts/illustrations/fetch-loops.mjs [mobile|web|all]` les
  pose depuis une archive vérifiée par son empreinte SHA-256. Il tourne tout seul avant
  `npm run dev|build` du web (`predev`/`prebuild`), dans la CI mobile et les builds iOS
  (`.github/workflows`), et dans `apps/mobile/tool/ios_release.sh`.
  **Build Android de release à la main : lancer le script avant `flutter build`** — sinon l'app se
  construit sans erreur mais sort avec les illustrations d'avant.
  À faire dès que possible : déposer ces fichiers dans le dépôt et retirer le script.
- **Mobile** : `SuIllustration` rend la boucle dès que `assets/videos/<nom>.jpg` est dans le
  manifeste (`SuIllustration.hasLoop`) — `SuVideoArt` (carré aux coins arrondis, rayon selon la
  taille) pour les scènes, `SuLoopImage` (image animée, pas de lecteur vidéo par vignette) pour les
  pictogrammes. `PosterArt` cale la scène carrée à l'extrémité de la carte (côté opposé au texte :
  elle suit le sens de lecture, rien n'est miroité en arabe) et fond son bord dans la couleur de
  l'affiche. Repli : l'illustration d'avant (fichier absent, erreur de lecture).
- **Web** : `lib/su-loops.ts` (liste des noms) + `components/ui/loop-art.tsx` ; `Illustration` et
  `PosterArt` rendent la boucle pour ces noms, et retombent sur l'illustration d'avant si l'affiche
  `.jpg` ne charge pas.
- **Mouvement** : mêmes règles que les vidéos d'accueil — image fixe seule si « Animations
  réduites », préférence système, mode lite (appareil modeste, économiseur) ou `alive_v1` coupé.
  Rien ne décode pour rien : sur le web la scène animée n'est montée que lorsqu'elle est à l'écran
  et réellement affichée (une affiche rendue en bandeau mobile ET en fond bureau ne lit qu'une
  vidéo) ; sur mobile la vidéo se met en pause quand son écran est recouvert par un autre
  (`TickerMode`). Si la lecture échoue, la scène peinte reste, immobile.
- **Fabrication** (Higgsfield, ≈ 2 crédits par scène) : deux scènes peintes côte à côte dans une
  image 16:9, animées en UN clip de 4 s (caméra fixe, rien ne traverse la séparation), puis
  recoupées en deux carrés et mises en aller-retour ; les 10 pictogrammes tiennent dans une demi-image.
  Référence de style : la planche du site vitrine. Détail et identifiants : doc projet
  `claude/app-animations-rive.md`.
