// 목소리 + 낱말카드 → 영상
// 브루(Vrew)에서 내보낸 음성(mp3/wav)과 자막(srt)을 받아, 단어를 읽는 순간 그 단어 카드가 나오게 영상을 만든다.
//
// 사용 예)
//   node channel/asmr-wordcards/make-video.mjs --ep ep01-body --audio voice.mp3 --srt voice.srt --asmr
//   node channel/asmr-wordcards/make-video.mjs --ep ep01-body --audio voice.mp3 --asmr --bed rain.mp3
//   node channel/asmr-wordcards/make-video.mjs --ep ep01-body --audio voice.mp3 --asmr --audio-only   (음성만 ASMR 처리)
//
// 옵션
//   --srt 파일        자막 시간으로 카드를 맞춤 (권장). 없으면 무음 구간으로 대본 줄을 찾는다.
//   --asmr            목소리를 ASMR 느낌으로 (부드럽게·가깝게·조용하게)
//   --bed 파일        빗소리 같은 배경음을 깔기 (반복 재생), --bed-volume 0.12
//   --fade 0.5        카드가 바뀔 때 겹쳐 사라지는 시간(초)
//   --min-silence 0.6 --silence-db -35   (srt 없을 때 무음 찾기 기준)
//   --out 파일        기본: episodes/<이름>/video.mp4

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = parseArgs(process.argv.slice(2));

if (!args.ep || !args.audio) die('--ep 와 --audio 가 필요합니다.');
const epDir = fs.existsSync(args.ep) ? path.resolve(args.ep) : path.join(HERE, 'episodes', args.ep);
const meta = JSON.parse(fs.readFileSync(path.join(epDir, 'words.json'), 'utf8'));
const script = fs.readFileSync(path.join(epDir, 'script.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const audio = path.resolve(args.audio);
if (!fs.existsSync(audio)) die(`음성 파일이 없습니다: ${audio}`);

const ASMR_FILTER = [
  'aformat=channel_layouts=stereo',
  'highpass=f=70',                         // 웅웅거림 제거
  'afftdn=nf=-30',                         // 잡음 살짝 제거
  'deesser=i=0.35',                        // ㅅ·ㅆ 치찰음 부드럽게
  'equalizer=f=200:t=q:w=1:g=3',           // 가까이서 말하는 따뜻함
  'equalizer=f=3200:t=q:w=1.5:g=-3',       // 쏘는 소리 줄이기
  'acompressor=threshold=0.05:ratio=3:attack=15:release=250:makeup=2', // 크고 작은 소리 고르게
  'aecho=0.8:0.6:35:0.10',                 // 아주 작은 방 울림
  'loudnorm=I=-22:TP=-3:LRA=11',           // 전체를 조용하게
].join(',');

const outFile = path.resolve(args.out || path.join(epDir, args['audio-only'] ? 'voice-asmr.wav' : 'video.mp4'));

// ── 음성만 처리
if (args['audio-only']) {
  const a = ['-y', '-i', audio];
  const { filter, extra } = audioGraph(0, 1);
  if (extra) a.push(...extra);
  a.push('-filter_complex', filter, '-map', '[aout]', outFile);
  ff(a);
  console.log('완료: ' + outFile);
  process.exit(0);
}

// ── 카드 시간표 만들기
const total = probeDuration(audio);
const n = meta.words.length;
const cards = path.join(epDir, 'cards');
const ext = fs.existsSync(path.join(cards, '00_title.jpg')) ? 'jpg' : 'png';
const cardFile = i => path.join(cards, i < 0 ? `00_title.${ext}` : i >= n ? `99_end.${ext}` : `${String(i + 1).padStart(2, '0')}.${ext}`);

let cues;
if (args.srt) {
  cues = parseSrt(fs.readFileSync(path.resolve(args.srt), 'utf8'));
  console.log(`자막 ${cues.length}줄을 읽었습니다.`);
} else {
  cues = cuesFromSilence();
}

// 자막 줄마다 어떤 카드인지 정한다 (앞에서부터 순서대로 단어를 찾음)
const timeline = [{ card: -1, start: 0 }];
let cur = -1;
for (const c of cues) {
  const t = norm(c.text);
  let hit = null;
  for (let k = Math.max(cur, 0); k <= Math.min(cur + 2, n - 1); k++) {
    if (matches(t, meta.words[k].ko)) { hit = k; break; }
  }
  if (hit !== null && hit !== cur) { timeline.push({ card: hit, start: c.start }); cur = hit; }
  else if (hit === null && cur === n - 1) { timeline.push({ card: n, start: c.start }); cur = n; }
}
const found = new Set(timeline.map(x => x.card));
const missing = meta.words.filter((w, i) => !found.has(i)).map(w => w.ko);
if (missing.length) console.warn(`주의: 자막에서 못 찾은 단어 → ${missing.join(', ')} (그 카드는 건너뜀)`);
if (!found.has(n)) timeline.push({ card: n, start: Math.max(timeline.at(-1).start + 1, total - 3) });

for (let i = 0; i < timeline.length; i++) {
  timeline[i].end = i + 1 < timeline.length ? timeline[i + 1].start : total;
}
const segs = timeline.filter(s => s.end - s.start > 0.05);
console.log('카드 시간표:');
for (const s of segs) console.log(`  ${fmt(s.start)} ~ ${fmt(s.end)}  ${s.card < 0 ? '제목' : s.card >= n ? '끝' : meta.words[s.card].ko}`);

// ── ffmpeg: 카드들을 부드럽게 겹쳐 바꾸고 음성을 붙인다
const minDur = Math.min(...segs.map(s => s.end - s.start));
const F = Math.max(0, Math.min(Number(args.fade ?? 0.5), minDur / 2));
const [W, H] = meta.vertical ? [1080, 1920] : [1920, 1080];
const a = ['-y'];
segs.forEach((s, i) => {
  const len = (s.end - s.start) + (i < segs.length - 1 ? F : 0);
  a.push('-loop', '1', '-framerate', '30', '-t', len.toFixed(3), '-i', cardFile(s.card));
});
const audioIdx = segs.length;
a.push('-i', audio);
const { filter: aFilter, extra } = audioGraph(audioIdx, audioIdx + 1);
if (extra) a.push(...extra);

const v = [];
segs.forEach((s, i) => v.push(`[${i}:v]scale=${W}:${H},setsar=1,format=yuv420p[v${i}]`));
let last = 'v0';
for (let i = 1; i < segs.length; i++) {
  const out = i === segs.length - 1 ? 'vx' : `x${i}`;
  if (F > 0) v.push(`[${last}][v${i}]xfade=transition=fade:duration=${F.toFixed(3)}:offset=${(segs[i].start - F).toFixed(3)}[${out}]`);
  else v.push(`[${last}][v${i}]concat=n=2:v=1:a=0[${out}]`);
  last = out;
}
if (segs.length === 1) v.push('[v0]null[vx]');
v.push(`[vx]fade=t=in:d=1,fade=t=out:st=${Math.max(0, total - 1.5).toFixed(3)}:d=1.5[vout]`);

a.push('-filter_complex', v.join(';') + ';' + aFilter,
  '-map', '[vout]', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', args.preset || 'medium', '-tune', 'stillimage', '-crf', '20', '-r', '30',
  '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3), '-movflags', '+faststart', outFile);
console.log('영상 만드는 중…');
ff(a);
console.log('완료: ' + outFile);

// ── 도우미
function audioGraph(voiceIdx, bedIdx) {
  let f = `[${voiceIdx}:a]${args.asmr ? ASMR_FILTER : 'aformat=channel_layouts=stereo'}`;
  if (!args.bed) return { filter: f + '[aout]' };
  const vol = Number(args['bed-volume'] || 0.12);
  f += `[voice];[${bedIdx}:a]aformat=channel_layouts=stereo,volume=${vol}[bed];` +
       `[voice][bed]amix=inputs=2:duration=first:normalize=0[aout]`;
  return { filter: f, extra: ['-stream_loop', '-1', '-i', path.resolve(args.bed)] };
}
function cuesFromSilence() {
  const db = args['silence-db'] || -35, ms = args['min-silence'] || 0.6;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', audio, '-af', `silencedetect=noise=${db}dB:d=${ms}`, '-f', 'null', '-'], { encoding: 'utf8' });
  const st = [...r.stderr.matchAll(/silence_start: ([\d.]+)/g)].map(m => +m[1]);
  const en = [...r.stderr.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
  // 말소리 구간 = 무음과 무음 사이
  const speech = [];
  let pos = 0;
  for (let i = 0; i < st.length; i++) {
    if (st[i] - pos > 0.08) speech.push(pos);
    pos = en[i] ?? total;
  }
  if (total - pos > 0.08) speech.push(pos);
  if (speech.length !== script.length) {
    die(`무음으로 찾은 말소리 구간 ${speech.length}개 ≠ 대본 ${script.length}줄.\n` +
        `  브루에서 자막(srt)도 내보내 --srt 로 넣는 게 가장 정확합니다.\n` +
        `  아니면 --min-silence (지금 ${ms}) 나 --silence-db (지금 ${db}) 를 바꿔 보세요.`);
  }
  console.log(`무음 기준으로 대본 ${script.length}줄을 맞췄습니다.`);
  return speech.map((start, i) => ({ start, text: script[i] }));
}
function parseSrt(s) {
  const out = [];
  for (const block of s.replace(/\r/g, '').split(/\n\s*\n/)) {
    const m = block.match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) continue;
    const start = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000;
    const text = block.split('\n').slice(block.split('\n').findIndex(l => l.includes('-->')) + 1).join(' ');
    out.push({ start, text });
  }
  return out.sort((x, y) => x.start - y.start);
}
function norm(s) { return String(s).replace(/<[^>]+>/g, '').replace(/[\s.,!?…~·"'“”‘’()\-]/g, ''); }
function matches(t, ko) {
  const k = norm(ko);
  if (!t || !k) return false;
  if (t === k || t === k.repeat(Math.round(t.length / k.length))) return true;
  return t.startsWith(k) && t.length <= k.length + 3;
}
function probeDuration(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  const d = parseFloat(r.stdout);
  if (!d) die('음성 길이를 읽지 못했습니다. ffmpeg가 설치돼 있는지 확인하세요.');
  return d;
}
function ff(a) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...a], { stdio: 'inherit' });
  if (r.error) die('ffmpeg를 찾을 수 없습니다. 설치 후 다시 실행하세요.');
  if (r.status !== 0) die('ffmpeg 실패');
}
function fmt(t) { const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`; }
function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2), v = a[i + 1];
    if (v === undefined || v.startsWith('--')) o[k] = true; else { o[k] = v; i++; }
  }
  return o;
}
function die(m) { console.error('오류: ' + m); process.exit(1); }
