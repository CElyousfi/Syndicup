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

## Boucles vivantes (déc. 2026) — tout ce que les deux apps montrent en image

59 visuels des deux apps sont des **scènes peintes**, dans le style du site vitrine (gouache, mêmes
personnages, Dari). Aucune fonctionnalité ne change : mêmes écrans, seule l'image est remplacée.

**La connexion et l'accueil gardent leur art d'origine** (décision Charaf du 24/12, après essai
d'une scène peinte en production : l'illustration d'origine remplit mieux le panneau) : vidéo
`welcome-hero` (panneau de connexion web, accueil mobile) et planche A01 (connexion mobile).
L'archive contient encore `welcome-hero-v2` et `auth-login` ; le script ne les pose plus.

| Famille | Noms | Où |
|---|---|---|
| États vides (21) | `empty-*` | listes vides ; + `empty-cabinet`, `-agenda`, `-invitations`, `-occupants`, `-resolutions` là où il n'y avait qu'un pictogramme |
| Succès (7), hors ligne | `ok-*`, `offline` | écrans de confirmation, chargement en échec |
| Accès (4) | `auth-invitation`, `-suspendu`, `-validation`, `-update` | invitation, compte suspendu / en validation / sans accès, mise à jour requise |
| Erreurs (2) | `err-interdit`, `err-erreur` | section réservée (403), erreur inattendue |
| Affiches (5) | `poster-*` | cartes-affiches du tableau de bord |
| Pictogrammes (10) | `quick-*` | actions rapides (48 px) |
| Onboarding (4) | `ob-<n>-<nom>-v2` | les 4 pages d'onboarding (mobile) |
| Images par défaut de la résidence (5) | `photo-accueil`, `-entree`, `-cour`, `-salle`, `-piscine` | bandeaux de page, carte héro, espaces communs (tant que le syndic n'a pas mis ses photos) |

Les images animées de Dari (mêmes fichiers que le site) restent telles quelles.

- **Onboarding** : les vidéos d'origine (collage, gardées le 27/10) restent dans le dépôt et
  servent de repli. Les scènes peintes prennent leur place **quand elles sont posées** : mobile
  `SuIllustration.painted('ob-1-residence')` → `ob-1-residence-v2` si livré. Pour revenir aux
  vidéos d'origine : retirer `ob-…-v2` du filtre `NAME` de `fetch-loops.mjs` (comme l'accueil).
- **Images par défaut de la résidence** : images FIXES peintes (l'app les anime déjà par dérive et
  parallaxe) ; mobile `photoAffichee()` / `photoDefautAsset()` (`core/widgets/photos.dart`), web
  `PHOTOS_DEFAUT` (`lib/photos.ts`, `SU_PAINTED` décidé au build par `next.config.mjs` selon la
  présence des fichiers). Les photos d'origine restent dans le dépôt, en repli.
- **Fichiers** (mêmes noms que les illustrations) :
  - scènes et affiches : `<nom>.mp4` (H.264, 624×624 ; accueil et onboarding 720×720 ; muette,
    7,9 s) + `<nom>.jpg` (première image) ; web : `<nom>.webm` (VP9) en plus ;
  - pictogrammes : `<nom>.webp` (image animée 144×144, boucle infinie) + `<nom>.jpg` ;
  - images de la résidence : `photo-<clé>.jpg`.
  - mobile `apps/mobile/assets/videos/` (113 fichiers, ≈ 15,8 Mo ajoutés à l'app) ; web
    `apps/web/public/videos/loops/` (157 fichiers).
- **Boucle sans couture** : chaque clip est joué à l'endroit puis à l'envers (aller-retour) : la
  dernière image est la première, sans fondu ni saut. D'où la règle d'écriture des mouvements :
  des gestes sur place (balancer, respirer, flotter), jamais un déplacement (un personnage qui
  marche reculerait au retour).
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
  elle suit le sens de lecture, rien n'est miroité en arabe) et la fond dans la couleur de
  l'affiche (voir « Place et taille »). Repli : l'illustration d'avant (fichier absent, erreur de
  lecture).
- **Web** : `lib/su-loops.ts` (liste des noms) + `components/ui/loop-art.tsx` ; `Illustration` et
  `PosterArt` rendent la boucle pour ces noms, et retombent sur l'illustration d'avant si l'affiche
  `.jpg` ne charge pas.
- **Place et taille** (revue du 24/12, sur l'app en production) — une scène peinte est une image
  pleine, pas un pictogramme détouré : à la taille de l'illustration d'avant (150 px) elle fait
  « vignette » et la page paraît vide autour. Elle a donc sa propre taille (`sceneSize`, le repli
  garde la sienne) :

  | Où | Web (`lib/su-loops.ts`) | Mobile |
  |---|---|---|
  | L'état vide / le résultat EST la page (liste vide, accès refusé, 404, succès plein écran) | `SU_SCENE_PAGE` 280 | 200 (états vides), jusqu'à 300 (succès) |
  | Dans une carte, sous un titre de section, colonne étroite, erreur de chargement | `SU_SCENE_SECTION` 200 — `<EmptyState size="section">` | — |
  | Écrans d'accès (colonne de 400 px) et erreur de page | `SU_SCENE_PUBLIC` 220 | 200 (`sceneSize`) |
  | Dans une modale | `SU_SCENE_MODAL` 168 | — |
  | Actions rapides | 48 | 48 |

  Sur le web la scène ne dépasse jamais 72 % de la largeur de l'écran (téléphone).
  **Affiches** : la scène est montrée en entier (pas de parallaxe : son agrandissement rognait le
  bas et le bord) et se fond dans l'affiche par un dégradé de transparence — long sur le vert
  (60 % du carré : le fond peint est plus sombre que l'aplat de la carte, un fondu court laissait
  une bande verticale), plus court sur l'encre (38 % : les fonds se confondent déjà, et le sujet
  est plus près du bord). Web : `.su-poster-scene` (`app/motion.css`) ; mobile : `PosterArt._loop`.
  **404** : toute adresse inconnue sous `/<langue>/…` rend la 404 de l'app
  (`app/[locale]/[...rest]/page.tsx` → `not-found.tsx`), plus la page nue du framework.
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
