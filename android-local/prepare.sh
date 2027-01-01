#!/bin/bash
set -euo pipefail
src="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$1";cd "$1"
mkdir -p apk/models
curl -fLsS https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q3_k_m.gguf -o apk/models/small.gguf
curl -fLsS https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny-q5_1.bin -o apk/models/tiny.bin
sha256sum -c <<'HASH'
590d2479d401db206fe12a4562294d2de6211e06338a6e34fbad64b32f1469d0  apk/models/small.gguf
818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7  apk/models/tiny.bin
HASH
curl -fsSL https://codeload.github.com/ggml-org/llama.cpp/tar.gz/refs/tags/b4514 | tar xz
curl -fsSL https://codeload.github.com/ggml-org/whisper.cpp/tar.gz/refs/tags/v1.7.4 | tar xz
: "${NDK:?Set NDK to Android NDK r27c absolute path}"
for engine in whisper.cpp-1.7.4 llama.cpp-b4514;do
target=${engine%%.*}
cmake -S "$engine" -B android$target -G Ninja -DCMAKE_TOOLCHAIN_FILE="$NDK"/build/cmake/android.toolchain.cmake -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DANDROID_STL=c++_static -DGGML_LLAMAFILE=OFF -DCMAKE_POSITION_INDEPENDENT_CODE=ON -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CCACHE=OFF
cmake --build android$target --target $target -j4
done
bash "$src/link.sh" android
bash "$src/build.sh" "$PWD/apk"
