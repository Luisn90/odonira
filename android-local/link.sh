set -eu
src=$(cd "$(dirname "$0")" && pwd)
for engine in whisper llama; do
 if [ "$engine" = whisper ]; then name=voice; root=whisper.cpp-1.7.4; else name=intent;root=llama.cpp-b4514;fi
 mode=$1
 if [ "$mode" = host ];then cxx=g++;flags="-pthread -o $name";else
 cxx="$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android26-clang++"
 flags="-shared -fPIC -static-libstdc++ -Wl,-z,max-page-size=16384,-Bsymbolic,--exclude-libs,ALL -s -o lib$name.so"
 fi
 "$cxx" -std=c++17 -O2 -I$root/include -I$root/ggml/include "$src/$name.cpp" -Wl,--start-group $mode$engine/src/lib$engine.a $mode$engine/ggml/src/*.a -Wl,--end-group -ldl $flags
done
