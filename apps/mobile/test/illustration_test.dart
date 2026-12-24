import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:syndicup/core/feel/feel.dart';
import 'package:syndicup/core/widgets/illustration.dart';
import 'package:syndicup/core/widgets/photos.dart';
import 'package:syndicup/core/widgets/video_art.dart';
import 'package:video_player/video_player.dart';

/// Illustrations vivantes (docs/ALIVE_ILLUSTRATIONS.md) : les chemins sans animation.
Widget _app(Widget child, {bool reduce = false}) => MaterialApp(
      home: MediaQuery(
        data: MediaQueryData(disableAnimations: reduce),
        child: Scaffold(body: Center(child: child)),
      ),
    );

const _png = 'assets/illustrations/ok-general.png';
const _json = 'assets/illustrations/ok-general.json';

void main() {
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    ClientFlags.instance.load(prefs);
    Sensations.instance.load(prefs);
  });

  tearDown(() => SuIllustration.debugSetAssets(const {}));

  testWidgets('illustration absente : le repli, jamais un trou', (t) async {
    SuIllustration.debugSetAssets(const {});
    await t.pumpWidget(_app(const SuIllustration('ok-general', size: 120, fallback: Text('repli'))));
    expect(find.text('repli'), findsOneWidget);
  });

  testWidgets('sans fichier .json : image de repos', (t) async {
    SuIllustration.debugSetAssets(const {_png});
    await t.pumpWidget(_app(const SuIllustration('ok-general', size: 120, fallback: Text('repli'))));
    expect(find.byType(Image), findsOneWidget);
  });

  testWidgets('animations réduites : image de repos, aucune animation', (t) async {
    SuIllustration.debugSetAssets(const {_png, _json});
    await t.pumpWidget(_app(const SuIllustration('ok-general', size: 120, fallback: Text('repli')), reduce: true));
    expect(find.byType(Image), findsOneWidget);
    expect(t.hasRunningAnimations, isFalse);
  });

  group('boucle vivante (assets/videos/<nom>.*)', () {
    const jpg = 'assets/videos/empty-lots.jpg';
    const mp4 = 'assets/videos/empty-lots.mp4';

    testWidgets('livrée : la scène animée prend la place de l\'illustration, à la taille demandée', (t) async {
      SuIllustration.debugSetAssets(const {jpg, mp4, 'assets/illustrations/empty-lots.png', 'assets/illustrations/empty-lots.json'});
      await t.pumpWidget(_app(const SuIllustration('empty-lots', size: 200, fallback: Text('repli')), reduce: true));
      expect(find.byType(SuVideoArt), findsOneWidget);
      expect(t.getSize(find.byType(SuVideoArt)), const Size(200, 200));
      // Animations réduites : la première image seule, aucun lecteur, rien qui tourne.
      expect(find.byType(VideoPlayer), findsNothing);
      expect(t.hasRunningAnimations, isFalse);
    });

    testWidgets('non livrée : l\'illustration d\'avant, inchangée', (t) async {
      SuIllustration.debugSetAssets(const {'assets/illustrations/empty-lots.png'});
      await t.pumpWidget(_app(const SuIllustration('empty-lots', size: 200, fallback: Text('repli')), reduce: true));
      expect(find.byType(SuVideoArt), findsNothing);
      expect(find.byType(Image), findsOneWidget);
    });

    testWidgets('sans taille imposée : un carré, le plus grand que la place permet', (t) async {
      SuIllustration.debugSetAssets(const {jpg});
      await t.pumpWidget(_app(const SizedBox(width: 300, height: 180, child: SuIllustration('empty-lots', fallback: Text('repli'))), reduce: true));
      expect(t.getSize(find.byType(SuVideoArt)), const Size(180, 180));
    });

    testWidgets('pictogramme : image animée, jamais un lecteur vidéo par vignette', (t) async {
      SuIllustration.debugSetAssets(const {'assets/videos/quick-ag.jpg', 'assets/videos/quick-ag.webp'});
      await t.pumpWidget(_app(const SuIllustration('quick-ag', size: 48, fallback: Text('repli'))));
      expect(find.byType(SuLoopImage), findsOneWidget);
      expect(find.byType(SuVideoArt), findsNothing);
      expect(find.byType(VideoPlayer), findsNothing);
      expect(t.getSize(find.byType(SuLoopImage)), const Size(48, 48));
    });

    testWidgets('sceneSize : la scène peinte en grand, le repli à sa taille d\'origine', (t) async {
      SuIllustration.debugSetAssets(const {'assets/videos/auth-validation.jpg', 'assets/videos/auth-validation.mp4'});
      await t.pumpWidget(_app(const SuIllustration('auth-validation', size: 160, sceneSize: 200, fallback: Text('repli')), reduce: true));
      expect(t.getSize(find.byType(SuVideoArt)), const Size(200, 200));
      SuIllustration.debugSetAssets(const {});
      await t.pumpWidget(_app(const SuIllustration('auth-validation', key: ValueKey('repli'), size: 160, sceneSize: 200, fallback: SizedBox(width: 88, height: 88, child: Text('repli'))), reduce: true));
      expect(find.byType(SuVideoArt), findsNothing);
      expect(find.text('repli'), findsOneWidget);
    });

    test('coins : serrés en petit, 28 au plus en grand', () {
      expect(SuIllustration.loopRadius(48), 10);
      expect(SuIllustration.loopRadius(150), closeTo(21, 1e-9));
      expect(SuIllustration.loopRadius(300), 28);
    });

    testWidgets('scène sans ancienne illustration (auth-invitation) : le repli tant qu\'elle n\'est pas livrée', (t) async {
      SuIllustration.debugSetAssets(const {});
      await t.pumpWidget(_app(const SuIllustration('auth-invitation', size: 170, fallback: Text('repli')), reduce: true));
      expect(find.text('repli'), findsOneWidget);
      SuIllustration.debugSetAssets(const {'assets/videos/auth-invitation.jpg', 'assets/videos/auth-invitation.mp4'});
      await t.pumpWidget(_app(const SuIllustration('auth-invitation', key: ValueKey('livree'), size: 170, fallback: Text('repli')), reduce: true));
      expect(find.byType(SuVideoArt), findsOneWidget);
      expect(t.getSize(find.byType(SuVideoArt)), const Size(170, 170));
    });

    test('onboarding : la version peinte (-v2) quand elle est livrée, sinon la vidéo d\'origine', () {
      SuIllustration.debugSetAssets(const {'assets/videos/ob-2-charges.jpg', 'assets/videos/ob-2-charges.mp4'});
      expect(SuIllustration.painted('ob-2-charges'), 'ob-2-charges');
      SuIllustration.debugSetAssets(const {'assets/videos/ob-2-charges.jpg', 'assets/videos/ob-2-charges-v2.jpg', 'assets/videos/ob-2-charges-v2.mp4'});
      expect(SuIllustration.painted('ob-2-charges'), 'ob-2-charges-v2');
      expect(SuIllustration.painted('ob-1-residence'), 'ob-1-residence');
    });

    test('photos par défaut : la version peinte quand elle est livrée, sinon la photo d\'origine', () {
      SuIllustration.debugSetAssets(const {});
      expect(photoDefautAsset('accueil'), 'assets/images/residence-hero.jpg');
      expect(photoDefautAsset('inconnue'), 'assets/images/residence-entrance.jpg');
      SuIllustration.debugSetAssets(const {'assets/videos/photo-accueil.jpg', 'assets/videos/photo-entree.jpg'});
      expect(photoDefautAsset('accueil'), 'assets/videos/photo-accueil.jpg');
      expect(photoDefautAsset('inconnue'), 'assets/videos/photo-entree.jpg');
      expect(photoDefautAsset('piscine'), 'assets/images/espace-piscine.jpg');
      expect(photoAffichee('assets/images/logo.png'), 'assets/images/logo.png');
    });

    test('nom vide (état vide sans illustration) : jamais une boucle', () {
      SuIllustration.debugSetAssets(const {'assets/videos/.jpg'});
      expect(SuIllustration.hasLoop(''), isFalse);
    });
  });

  testWidgets('vidéo absente : repli sur l\'illustration', (t) async {
    SuIllustration.debugSetAssets(const {});
    await t.pumpWidget(_app(const SuVideoArt('welcome-hero', size: 120, fallback: Text('repli'))));
    expect(find.text('repli'), findsOneWidget);
  });

  testWidgets('vidéo + animations réduites : première image fixe, aucun lecteur', (t) async {
    SuIllustration.debugSetAssets(const {'assets/videos/welcome-hero.mp4', 'assets/videos/welcome-hero.jpg'});
    await t.pumpWidget(_app(const SuVideoArt('welcome-hero', size: 120, fallback: Text('repli')), reduce: true));
    expect(find.text('repli'), findsNothing);
    expect(find.byType(Image), findsOneWidget);
    expect(find.byType(VideoPlayer), findsNothing);
  });

  testWidgets('affiche : image de repos quand le mouvement est coupé', (t) async {
    SuIllustration.debugSetAssets(const {'assets/illustrations/poster-ag.png', 'assets/illustrations/poster-ag.json'});
    await t.pumpWidget(_app(const SizedBox(width: 300, child: SuLottieArtProbe()), reduce: true));
    expect(find.byType(Image), findsOneWidget);
  });
}

/// Affiche minimale (PosterArt vit dans cards.dart avec ses dépendances de thème).
class SuLottieArtProbe extends StatelessWidget {
  const SuLottieArtProbe({super.key});
  @override
  Widget build(BuildContext context) => SizedBox(
        height: 120,
        child: SuLottieArt('poster-ag', fit: BoxFit.cover, alignment: Alignment.centerRight, staticChild: Image.asset(SuIllustration.path('poster-ag'), fit: BoxFit.cover)),
      );
}
