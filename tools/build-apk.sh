#!/bin/sh
# Builds a debug-signed APK with Debian/Ubuntu's open-source Android tools (no Android Studio, no Google SDK):
#   apt install aapt apksigner dalvik-exchange libandroid-23-java zipalign android-framework-res openjdk-21-jdk-headless
# Android Studio / Gradle users can ignore this and build the project normally.
set -eu
cd "$(dirname "$0")/.."
OUT=build/apk; SRC=app/src/main
JAR=/usr/share/java/com.android.android-23.jar; FRAMEWORK=/usr/share/android-framework-res/framework-res.apk
KEY=magpie-debug.keystore
rm -rf "$OUT"; mkdir -p "$OUT/classes"
sed 's|<manifest |<manifest package="app.magpie.calculator" android:versionCode="2" android:versionName="1.1" |; s|<application$|<uses-sdk android:minSdkVersion="24" android:targetSdkVersion="35" />\n    <application|' \
  $SRC/AndroidManifest.xml > "$OUT/AndroidManifest.xml"
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath $JAR -d "$OUT/classes" $(find $SRC/java -name '*.java')
aapt package -f -M "$OUT/AndroidManifest.xml" -S $SRC/res -A $SRC/assets -I $FRAMEWORK -0 arsc -F "$OUT/raw.apk"
dalvik-exchange --dex --min-sdk-version=24 --output="$OUT/classes.dex" "$OUT/classes"
(cd "$OUT" && aapt add raw.apk classes.dex > /dev/null)
zipalign -f 4 "$OUT/raw.apk" "$OUT/aligned.apk"
[ -f $KEY ] || keytool -genkeypair -keystore $KEY -storepass android -keypass android -alias magpie -keyalg RSA -keysize 2048 -validity 10950 -dname 'CN=Magpie Debug'
apksigner sign --ks $KEY --ks-pass pass:android --min-sdk-version 24 --out "$OUT/Magpie-1.1.apk" "$OUT/aligned.apk"
apksigner verify --verbose --min-sdk-version 24 "$OUT/Magpie-1.1.apk"
