#!/bin/bash
set -euo pipefail
src="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "${1:-/tmp/odonira-build}"
cd "${1:-/tmp/odonira-build}"
if ! test -f model.zip; then bash "$src/fetch.sh"; fi
sha256sum -c "$src/checksums"
unzip -qo build.zip
for name in vosk jna;do unzip -qo "$name.aar" -d "$name";done
export PATH="$PWD/android-15:$PATH"
mkdir -p classes assets lib
cp "$src/AndroidManifest.xml" .
cp -rT "$src/../dist" assets/web
sed 's|../dist/|./|g' "$src/local.mjs" >assets/web/local.mjs
cp "$src/grammar.txt" assets/
cp "$src/NOTICE.txt" "$src"/LICENSE*.txt assets/
rm -f assets/web/eleven-sdk.mjs
python "$src/adapt.py"
unzip -qo model.zip
if ! test -d assets/es042;then mv vosk-model-small-es-0.42 assets/es042;fi
for abi in arm64-v8a;do mkdir -p lib/$abi;cp {vosk,jna}/jni/$abi/*.so lib/$abi;done
cp ../libvoice.so ../libintent.so lib/arm64-v8a/
java -jar ecj.jar -proc:none -1.8 -bootclasspath android.jar:android-15/core-lambda-stubs.jar -cp vosk/classes.jar:jna/classes.jar -d classes "$src/Main.java"
java -cp android-15/lib/d8.jar com.android.tools.r8.D8 --min-api 26 --lib android.jar --output . classes/app/odonira/voice/*.class vosk/classes.jar jna/classes.jar
aapt package -f -M AndroidManifest.xml -I android.jar -S "$src/res" -A assets -F base.apk
zip -q -r base.apk lib classes.dex
python -c "import zipfile,glob; z=zipfile.ZipFile('base.apk','a');[z.write(f,'assets/'+f.split('/')[1]) for f in glob.glob('models/*')];z.close()"
zipalign -f 4 base.apk aligned.apk
if ! test -f test.p12;then
 umask 077
 openssl rand -hex 18 >pass
 keytool -genkeypair -keystore test.p12 -alias local -storepass:file pass -keyalg RSA -keysize 2048 -validity 3650 -dname 'CN=Odonira Local Demo'
fi
apksigner sign --ks test.p12 --ks-pass file:pass --out Odonira-Voz-0.2.apk aligned.apk
apksigner verify --verbose Odonira-Voz-0.2.apk
aapt dump badging Odonira-Voz-0.2.apk|sed -n "1,18p"
