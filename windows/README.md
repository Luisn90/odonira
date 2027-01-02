# Odonira Windows 0.2 · demostración x64

La actualización requiere cerrar Odonira 0.1 y conserva los modelos y la base de datos. En la barra de Nira puedes elegir el micrófono o la entrada directa de Windows (WinMM). La selección se recuerda. Voz y teclado admiten cantidades por superficie y correcciones como «eran tres» y «perdón, era distal». Prueba con node test.mjs.

El instalador NSIS instala por usuario en LocalAppData/Programs/Odonira y crea accesos en el escritorio y el menú Inicio. Requiere Microsoft Edge WebView2 Runtime, permiso de micrófono y una voz española local para oír respuestas. La versión de prueba no tiene firma de editor. Usar únicamente datos ficticios. Los datos no están cifrados ni sincronizados.

La interfaz corre en WebView2, con un servidor Go integrado restringido al equipo y una ruta aleatoria por sesión. La ficha de demostración se almacena como documento JSON en SQLite (LocalAppData/Odonira/Datos/consulta.sqlite). El desinstalador conserva los datos. Vosk reconoce órdenes con vocabulario acotado y Whisper Base Q5_1 procesa las demás frases. Qwen 2.5 0.5B Q3_K_M clasifica preguntas y navegación, sin generar hallazgos. Son respuestas guiadas, no chat abierto. Mientras habla el sintetizador se ignora la entrada para evitar eco. El audio se procesa en memoria.

## Compilación desde Linux

Trabajar en windows/ con Go 1.24.4, Python 3, pip, ImageMagick, curl, unzip, CMake 3.31, Ninja y LLVM-MinGW UCRT 20250114. Usar un directorio de trabajo nuevo fuera de Git.

```bash
export ROOT=/ruta/de/trabajo LLVM=/ruta/llvm-mingw
mkdir -p "$ROOT"/{engines,winbuild}
curl -fsSL https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/b4514 | tar xz -C "$ROOT/engines"
curl -fsSL https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.7.4 | tar xz -C "$ROOT/engines"
curl -fsSL https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z -o "$ROOT/nsis.7z"
7z x -o"$ROOT/winbuild/nsis" "$ROOT/nsis.7z"
chmod +x "$ROOT/winbuild/nsis/linux/makensis"
go mod download
bash models.sh
bash native.sh
bash link.sh
bash compile.sh
bash package.sh
```

compile.sh corrige mediante overlay el parámetro de salida de GetPermissionKind del módulo WebView2 y conserva las solicitudes normales de permisos. Se comparte código fuente con android-local. El binario y los pesos se generan fuera de Git.

Para una prueba de integración local usar Linux, instalar vosk en Python y ejecutar VOSK_ES="$ROOT/winbuild/package/es042" go run . tras compilar. El servidor de prueba existe durante 75 segundos con datos temporales y solo Vosk. Validar en Windows el instalador, las bibliotecas nativas, el permiso inicial, voz española, pausa y reanudación, cierre y persistencia antes de distribuir.
