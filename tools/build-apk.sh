#!/usr/bin/env bash
# Baut die Android-APK ohne Gradle und ohne vollständiges Android-SDK.
# Voraussetzungen (Ubuntu/Debian): apt install aapt zipalign apksigner dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
# Aufruf: tools/build-apk.sh   →  dist/RohrRunner-<version>.apk
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
VERSION="$(sed -n 's/.*android:versionName="\([^"]*\)".*/\1/p' "$ROOT/android/AndroidManifest.xml")"
B="$ROOT/android/build"
OUT="$ROOT/dist/RohrRunner-$VERSION.apk"

rm -rf "$B"; mkdir -p "$B/gen" "$B/classes" "$B/assets/www/src" "$B/assets/www/data" "$B/assets/www/icons" "$ROOT/dist"

# 1. Web-Dateien als Assets bündeln (ohne Tests, Tools, Service Worker)
cp "$ROOT/index.html" "$B/assets/www/"
cp "$ROOT"/src/*.js "$ROOT"/src/style.css "$B/assets/www/src/"
cp "$ROOT"/data/*.js "$B/assets/www/data/"
cp "$ROOT/icons/icon.svg" "$B/assets/www/icons/"
sed -i '/rel="manifest"/d' "$B/assets/www/index.html"

# 2. Ressourcen + Manifest paketieren, R.java erzeugen
aapt package -f -m -J "$B/gen" -M "$ROOT/android/AndroidManifest.xml" -S "$ROOT/android/res" \
  -A "$B/assets" -I "$ANDROID_JAR" -F "$B/app.unsigned.apk" --auto-add-overlay

# 3. Java kompilieren (Java-8-Bytecode) und nach DEX übersetzen
javac --release 8 -Xlint:-options -classpath "$ANDROID_JAR" -d "$B/classes" \
  $(find "$ROOT/android/java" "$B/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output="$B/classes.dex" "$B/classes"
( cd "$B" && aapt add -f app.unsigned.apk classes.dex >/dev/null )

# 4. Ausrichten und signieren
#    Release: RR_KEYSTORE (Pfad zur .jks) und RR_KS_PASS (Passwort) setzen, Alias "rohrrunner".
#    Ohne diese Variablen wird mit dem öffentlichen Debug-Schlüssel signiert (nur zum Testen).
zipalign -f -p 4 "$B/app.unsigned.apk" "$B/app.aligned.apk"
if [ -n "${RR_KEYSTORE:-}" ]; then
  apksigner sign --ks "$RR_KEYSTORE" --ks-key-alias "${RR_KS_ALIAS:-rohrrunner}" \
    --ks-pass env:RR_KS_PASS --key-pass env:RR_KS_PASS --out "$OUT" "$B/app.aligned.apk"
  echo "Signiert mit Release-Schlüssel"
else
  echo "WARNUNG: RR_KEYSTORE nicht gesetzt, signiere mit dem öffentlichen Debug-Schlüssel"
  apksigner sign --ks "$ROOT/android/debug.keystore" --ks-pass pass:android --key-pass pass:android \
    --out "$OUT" "$B/app.aligned.apk"
fi
rm -f "$ROOT"/dist/*.idsig
apksigner verify --verbose "$OUT" | head -5
echo "APK: $OUT ($(du -h "$OUT" | cut -f1))"
