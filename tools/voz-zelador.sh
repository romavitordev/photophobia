#!/bin/sh
# Falas do zelador: voz sintética do Piper em português (base CC0), só com equalização e volume nivelado, sem mudar o tom.
# Uso: tools/voz-zelador.sh <piper> <pt_BR-cadu-medium.onnx> [pasta de saída]
set -e; OUT=${3:-public/assets/sounds}; T=$(mktemp -d); i=1
F="highpass=f=75,equalizer=f=180:t=q:w=1:g=2,equalizer=f=3200:t=q:w=1.2:g=-2,lowpass=f=8500,acompressor=threshold=-20dB:ratio=2.2:attack=12:release=160"
while IFS= read -r l; do
  printf '%s\n' "$l" > "$T/$i.txt"; "$1" -m "$2" -c "$2.json" --length-scale 1.18 --noise-scale .6 --noise-w-scale .6 --sentence-silence .35 -i "$T/$i.txt" -f "$T/$i.wav" >/dev/null 2>&1
  ffmpeg -nostdin -v error -y -i "$T/$i.wav" -af "aresample=44100,$F" -ac 1 "$T/$i-b.wav"
  db=$(ffmpeg -nostdin -hide_banner -i "$T/$i-b.wav" -af ebur128 -f null - 2>&1 | awk '/I:/{v=$2}END{print -19-v}') # todas as falas em -19 LUFS
  ffmpeg -nostdin -v error -y -i "$T/$i-b.wav" -af "volume=${db}dB,alimiter=limit=0.89:level=0" -b:a 80k "$OUT/velho$i.mp3"
  i=$((i+1))
done <<'F'
Não precisa ter medo de mim, moço... Eu não vou a lugar nenhum.
Eu sou o zelador. Abria esse portão todo dia... antes de todo mundo.
Tomei um tiro na cintura. Aqui, ó... Nunca mais senti as pernas.
Chega mais perto... Minha voz já não alcança.
Mais perto, moço...
F
