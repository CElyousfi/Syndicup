import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:syndicup/core/api/api_client.dart';
import 'package:syndicup/core/auth/session.dart';
import 'package:syndicup/core/feel/feel.dart';
import 'package:syndicup/core/i18n/i18n.dart';
import 'package:syndicup/core/i18n/mobile_dict.dart';
import 'package:syndicup/features/profil/profil_screens.dart';

class _Tokens implements TokenSource {
  @override
  String? get accessToken => 'jeton';
  @override
  String? get refreshToken => 'rt';
  @override
  String? get coproprieteId => 'c1';
  @override
  Future<void> onTokensRefreshed(Map<String, dynamic> tokens) async {}
  @override
  Future<void> onSessionExpired() async {}
  @override
  Future<bool> adoptStoredTokens(String spentRefreshToken) async => false;
}

/// Serveur factice : note chaque demande de suppression et répond ce que le test a prévu.
class _Adapter implements HttpClientAdapter {
  final demandes = <RequestOptions>[];
  int status = 422;
  Map<String, dynamic> corps = {
    'error': {'code': 'SUPPRESSION_SYNDIC_EN_PLACE', 'message': 'Vous êtes le syndic en place d\'une résidence.'},
    'meta': {'request_id': 'r1'},
  };

  @override
  Future<ResponseBody> fetch(RequestOptions o, Stream<Uint8List>? requestStream, Future<void>? cancelFuture) async {
    if (o.path == '/users/me/suppression') demandes.add(o);
    return ResponseBody.fromString(jsonEncode(corps), status, headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    });
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  late _Adapter serveur;
  late SharedPreferences prefs;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = await SharedPreferences.getInstance();
    ClientFlags.instance.load(prefs);
    Sensations.instance.load(prefs);
    serveur = _Adapter();
  });

  Widget app(String lang) {
    final dio = Dio(BaseOptions(baseUrl: 'http://test', validateStatus: (_) => true, responseType: ResponseType.json))..httpClientAdapter = serveur;
    return ProviderScope(
      overrides: [
        sharedPrefsProvider.overrideWithValue(prefs),
        apiClientProvider.overrideWithValue(ApiClient(_Tokens(), dio: dio)),
      ],
      // SuPage lit le routeur (retour, titre) : un GoRouter à une seule page suffit.
      child: MaterialApp.router(
        locale: Locale(lang),
        supportedLocales: const [Locale('fr'), Locale('ar')],
        localizationsDelegates: const [GlobalMaterialLocalizations.delegate, GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
        routerConfig: GoRouter(routes: [GoRoute(path: '/', builder: (_, __) => const DonneesScreen())]),
      ),
    );
  }

  Future<void> ouvrir(WidgetTester t, String lang) async {
    t.view.physicalSize = const Size(1170, 4200);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(app(lang));
    await t.pump(const Duration(milliseconds: 600));
  }

  Future<void> toucherSupprimer(WidgetTester t) async {
    final bouton = find.byKey(const ValueKey('supprimer-compte'));
    await t.ensureVisible(bouton);
    await t.pump(const Duration(milliseconds: 300));
    await t.tap(bouton);
    await t.pump(const Duration(milliseconds: 600));
  }

  testWidgets('la suppression du compte est proposée sur « Mes données » (FR)', (t) async {
    await ouvrir(t, 'fr');
    expect(find.text(MobileUp.fr.deleteAccountAide), findsOneWidget);
    expect(find.byKey(const ValueKey('supprimer-compte')), findsOneWidget);
  });

  testWidgets('annuler la confirmation n\'envoie rien', (t) async {
    await ouvrir(t, 'fr');
    await toucherSupprimer(t);
    expect(find.text(MobileUp.fr.deleteAccountTitle), findsOneWidget);
    await t.tap(find.text(dictFr.common.cancel));
    await t.pump(const Duration(milliseconds: 600));
    expect(serveur.demandes, isEmpty);
  });

  testWidgets('syndic en place : refus expliqué en arabe (RTL), demande confirmée et idempotente', (t) async {
    await ouvrir(t, 'ar');
    expect(Directionality.of(t.element(find.byKey(const ValueKey('supprimer-compte')))), TextDirection.rtl);
    await toucherSupprimer(t);
    expect(find.text(MobileUp.ar.deleteAccountTitle), findsOneWidget);
    // Dans le dialogue, le bouton de confirmation porte le même libellé que le bouton de l'écran.
    await t.tap(find.text(MobileUp.ar.deleteAccount).last);
    await t.pump(const Duration(milliseconds: 100));
    await t.pump(const Duration(milliseconds: 900));

    expect(serveur.demandes, hasLength(1));
    final d = serveur.demandes.single;
    expect(d.method, 'POST');
    expect(d.data is String ? jsonDecode(d.data as String) : d.data, {'confirmation': true});
    final cle = d.headers['Idempotency-Key'] as String?;
    expect(cle, isNotNull);
    expect(find.text(MobileUp.ar.deleteAccountSyndic), findsOneWidget);
  });
}
