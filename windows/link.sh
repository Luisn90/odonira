set -eu
src=$PWD
cd "$ROOT/engines"
export PATH="$LLVM/bin:$PATH"
for engine in whisper llama;do
 if [ "$engine" = whisper ]; then name=voice; root=whisper.cpp-1.7.4; else name=intent;root=llama.cpp-b4514;fi
 sed '/^#ifdef __ANDROID__/,$d' "$src/../android-local/$name.cpp" >win$engine/bridge.cpp
 if [ "$name" = voice ];then
 cat >>win$engine/bridge.cpp <<'CPP'
extern "C" __declspec(dllexport) const char* hear(short* samples,int size){
 static std::string text;
 try{text=transcribe("voz.bin",samples,size);}catch(...){text="!model";}
 return text.c_str();
}
CPP
 else
 cat >>win$engine/bridge.cpp <<'CPP'
extern "C" __declspec(dllexport) int infer(const char *text){
 try{return classify("nira.gguf",text);}catch(...){return -1;}
}
CPP
 fi
 x86_64-w64-mingw32-clang++ -O2 -std=c++17 -shared -static -s -I$root/include -I$root/ggml/include win$engine/bridge.cpp -Wl,--start-group win$engine/src/lib$engine.a win$engine/ggml/src/*.a -Wl,--end-group -o "$ROOT/winbuild/package/$name.dll"
done
