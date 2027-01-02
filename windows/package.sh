set -eu
out="$ROOT/winbuild"
cp setup.nsi "$out"
mkdir -p "$out/package/licencias"
cp ../android-local/LICENSE* "$out/package/licencias/"
cp -f "$(go env GOPATH)"/pkg/mod/github.com/jchv/go-webview2@*/LICENSE "$out/package/licencias/WEBVIEW.txt"
cp -f "$(go env GOPATH)"/pkg/mod/modernc.org/sqlite@v1.34.5/LICENSE "$out/package/licencias/SQLITE.txt"
sed -e 's/Vosk Android 0.3.47/Vosk Windows 0.3.45/' -e '/^JNA/d' -e 's/Odonira Voz 0.2 · ARM64/Odonira Windows 0.2 · x64/' -e 's/Whisper Tiny/Whisper Base/' -e 's/Optional Qwen2.5-1.5B-Instruct Q4_K_M and //' ../android-local/NOTICE.txt > "$out/package/licencias/NOTICE.txt"
cd "$out"
python - <<'PY'
from pathlib import Path
with open('remove.nsh','w') as f:
 for x in sorted(Path('package').rglob('*'),reverse=True):
  print(('RMDir' if x.is_dir() else 'Delete')+' "$INSTDIR\\'+str(x.relative_to('package')).replace('/','\\')+'"',file=f)
PY
NSISDIR="$out/nsis" "$out/nsis/linux/makensis" -V3 setup.nsi
cp "$OLDPWD/update.nsi" .
NSISDIR="$out/nsis" "$out/nsis/linux/makensis" -V3 update.nsi
