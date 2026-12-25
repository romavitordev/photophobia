// Baixa gravações CC0 do BigSoundBank (Joseph Sardin) e corta os trechos usados no jogo. Requer ffmpeg.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const OUT = 'public/assets/sounds', TMP = path.join(os.tmpdir(), 'photophobia-sons'); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
// nome: [id, início, duração, { loop, pico em dB, kbps, filtro }]
const CUT = {
  tiro: ['0438', .05, 1.3, { kbps: 128 }], engatilha: ['1984', .1, 1.5], seco: ['1992', .06, .25], carregador1: ['1988', .28, .5], carregador2: ['1989', .3, .4], carregador3: ['1991', .2, .65],
  capsula1: ['1355', 0, .9], capsula2: ['1356', 0, .9], capsula3: ['1358', 0, 1.2],
  disparo1: ['2394', 0, .4], disparo2: ['2395', .02, .4], foco: ['0688', .2, .6],
  porta1: ['1339', 0, .8], porta2: ['1501', .14, .75], porta3: ['2432', 1.03, .95], porta4: ['0545', 6.45, .8],
  armario1: ['0773', .92, .7], armario2: ['0773', 5.82, .7], armario3: ['0792', 2.8, .8], armario4: ['0796', 10.4, .7],
  range1: ['3205', 0, 3], range2: ['3206', 0, 4], range3: ['0306', 0, 6], metal1: ['2358', 1.5, 2.6], metal2: ['0683', 9.4, 3.4],
  passo1: ['0514', .38, .32], passo2: ['0514', 1.1, .32], passo3: ['0514', 2.48, .34], passo4: ['0514', 6.77, .32], passo5: ['0514', 7.5, .32], passo6: ['0514', 8.96, .34],
  gota1: ['1384', .12, 1.1], gota2: ['1384', 4.42, 1.1], gota3: ['1386', 3, 1.2], cadeado1: ['0037', .12, .9], cadeado2: ['0378', 11.4, .6], coracao: ['0243', 0, .9], lampada: ['2144', 0, .7],
  sussurro1: ['3255', 0, 14, { loop: 1.5, kbps: 64, pre: 'highpass=f=250,dynaudnorm=f=200:g=9:m=30' }], sussurro2: ['3256', 0, 12, { loop: 1.5, kbps: 64, pre: 'highpass=f=250,dynaudnorm=f=200:g=9:m=30' }], folego: ['1103', 0, 23, { loop: .6, kbps: 64 }],
  vento: ['1714', 10, 26, { loop: 3, kbps: 64 }], tensao: ['3551', 2, 26, { loop: 4, kbps: 80 }], neon: ['2118', 1, 6, { loop: 1, kbps: 64 }], fita: ['2693', 6, 12, { loop: 1, kbps: 64 }],
  tosse: ['2181', 0, .9], gemido: ['2110', 0, 3.9],
  trovao1: ['0740', 5.4, 7.6], trovao2: ['0740', 55.6, 8.5], trovao3: ['0740', 123.6, 6.6], trovao4: ['0124', 28.6, 6.5], estouro: ['0740', 9.6, 4], chuva: ['1289', 10, 14, { loop: 1.5, kbps: 64 }], rajada1: ['0146', 12, 3.4], rajada2: ['0152', 9, 3.4],
  mastiga1: ['0862', .62, .75], mastiga2: ['0862', 2.02, .65], mastiga3: ['0862', 3.38, .65], bucho1: ['1280', 0, 1.9], bucho2: ['1281', 0, .75], arroto: ['0242', 0, 1.27], bafo: ['0285', 0, .74], moscas: ['0822', 1, 8, { loop: 1, kbps: 64 }], lama1: ['0495', 2.49, .45], lama2: ['0495', 3.83, .4], lama3: ['0495', 5.2, .37],
  dor: ['2361', 0, .6], berro: ['3591', 0, 1.24], // a voz do jogador
  // No lugar do que antes era sintetizado
  golpe1: ['2459', .08, .5], golpe2: ['2461', .02, .5], golpe3: ['2463', .03, .5], golpe4: ['2465', .06, .5], golpe5: ['2467', .02, .5], queda1: ['2452', .12, 1.2], queda2: ['2454', .2, 1.1], queda3: ['2456', .55, 1.2],
  osso1: ['1408', .18, .5], osso2: ['1409', .18, .5], osso3: ['0596', .66, .34], gongo: ['1485', 0, 7], prato: ['2311', 0, 3.2, { rev: true }], zumbido: ['2437', 1, 10, { loop: 1.5, kbps: 64 }], drone: ['3548', .3, 11, { loop: 2, kbps: 64 }],
  interf1: ['2510', .7, .9], interf2: ['2513', .3, .8], interf3: ['2515', .3, .8], tique1: ['0613', .13, .07], tique2: ['0613', 1.1, .07], tique3: ['0613', 1.98, .07], tique4: ['0613', 5.2, .07], encaixe: ['0026', 1.87, .12], tecla: ['0052', 1.28, .12],
  pano1: ['0013', .48, .3], pano2: ['0013', .84, .3], puxa1: ['2195', 1.4, 1.05], puxa2: ['2195', 12.72, 1.05], solta1: ['2195', 4, .85], solta2: ['2195', 26.5, 1],
};
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
for (const id of new Set(Object.values(CUT).map((c) => c[0]))) { const f = `${TMP}/${id}.ogg`; if (!fs.existsSync(f)) { const r = await fetch(`https://bigsoundbank.com/UPLOAD/ogg/${id}.ogg`); if (!r.ok) throw new Error(`${id}: ${r.status}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); } }
let total = 0; for (const [n, [id, at, dur, o = {}]] of Object.entries(CUT)) {
  const w = `${TMP}/${n}.wav`, x = o.loop; // laço: a cauda se funde com o começo
  if (x) { const base = ['-ac', '1', '-ar', '44100'], pre = o.pre ? ['-af', o.pre] : [], q = `${TMP}/${n}`; ff('-ss', String(at), '-t', String(dur), '-i', `${TMP}/${id}.ogg`, ...base, ...pre, `${q}-0.wav`); ff('-ss', String(x), '-i', `${q}-0.wav`, ...base, `${q}-1.wav`); ff('-t', String(x + .05), '-i', `${q}-0.wav`, ...base, `${q}-2.wav`); ff('-i', `${q}-1.wav`, '-i', `${q}-2.wav`, '-filter_complex', `acrossfade=d=${x}:c1=qsin:c2=qsin`, ...base, w); }
  else ff('-ss', String(at), '-t', String(dur), '-i', `${TMP}/${id}.ogg`, '-ac', '1', '-ar', '44100', '-af', `${o.rev ? 'areverse,' : ''}afade=t=in:d=0.003,afade=t=out:st=${Math.max(0, dur - Math.min(.15, dur * .3))}:d=${Math.min(.15, dur * .3)}`, w);
  const log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i ${w} -af volumedetect -f null - 2>&1`]).toString(), pk = +log.match(/max_volume: (-?[\d.]+)/)[1];
  ff('-i', w, '-af', `volume=${-1.5 - pk}dB`, '-b:a', `${o.kbps || 96}k`, `${OUT}/${n}.mp3`); total += fs.statSync(`${OUT}/${n}.mp3`).size;
}
// Gritos: camadas em rotações diferentes, somadas e saturadas.
const MIX = { rugido: [['2112', .5], ['3591', .42], ['2361', .36], ['2111', .56]], grito1: [['2111', .8], ['3591', .62], ['2112', .7]], grito2: [['2112', .85], ['2109', .75], ['3591', .55]], cordas: [['1559', .5], ['1560', .53], ['1559', .71]], grito_velho: [['2112', 1], ['3591', .74], ['2361', .5], ['2111', 1.12]] };
for (const [n, l] of Object.entries(MIX)) {
  for (const [id] of l) { const f = `${TMP}/${id}.ogg`; if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(`https://bigsoundbank.com/UPLOAD/ogg/${id}.ogg`)).arrayBuffer())); }
  ff(...l.flatMap(([id]) => ['-i', `${TMP}/${id}.ogg`]), '-filter_complex', l.map(([, r], i) => `[${i}:a]aformat=channel_layouts=mono:sample_rates=44100,silenceremove=start_periods=1:start_threshold=-35dB,asetrate=${Math.round(44100 * r)},aresample=44100,dynaudnorm=f=150:g=5[a${i}];`).join('') + l.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${l.length}:normalize=0,volume=5dB,asoftclip=type=tanh,atrim=0:2.6,afade=t=out:st=1.9:d=0.7,alimiter=limit=0.85`, '-b:a', '112k', `${OUT}/${n}.mp3`); total += fs.statSync(`${OUT}/${n}.mp3`).size;
}
console.log(Object.keys(CUT).length, 'sons,', (total / 1e6).toFixed(2), 'MB');
