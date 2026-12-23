#!/bin/bash
# Build iOS signé + envoi vers App Store Connect, à lancer sur le Mac (Xcode 26+).
#
#   bash apps/mobile/tool/ios_release.sh check              # vérifie seulement les outils
#   bash apps/mobile/tool/ios_release.sh sim                # lance l'app sur un simulateur iPhone
#   bash apps/mobile/tool/ios_release.sh build  [n° build]  # archive + .ipa signé (rien n'est envoyé)
#   bash apps/mobile/tool/ios_release.sh upload [n° build]  # archive + envoi vers App Store Connect
#
# Équipe Apple : lue dans le projet Xcode ; sinon passer TEAM_ID=XXXXXXXXXX devant la commande.
# Signature et envoi : avec le compte Apple connecté dans Xcode (Settings > Accounts). Si ASC_KEY_ID
# et ASC_ISSUER_ID sont définis (clé .p8 dans ~/.appstoreconnect/private_keys/) : signature manuelle
# (certificat Apple Distribution au trousseau + profil App Store installé) et envoi par cette clé. Aucun secret n'est lu ni écrit dans le dépôt.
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

case "$MODE" in check|sim|build|upload) ;; *) fin "ECHEC — mode inconnu : $MODE (check | sim | build | upload)" 2 ;; esac

echo "== $(date '+%Y-%m-%d %H:%M:%S') mode=$MODE build=$BUILD_NUMBER"
echo "== Outils"
sw_vers 2>&1
uname -m
for outil in xcodebuild pod git; do
  command -v "$outil" >/dev/null 2>&1 || fin "ECHEC — '$outil' introuvable dans le PATH" 2
done
xcodebuild -version 2>&1
xcode-select -p 2>&1
echo "CocoaPods $(pod --version 2>&1)"

# Flutter : la version du projet est épinglée (pubspec.lock, intégration continue). Si celle du Mac
# diffère ou manque, une copie privée est installée à part — le Flutter du Mac n'est pas touché.
FLUTTER_ICI="$(flutter --version 2>/dev/null | head -1 | awk '{print $2}')"
if [ "$FLUTTER_ICI" != "$FLUTTER_ATTENDU" ]; then
  COPIE="$HOME/Library/Caches/syndicup/flutter-$FLUTTER_ATTENDU"
  echo "Flutter du Mac : ${FLUTTER_ICI:-absent} — utilisation de la copie épinglée $COPIE"
  if [ ! -x "$COPIE/bin/flutter" ]; then
    [ "$MODE" = "check" ] && echo "(elle sera téléchargée au premier 'sim', 'build' ou 'upload' : environ 1 Go)"
    if [ "$MODE" != "check" ]; then
      mkdir -p "$(dirname "$COPIE")"
      git clone --depth 1 -b "$FLUTTER_ATTENDU" https://github.com/flutter/flutter.git "$COPIE" \
        || fin "ECHEC — téléchargement de Flutter $FLUTTER_ATTENDU" 1
    fi
  fi
  [ -x "$COPIE/bin/flutter" ] && export PATH="$COPIE/bin:$PATH"
fi
command -v flutter >/dev/null 2>&1 || { [ "$MODE" = "check" ] || fin "ECHEC — Flutter introuvable" 2; }
command -v flutter >/dev/null 2>&1 && flutter --version 2>&1
git rev-parse --abbrev-ref HEAD 2>&1
git log -1 --format='%h %s' 2>&1

XCODE_MAJOR="$(xcodebuild -version 2>/dev/null | head -1 | awk '{print $2}' | cut -d. -f1)"
if [ -z "$XCODE_MAJOR" ] || [ "$XCODE_MAJOR" -lt 26 ]; then
  fin "ECHEC — Xcode ${XCODE_MAJOR:-?} : l'App Store n'accepte que les builds faits avec Xcode 26 ou plus récent" 2
fi

echo "== Signature"
security find-identity -v -p codesigning 2>&1 | sed -E 's/[0-9A-F]{40}/<empreinte>/' || true
TEAM_PROJET="$(grep -m1 -E 'DEVELOPMENT_TEAM = ' ios/Runner.xcodeproj/project.pbxproj | sed -E 's/.*= *([A-Z0-9]+);.*/\1/')"
TEAM="${TEAM_ID:-$TEAM_PROJET}"
echo "Equipe Apple : ${TEAM:-<non définie>}"

[ "$MODE" = "check" ] && fin "OK — outils prêts (Xcode $(xcodebuild -version | head -1 | awk '{print $2}'), équipe ${TEAM:-à préciser})"

NOM_VERSION="$(grep -E '^version:' pubspec.yaml | sed -E 's/version: *([^+]+).*/\1/')"
DEFINES=(--dart-define=API_BASE_URL="$API_BASE_URL" --dart-define=WEB_BASE_URL="$WEB_BASE_URL" --dart-define=APP_VERSION="$NOM_VERSION")

echo "== Dépendances"
# Boucles vivantes (scènes animées) : posées dans assets/videos avant le build. Sans elles l'app
# se construit quand même, mais avec les illustrations d'avant — d'où l'avertissement bien visible.
if command -v node >/dev/null 2>&1; then
  node ../../scripts/illustrations/fetch-loops.mjs mobile
else
  echo "ATTENTION — Node introuvable : boucles vivantes non posées (scripts/illustrations/fetch-loops.mjs)"
fi
[ -f assets/videos/ok-paiement.mp4 ] || echo "ATTENTION — boucles vivantes absentes : ce build sortira avec les illustrations d'avant"
flutter pub get || fin "ECHEC — flutter pub get" 1

if [ "$MODE" = "sim" ]; then
  echo "== Simulateur"
  # ML Kit 7.0 (mobile_scanner 6) n'a pas de tranche arm64 pour simulateur : le build est fait en
  # x86_64 (exécuté par Rosetta sur un Mac Apple Silicon). À exclure aussi sur un Mac Intel :
  # « flutter build ios --simulator » y construit les deux tranches et bute sur
  # « Module 'mobile_scanner' not found ».
  export FLUTTER_XCODE_EXCLUDED_ARCHS=arm64
  flutter build ios --simulator --debug "${DEFINES[@]}" || fin "ECHEC — build simulateur" 1
  LISTE="$(xcrun simctl list devices available)"
  UDID="$(echo "$LISTE" | grep -E 'iPhone .*Pro Max' | tail -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
  [ -n "$UDID" ] || UDID="$(echo "$LISTE" | grep -E '^[[:space:]]+iPhone' | tail -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
  [ -n "$UDID" ] || fin "ECHEC — aucun simulateur iPhone installé (Xcode > Settings > Components)" 1
  echo "$LISTE" | grep "$UDID"
  xcrun simctl boot "$UDID" 2>/dev/null || true
  open -a Simulator
  xcrun simctl bootstatus "$UDID" -b >/dev/null 2>&1 || true
  xcrun simctl install "$UDID" build/ios/iphonesimulator/Runner.app || fin "ECHEC — installation sur le simulateur" 1
  xcrun simctl launch "$UDID" ma.syndicup.app || fin "ECHEC — lancement sur le simulateur" 1
  sleep 20
  xcrun simctl io "$UDID" screenshot build/ios-simulateur.png >/dev/null 2>&1 || true
  fin "OK — SyndicUp tourne dans le simulateur (capture : apps/mobile/build/ios-simulateur.png)"
fi

if [ -z "$TEAM" ]; then
  fin "ECHEC — équipe Apple inconnue : relancer avec TEAM_ID=XXXXXXXXXX devant la commande (developer.apple.com > Membership details > Team ID)" 2
fi
export FLUTTER_XCODE_DEVELOPMENT_TEAM="$TEAM"

rm -f ios/Flutter/SignatureManuelle.xcconfig
if [ -n "${ASC_KEY_ID:-}" ] && [ -n "${ASC_ISSUER_ID:-}" ]; then
  # Clé API App Store Connect, sans compte Apple connecté dans Xcode : signature manuelle avec un
  # certificat « Apple Distribution » présent au trousseau et un profil App Store installé
  # (PROFIL_APP_STORE, par défaut « SyndicUp App Store »), puis envoi par altool avec la clé.
  # La signature automatique de Xcode refuse cette clé (« Authentication failed ») : le certificat
  # et le profil sont créés à part, par l'API App Store Connect ou sur developer.apple.com.
  CLE="$HOME/.appstoreconnect/private_keys/AuthKey_${ASC_KEY_ID}.p8"
  [ -f "$CLE" ] || fin "ECHEC — clé introuvable : ~/.appstoreconnect/private_keys/AuthKey_${ASC_KEY_ID}.p8" 2
  PROFIL="${PROFIL_APP_STORE:-SyndicUp App Store}"
  security find-identity -v -p codesigning | grep -q "Apple Distribution: .*($TEAM)" \
    || fin "ECHEC — aucun certificat « Apple Distribution » de l'équipe $TEAM au trousseau" 2
  # Lu par Release.xcconfig (cible Runner seulement : les pods ne prennent pas de profil).
  cat > ios/Flutter/SignatureManuelle.xcconfig <<XCCONFIG
CODE_SIGN_STYLE = Manual
CODE_SIGN_IDENTITY = Apple Distribution
CODE_SIGN_IDENTITY[sdk=iphoneos*] = Apple Distribution
PROVISIONING_PROFILE_SPECIFIER = $PROFIL
XCCONFIG
  cat > build/ExportOptionsManuel.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key><string>app-store-connect</string>
	<key>destination</key><string>export</string>
	<key>signingStyle</key><string>manual</string>
	<key>teamID</key><string>$TEAM</string>
	<key>signingCertificate</key><string>Apple Distribution</string>
	<key>provisioningProfiles</key><dict><key>ma.syndicup.app</key><string>$PROFIL</string></dict>
	<key>uploadSymbols</key><true/>
	<key>manageAppVersionAndBuildNumber</key><false/>
</dict>
</plist>
PLIST
  echo "== Archive, signature manuelle (version $NOM_VERSION, build $BUILD_NUMBER, profil « $PROFIL »)"
  flutter build ios --release --config-only --no-codesign --obfuscate --split-debug-info=build/symbols \
    --build-name="$NOM_VERSION" --build-number="$BUILD_NUMBER" \
    "${DEFINES[@]}" || fin "ECHEC — flutter build ios --config-only" 1
  rm -rf build/ios/archive/Runner.xcarchive build/ios/ipa
  xcodebuild archive -workspace ios/Runner.xcworkspace -scheme Runner -configuration Release \
    -destination 'generic/platform=iOS' -archivePath build/ios/archive/Runner.xcarchive \
    > build/xcodebuild-archive.log 2>&1
  ETAT=$?
  rm -f ios/Flutter/SignatureManuelle.xcconfig
  if [ $ETAT -ne 0 ]; then
    grep -E "error:|\*\* ARCHIVE" build/xcodebuild-archive.log | head -30
    fin "ECHEC — xcodebuild archive (détail : apps/mobile/build/xcodebuild-archive.log)" 1
  fi
  xcodebuild -exportArchive -archivePath build/ios/archive/Runner.xcarchive \
    -exportOptionsPlist build/ExportOptionsManuel.plist -exportPath build/ios/ipa \
    || fin "ECHEC — export du .ipa" 1
else
  echo "== Archive + .ipa signé (version $NOM_VERSION, build $BUILD_NUMBER)"
  flutter build ipa --release --obfuscate --split-debug-info=build/symbols \
    --build-name="$NOM_VERSION" --build-number="$BUILD_NUMBER" \
    --export-options-plist=ios/ExportOptions.plist \
    "${DEFINES[@]}" || fin "ECHEC — flutter build ipa" 1
fi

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
