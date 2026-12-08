#!/bin/bash
# Build iOS signé + envoi vers App Store Connect, à lancer sur le Mac (Xcode 26+).
#
#   bash apps/mobile/tool/ios_release.sh check              # vérifie seulement les outils
#   bash apps/mobile/tool/ios_release.sh sim                # lance l'app sur un simulateur iPhone
#   bash apps/mobile/tool/ios_release.sh build  [n° build]  # archive + .ipa signé (rien n'est envoyé)
#   bash apps/mobile/tool/ios_release.sh upload [n° build]  # archive + envoi vers App Store Connect
#
# Équipe Apple : lue dans le projet Xcode ; sinon passer TEAM_ID=XXXXXXXXXX devant la commande.
# Envoi : avec le compte Apple connecté dans Xcode (Settings > Accounts). Si ASC_KEY_ID et
# ASC_ISSUER_ID sont définis (clé .p8 dans ~/.appstoreconnect/private_keys/), l'envoi passe par
# cette clé API à la place. Aucun secret n'est lu ni écrit dans le dépôt.
#
# Tout ce qui s'affiche est aussi écrit dans apps/mobile/build/ios-release.log.
set -uo pipefail

MODE="${1:-check}"
BUILD_NUMBER="${2:-1}"
cd "$(dirname "$0")/.." || exit 1
mkdir -p build
LOG="build/ios-release.log"
exec > >(tee "$LOG") 2>&1

API_BASE_URL="${API_BASE_URL:-https://api.syndicup.ma/v1}"
WEB_BASE_URL="${WEB_BASE_URL:-https://app.syndicup.ma}"
FLUTTER_ATTENDU="3.29.2"

fin() { echo; echo "== RESULTAT: $1"; echo "(journal : apps/mobile/$LOG)"; exit "${2:-0}"; }

echo "== $(date '+%Y-%m-%d %H:%M:%S') mode=$MODE build=$BUILD_NUMBER"
echo "== Outils"
sw_vers 2>&1
uname -m
for outil in xcodebuild flutter pod git; do
  command -v "$outil" >/dev/null 2>&1 || fin "ECHEC — '$outil' introuvable dans le PATH" 2
done
xcodebuild -version 2>&1
xcode-select -p 2>&1
flutter --version 2>&1
echo "CocoaPods $(pod --version 2>&1)"
git rev-parse --abbrev-ref HEAD 2>&1
git log -1 --format='%h %s' 2>&1

XCODE_MAJOR="$(xcodebuild -version 2>/dev/null | head -1 | awk '{print $2}' | cut -d. -f1)"
if [ -z "$XCODE_MAJOR" ] || [ "$XCODE_MAJOR" -lt 26 ]; then
  fin "ECHEC — Xcode ${XCODE_MAJOR:-?} : l'App Store n'accepte que les builds faits avec Xcode 26 ou plus récent" 2
fi
FLUTTER_ICI="$(flutter --version 2>/dev/null | head -1 | awk '{print $2}')"
[ "$FLUTTER_ICI" = "$FLUTTER_ATTENDU" ] || echo "ATTENTION — Flutter $FLUTTER_ICI ici, $FLUTTER_ATTENDU en intégration continue."

echo "== Signature"
security find-identity -v -p codesigning 2>&1 | sed -E 's/[0-9A-F]{40}/<empreinte>/' || true
TEAM_PROJET="$(grep -m1 -E 'DEVELOPMENT_TEAM = ' ios/Runner.xcodeproj/project.pbxproj | sed -E 's/.*= *([A-Z0-9]+);.*/\1/')"
TEAM="${TEAM_ID:-$TEAM_PROJET}"
echo "Equipe Apple : ${TEAM:-<non définie>}"

[ "$MODE" = "check" ] && fin "OK — outils prêts (Xcode $XCODE_MAJOR, Flutter $FLUTTER_ICI)"

NOM_VERSION="$(grep -E '^version:' pubspec.yaml | sed -E 's/version: *([^+]+).*/\1/')"
DEFINES=(--dart-define=API_BASE_URL="$API_BASE_URL" --dart-define=WEB_BASE_URL="$WEB_BASE_URL" --dart-define=APP_VERSION="$NOM_VERSION")

echo "== Dépendances"
flutter pub get || fin "ECHEC — flutter pub get" 1

if [ "$MODE" = "sim" ]; then
  echo "== Simulateur"
  UDID="$(xcrun simctl list devices available | grep -E '^\s+iPhone' | grep -v -i 'se ' | tail -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
  [ -n "$UDID" ] || fin "ECHEC — aucun simulateur iPhone installé (Xcode > Settings > Components)" 1
  xcrun simctl boot "$UDID" 2>/dev/null || true
  open -a Simulator
  echo "Lancement sur $UDID (q pour quitter)"
  flutter run -d "$UDID" "${DEFINES[@]}"
  fin "simulateur fermé"
fi

if [ -z "$TEAM" ]; then
  fin "ECHEC — équipe Apple inconnue : relancer avec TEAM_ID=XXXXXXXXXX devant la commande (developer.apple.com > Membership details > Team ID)" 2
fi
export FLUTTER_XCODE_DEVELOPMENT_TEAM="$TEAM"

echo "== Archive + .ipa signé (version $NOM_VERSION, build $BUILD_NUMBER)"
flutter build ipa --release --obfuscate --split-debug-info=build/symbols \
  --build-name="$NOM_VERSION" --build-number="$BUILD_NUMBER" \
  --export-options-plist=ios/ExportOptions.plist \
  "${DEFINES[@]}" || fin "ECHEC — flutter build ipa" 1

IPA="$(ls -t build/ios/ipa/*.ipa 2>/dev/null | head -1)"
[ -n "$IPA" ] || fin "ECHEC — archive faite mais aucun .ipa exporté (voir l'erreur de signature ci-dessus)" 1
ls -la "$IPA"

[ "$MODE" = "build" ] && fin "OK — $IPA prêt (rien n'a été envoyé)"

if [ "$MODE" = "upload" ]; then
  echo "== Envoi vers App Store Connect"
  if [ -n "${ASC_KEY_ID:-}" ] && [ -n "${ASC_ISSUER_ID:-}" ]; then
    xcrun altool --upload-app --type ios -f "$IPA" --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID" \
      || fin "ECHEC — envoi (clé API)" 1
  else
    ARCHIVE="$(ls -dt build/ios/archive/*.xcarchive | head -1)"
    rm -rf build/ios/upload
    xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist ios/ExportOptionsUpload.plist \
      -exportPath build/ios/upload -allowProvisioningUpdates \
      || fin "ECHEC — envoi (compte Xcode)" 1
  fi
  fin "OK — build $NOM_VERSION ($BUILD_NUMBER) envoyé ; il apparaît dans TestFlight après traitement par Apple"
fi

fin "ECHEC — mode inconnu : $MODE (check | sim | build | upload)" 2
