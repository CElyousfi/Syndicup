#!/bin/sh
# Flutter 3.29 livre Flutter.framework avec MinimumOSVersion 12.0. App Store Connect refuse
# désormais toute valeur inférieure à 13 (et à 15 au printemps 2027), frameworks embarqués
# compris. On aligne la valeur déclarée sur la cible de l'app, puis on re-signe le framework
# (l'export App Store le re-signe de toute façon). À retirer quand Flutter sera mis à niveau.
set -e
FW="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}/Flutter.framework"
PLIST="$FW/Info.plist"
[ -f "$PLIST" ] || exit 0
ACTUEL="$(/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$PLIST" 2>/dev/null || echo '')"
[ "$ACTUEL" = "$IPHONEOS_DEPLOYMENT_TARGET" ] && exit 0
/usr/libexec/PlistBuddy -c "Set :MinimumOSVersion $IPHONEOS_DEPLOYMENT_TARGET" "$PLIST" 2>/dev/null \
  || /usr/libexec/PlistBuddy -c "Add :MinimumOSVersion string $IPHONEOS_DEPLOYMENT_TARGET" "$PLIST"
echo "Flutter.framework MinimumOSVersion : ${ACTUEL:-absent} -> $IPHONEOS_DEPLOYMENT_TARGET"
if [ "${CODE_SIGNING_ALLOWED:-NO}" = "YES" ] && [ -n "${EXPANDED_CODE_SIGN_IDENTITY:-}" ]; then
  /usr/bin/codesign --force --sign "$EXPANDED_CODE_SIGN_IDENTITY" --preserve-metadata=identifier,flags --timestamp=none "$FW"
fi
