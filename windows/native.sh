set -eu
src=$PWD
cd "$ROOT/engines"
export PATH="$LLVM/bin:$PATH"
for engine in whisper llama;do
 if [ "$engine" = whisper ]; then name=voice; root=whisper.cpp-1.7.4; else name=intent;root=llama.cpp-b4514;fi
 cmake -S "$root" -B win$engine -G Ninja -DCMAKE_SYSTEM_NAME=Windows -DCMAKE_SYSTEM_PROCESSOR=x86_64 -DCMAKE_C_COMPILER=x86_64-w64-mingw32-clang -DCMAKE_CXX_COMPILER=x86_64-w64-mingw32-clang++ -DCMAKE_RC_COMPILER=x86_64-w64-mingw32-windres -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DGGML_AVX=OFF -DGGML_AVX2=OFF -DGGML_FMA=OFF -DGGML_F16C=OFF -DGGML_OPENMP=OFF -DGGML_LLAMAFILE=OFF -DGGML_CCACHE=OFF
 cmake --build win$engine --target $engine -j6
done
