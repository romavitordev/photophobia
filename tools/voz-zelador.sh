#!/bin/sh
# Falas do zelador: voz sintética do Piper (pt_BR faber, base CC0), envelhecida no ffmpeg.
# Uso: tools/voz-zelador.sh <piper> <pt_BR-faber-medium.onnx>
set -e; OUT=public/assets/sounds; T=$(mktemp -d); i=1
while IFS= read -r l; do
  echo "$l" | "$1" -m "$2" -c "$2.json" --length-scale 1.32 --noise-w-scale 0.9 --noise-scale 0.75 -f "$T/$i.wav" >/dev/null 2>&1
  ffmpeg -nostdin -v error -y -i "$T/$i.wav" -af "aresample=44100,asetrate=38500,aresample=44100,highpass=f=110,lowpass=f=5200,tremolo=f=6.2:d=0.22,vibrato=f=4.7:d=0.12,acompressor=threshold=-22dB:ratio=3,dynaudnorm=f=250:g=7,volume=-2dB" -ac 1 -c:a pcm_s16le "$T/$i-b.wav"; ffmpeg -nostdin -v error -y -i "$T/$i-b.wav" -b:a 80k "$OUT/velho$i.mp3"
  i=$((i+1))
done <<'F'
Não precisa ter medo de mim, moço... Eu não vou a lugar nenhum.
Eu sou o zelador. Abria esse portão todo dia... antes de todo mundo.
Tomei um tiro na cintura. Aqui, ó... Nunca mais senti as pernas.
Chega mais perto... Minha voz já não alcança.
Mais perto, moço...
F
