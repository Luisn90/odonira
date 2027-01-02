set -eu
out="$ROOT/winbuild"
python prepare.py
convert ../dist/moli.png -define icon:auto-resize=128,64,48,32,16 "$out/app.ico"
echo "1 ICON \"$out/app.ico\"" > "$out/app.rc"
"$LLVM/bin/x86_64-w64-mingw32-windres" -i "$out/app.rc" -O coff -o icon_windows_amd64.syso
# The pinned wrapper passes a null output pointer to GetPermissionKind.
# Pass the address of the enum and preserve normal WebView permission prompts.
python - "$(go env GOMODCACHE)" "$out" <<'PY'
from pathlib import Path
import sys,json
module=next(Path(sys.argv[1]).glob('github.com/jchv/go-webview2@*56598839c808'))
out=Path(sys.argv[2])
overlay={}
for f in ['pkg/edge/chromium.go','webview.go']:
 src=module/f
 dst=out/src.name
 code=src.read_text().replace('uintptr(kind),','uintptr(unsafe.Pointer(&kind)),').replace('chromium.SetPermission(edge.CoreWebView2PermissionKindClipboardRead, edge.CoreWebView2PermissionStateAllow)','')
 dst.write_text(code)
 overlay[str(src)]=str(dst)
(out/'overlay.json').write_text(json.dumps({'Replace':overlay}))
PY
GOOS=windows GOARCH=amd64 go build -overlay "$out/overlay.json" -trimpath -ldflags="-s -w -H windowsgui" -o "$out/package/Odonira.exe" .
