import 'package:flutter_test/flutter_test.dart';
import 'package:syndicup/core/api/api_result.dart';
import 'package:syndicup/core/api/models.dart';
import 'package:syndicup/features/auth/invitation_screens.dart';

/// Aperçu d'invitation : un échec d'appel ne doit jamais se présenter comme « code invalide »
/// (refus App Store du 16 déc. 2026 : la revue a lu « ce code n'existe pas » pour un code valide).
void main() {
  const apercu = InviteApercu(coproprieteNom: 'Résidence', ville: 'Casablanca', roleCible: 'PROPRIETAIRE', expireLe: '', statut: 'EN_ATTENTE');

  test('succès : l\'aperçu de l\'API est rendu tel quel', () {
    expect(apercuDepuisReponse(const ApiOk(apercu, ApiMeta(requestId: 'r'), 200)).statut, 'EN_ATTENTE');
  });

  test('404 : code mal formé → INVALIDE', () {
    const r = ApiFail<InviteApercu>(ApiError(code: 'NOT_FOUND', message: 'Code invalide.'), 404);
    expect(apercuDepuisReponse(r).statut, 'INVALIDE');
  });

  test('réseau injoignable : erreur levée, pas INVALIDE', () {
    const r = ApiFail<InviteApercu>(ApiError.network(), 0);
    expect(() => apercuDepuisReponse(r), throwsA(isA<ApiException>().having((e) => e.error.code, 'code', 'NETWORK')));
  });

  test('limite de débit (429) : erreur levée, pas INVALIDE', () {
    const r = ApiFail<InviteApercu>(ApiError(code: 'RATE_LIMITED', message: ''), 429);
    expect(() => apercuDepuisReponse(r), throwsA(isA<ApiException>()));
  });
}
