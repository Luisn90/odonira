set -eu
cd "$ROOT/winbuild"
mkdir -p package
curl -fsSL https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin -o package/voz.bin
curl -fsSL https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q3_k_m.gguf -o package/nira.gguf
curl -fsSL https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip -o model.zip
pip download vosk==0.3.45 --platform win_amd64 --no-deps -q
sha256sum -c <<'HASH'
6994ddc68556c7e5730c3b6f6bad13320e3519b13ce3ed2aa25a86724e7c10ac  vosk-0.3.45-py3-none-win_amd64.whl
09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f  model.zip
590d2479d401db206fe12a4562294d2de6211e06338a6e34fbad64b32f1469d0  package/nira.gguf
422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898  package/voz.bin
HASH
unzip -jo vosk-0.3.45-py3-none-win_amd64.whl 'vosk/*.dll' -d package
unzip -qo model.zip
cp -rT vosk-model-small-es-0.42 package/es042
