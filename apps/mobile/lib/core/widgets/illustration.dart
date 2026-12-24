import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:lottie/lottie.dart';

import '../feel/feel.dart';
import 'su_art.dart';
import 'video_art.dart';

/// Illustrations de marque VIVANTES (scripts/illustrations → docs/ALIVE_ILLUSTRATIONS.md).
///
/// Chaque illustration existe en deux fichiers frères dans `assets/illustrations/` :
///   `<nom>.png`  l'image de repos (rendue depuis l'animation : pixel pour pixel la même)
///   `<nom>.json` l'animation Lottie — mêmes fichiers que le web.
/// Frise : marqueur « intro » [0, repos) joué à l'apparition, marqueur « idle » [repos, fin)
/// boucle douce plafonnée ([idleCycles]) puis l'image se pose sur le repos.
///
/// Mouvement coupé (alive_v1, « Animations réduites », préférence système) : image de repos.
/// Mode lite (appareil modeste, économiseur) : intro oui, respiration non.
/// Hors écran (route recouverte) : TickerMode met l'animation en pause, sans coût.
/// Le manifeste des assets est lu UNE fois au démarrage (`SuIllustration.init`) : un fichier
/// absent rend le repli — jamais un trou ni une tentative de chargement vaine.
///
/// BOUCLE VIVANTE (déc. 2026) : quand `assets/videos/<nom>.mp4` + `.jpg` existent pour ce nom,
/// la scène peinte animée (carré aux coins arrondis, boucle sans couture) prend la place de
/// l'illustration ; celle-ci reste le repli si les fichiers manquent (si seule la lecture échoue,
/// la scène reste, immobile). Mêmes règles de mouvement que [SuVideoArt] : image fixe si
/// l'ambiance est coupée.
class SuIllustration extends StatelessWidget {
  const SuIllustration(this.name, {super.key, required this.fallback, this.size, this.sceneSize, this.fit = BoxFit.contain, this.idle = true});
  final String name;
  final Widget fallback;
  final double? size;

  /// Taille de la scène peinte (boucle vivante) quand elle doit être plus grande que
  /// l'illustration ou le pictogramme d'avant : c'est une image pleine, pas un motif détouré —
  /// trop petite, elle fait « vignette ». Par défaut [size] ; le repli garde toujours [size].
  final double? sceneSize;
  final BoxFit fit;

  /// Respiration après l'intro (jamais pour les pictogrammes `quick-*`, alignés en grille).
  final bool idle;

  static Set<String> _assets = const {};

  static Future<void> init() async {
    try {
      final m = await AssetManifest.loadFromAssetBundle(rootBundle);
      // `2.0x/` et autres variantes de densité ne figurent pas dans listAssets() : le chemin
      // logique suffit, Flutter choisit la densité au rendu.
      _assets = m.listAssets().where((a) => a.startsWith('assets/illustrations/') || a.startsWith('assets/videos/')).toSet();
    } catch (_) {
      _assets = const {}; // manifeste illisible (tests) : replis partout
    }
  }

  /// Image de repos : la planche du set quand elle remplace ce nom, sinon le PNG historique.
  static String path(String name) {
    final art = setArt(name);
    return art != null ? art.path(cutout: art.defaultCutout) : legacyPath(name);
  }

  static String legacyPath(String name) => 'assets/illustrations/$name.png';
  static String animPath(String name) => 'assets/illustrations/$name.json';

  /// Planche du set de marque (su_art.dart) qui remplace ce nom historique, si livrée.
  static SuArt? setArt(String name) {
    final a = SuArt.legacy[name];
    return a != null && a.hasAny ? a : null;
  }

  /// L'illustration a été livrée (planche du set ou PNG historique).
  static bool has(String name) => setArt(name) != null || _assets.contains(legacyPath(name));

  /// Son animation aussi — jamais pour une planche du set : l'animation Lottie est celle de
  /// l'ancien style, l'image fixe du set la remplace entièrement.
  static bool hasAnim(String name) => setArt(name) == null && _assets.contains(animPath(name));

  /// Un fichier précis du manifeste (illustrations, vidéos).
  static bool hasAsset(String path) => _assets.contains(path);

  /// Une boucle vivante a été livrée pour ce nom (son affiche suffit à le savoir).
  static bool hasLoop(String name) => name.isNotEmpty && _assets.contains(SuVideoArt.posterPath(name));

  /// Version peinte (déc. 2026) d'une vidéo d'onboarding (`ob-*`) : `<nom>-v2` quand elle est
  /// livrée, sinon le nom d'origine — l'ancienne vidéo reste alors à l'écran. L'accueil
  /// (`welcome-hero`) n'y passe pas : il garde sa vidéo d'origine.
  static String painted(String name) => hasLoop('$name-v2') ? '$name-v2' : name;

  /// Rayon des coins d'une boucle selon sa taille : 28 en grand, plus serré en petit.
  static double loopRadius(double size) => (size * 0.14).clamp(10.0, 28.0);

  @visibleForTesting
  static void debugSetAssets(Set<String> assets) => _assets = assets;

  @override
  Widget build(BuildContext context) {
    if (hasLoop(name)) {
      final still = _still();
      final s = sceneSize ?? size;
      // Petit format livré en image animée : pas de lecteur vidéo par vignette.
      if (s != null && _assets.contains(SuLoopImage.animatedPath(name))) return SuLoopImage(name, size: s, radius: loopRadius(s), fallback: still);
      if (s != null) return SuVideoArt(name, size: s, radius: loopRadius(s), fallback: still, stillOnError: true);
      // Sans taille imposée : le plus grand carré que la place permet, centré (un cadre aux
      // dimensions imposées ne l'étire donc jamais en rectangle).
      return LayoutBuilder(builder: (context, box) {
        final side = box.biggest.shortestSide;
        return side.isFinite && side > 0 ? Center(child: SuVideoArt(name, size: side, radius: loopRadius(side), fallback: still, stillOnError: true)) : still;
      });
    }
    return _still();
  }

  /// L'illustration fixe ou Lottie (avant les boucles vivantes ; leur repli aujourd'hui).
  Widget _still() {
    final art = setArt(name);
    if (art != null) return SuArtImage(art, cutout: art.defaultCutout, width: size, height: size, fit: fit, fallback: fallback);
    if (!has(name)) return fallback;
    return SizedBox(
      width: size,
      height: size,
      child: SuLottieArt(name, fit: fit, idle: idle && !name.startsWith('quick-'), staticChild: _png(name, size, fit, fallback)),
    );
  }

  static Widget _png(String name, double? size, BoxFit fit, Widget fallback, {Alignment alignment = Alignment.center}) => Image.asset(
        path(name),
        width: size,
        height: size,
        fit: fit,
        alignment: alignment,
        excludeFromSemantics: true,
        errorBuilder: (_, __, ___) => fallback,
      );
}

/// Lecteur partagé (illustrations et affiches). [staticChild] : l'image de repos.
class SuLottieArt extends StatefulWidget {
  const SuLottieArt(this.name, {super.key, required this.staticChild, this.fit = BoxFit.contain, this.alignment = Alignment.center, this.idle = true});
  final String name;
  final Widget staticChild;
  final BoxFit fit;
  final Alignment alignment;
  final bool idle;

  /// Boucles de respiration avant de se poser (≈ 12 s) : vivant, jamais insistant.
  static const int idleCycles = 3;

  @override
  State<SuLottieArt> createState() => _SuLottieArtState();
}

class _SuLottieArtState extends State<SuLottieArt> with SingleTickerProviderStateMixin {
  /// Créé seulement si l'animation joue : une illustration au repos n'a ni contrôleur ni ticker.
  AnimationController? _ctrl;
  AnimationController get _c => _ctrl ??= AnimationController(vsync: this);
  bool? _motion;
  bool _ambient = false;
  bool _loaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Décidé au montage : un changement de réglage vaut pour les prochaines illustrations.
    _motion ??= Feel.motion(context) && SuIllustration.hasAnim(widget.name);
    _ambient = Feel.ambient(context);
  }

  @override
  void dispose() {
    _ctrl?.dispose();
    super.dispose();
  }

  Future<void> _play(LottieComposition comp) async {
    final span = comp.endFrame - comp.startFrame;
    if (span <= 0) return;
    double at(double frame) => ((frame - comp.startFrame) / span).clamp(0.0, 1.0).toDouble();
    final idle = comp.markers.where((m) => m.name.trim() == 'idle').firstOrNull;
    final rest = idle != null ? at(idle.startFrame) : 1.0;
    final total = comp.duration;
    _c.duration = total;
    try {
      _c.value = 0;
      await _c.animateTo(rest, duration: total * rest, curve: Curves.linear).orCancel;
      if (idle == null || !widget.idle || !_ambient) return;
      for (var k = 0; k < SuLottieArt.idleCycles; k++) {
        if (!mounted) return;
        _c.value = rest;
        await _c.animateTo(1.0, duration: total * (1 - rest), curve: Curves.linear).orCancel;
      }
      if (mounted) _c.value = rest;
    } on TickerCanceled {
      // Écran fermé pendant l'animation : rien à faire.
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_motion != true) return widget.staticChild;
    return Lottie.asset(
      SuIllustration.animPath(widget.name),
      controller: _c,
      fit: widget.fit,
      alignment: widget.alignment,
      frameRate: FrameRate.max,
      onLoaded: (comp) {
        if (_loaded) return;
        _loaded = true;
        _play(comp);
      },
      // Tant que la composition n'est pas prête (≈ 1 image) : rien — l'intro part du vide.
      frameBuilder: (context, child, composition) => composition == null ? const SizedBox.expand() : child,
      errorBuilder: (context, error, stack) {
        debugPrint('SuLottieArt ${widget.name}: $error');
        return widget.staticChild;
      },
    );
  }
}
