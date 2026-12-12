#!/usr/bin/env bash
set -euo pipefail
D="$(cd "$(dirname "$0")" && pwd)"
SD="${ANDROID_HOME:-"$(dirname "$D")/android-sdk-watta"}"
B="${ANDROID_BUILD_TOOLS:-"$SD/build-tools/35.0.0"}"; P="$SD/platforms/android-35/android.jar"; OUT="$D/build"; K="$D/private-signing"
cd "$D"; mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/generated" "$K"
"$B/aapt2" compile --dir res -o "$OUT/res.zip"
"$B/aapt2" link -I "$P" --manifest AndroidManifest.xml --java "$OUT/generated" -A assets -o "$OUT/resources.apk" "$OUT/res.zip"
mapfile -t SOURCES < <(find src "$OUT/generated" -name '*.java' -type f | sort)
if [[ -n "${ECJ_JAR:-}" ]]; then
 java -jar "$ECJ_JAR" -nowarn -1.8 -classpath "$P" -d "$OUT/classes" "${SOURCES[@]}"
else
 javac --release 8 -classpath "$P" -d "$OUT/classes" "${SOURCES[@]}"
fi
mapfile -t FILES < <(find "$OUT/classes" -name '*.class')
java -cp "$B/lib/d8.jar" com.android.tools.r8.D8 --min-api 29 --lib "$P" --output "$OUT/dex" "${FILES[@]}"
cp "$OUT/resources.apk" "$OUT/unsigned.apk"
python3 - <<'PY'
from zipfile import ZipFile,ZIP_DEFLATED
with ZipFile('build/unsigned.apk','a',ZIP_DEFLATED) as z:z.write('build/dex/classes.dex','classes.dex')
PY
"$B/zipalign" -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
if [ ! -f "$K/release.p12" ]; then
 echo "Aviso: se creará una firma nueva. Esa APK no actualizará la instalada con la firma anterior." >&2
 (umask 077; python3 -c 'import secrets; print(secrets.token_hex(24))' > "$K/pass")
 (umask 077; keytool -genkeypair -storetype PKCS12 -keystore "$K/release.p12" -storepass:file "$K/pass" -keypass:file "$K/pass" -alias trazado -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Trazado de chapa' >/dev/null 2>&1)
fi
APK="$OUT/Trazado-de-Chapa-Prueba.apk"
"$B/apksigner" sign --ks "$K/release.p12" --ks-pass "file:$K/pass" --ks-key-alias trazado --out "$APK" "$OUT/aligned.apk"
"$B/apksigner" verify --verbose "$APK"
"$B/zipalign" -c -p 4 "$APK"
"$B/aapt2" dump badging "$APK" | grep -E '^package:|^minSdkVersion:|^targetSdkVersion:|^launchable-activity:'
mapfile -t permissions < <("$B/aapt2" dump permissions "$APK" | sed -n "s/^uses-permission: name='\([^']*\)'.*/\1/p" | sort)
[[ "${permissions[*]}" == "android.permission.INTERNET android.permission.REQUEST_INSTALL_PACKAGES" ]]
ls -lh "$APK"
