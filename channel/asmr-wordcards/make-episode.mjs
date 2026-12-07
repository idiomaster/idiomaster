// ASMR 단어카드 에피소드 만들기
// idiomaster의 data/topik*.json 단어에서 몇 개를 골라
//   episodes/<이름>/words.json   고른 단어
//   episodes/<이름>/script.txt   브루(Vrew)에 넣을 대본 (한 줄 = 한 자막)
//   episodes/<이름>/cards/*.jpg  낱말카드 이미지 (제목·단어·끝 카드)
// 를 만든다.
//
// 사용 예)
//   node channel/asmr-wordcards/make-episode.mjs --level 1 --category "몸과 건강" --count 10 --name ep01-body
//   node channel/asmr-wordcards/make-episode.mjs --level 2 --words "병원,약국,감기" --name ep02
//   node channel/asmr-wordcards/make-episode.mjs --list 1          (1급 카테고리 목록 보기)
// 옵션: --vertical (쇼츠용 1080x1920), --repeat 2 (단어마다 읽는 횟수), --seed 7 (무작위 고르기)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const DATA = path.join(ROOT, 'data');

const args = parseArgs(process.argv.slice(2));

// ── 단어 모으기: topik{n}.json, topik{n}_b.json, topik{n}_c.json …
function loadLevel(level) {
  const files = fs.readdirSync(DATA).filter(f => new RegExp(`^topik${level}(_[a-z])?\\.json$`).test(f)).sort();
  const cats = new Map();
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
    for (const [cat, list] of Object.entries(d.words || {})) {
      if (cat === '한글') continue; // 자모는 카드용으로 부적합
      if (!cats.has(cat)) cats.set(cat, []);
      for (const w of list) if (Array.isArray(w) && w.length >= 4) cats.get(cat).push(w);
    }
  }
  return cats;
}

if (args.list) {
  const cats = loadLevel(args.list);
  for (const [c, l] of cats) console.log(`${c}  (${l.length})`);
  process.exit(0);
}

const level = String(args.level || 1);
const cats = loadLevel(level);
let pool;
if (args.category) {
  pool = cats.get(args.category);
  if (!pool) die(`카테고리 "${args.category}" 없음. --list ${level} 로 확인하세요.`);
} else {
  pool = [...cats.values()].flat();
}

let picked;
if (args.words) {
  const all = [...cats.values()].flat();
  picked = args.words.split(',').map(s => s.trim()).filter(Boolean).map(k => {
    const w = all.find(x => x[0] === k);
    if (!w) die(`단어 "${k}"가 TOPIK ${level}급 데이터에 없습니다.`);
    return w;
  });
} else {
  const count = Number(args.count || 10);
  const uniq = [...new Map(pool.map(w => [w[0], w])).values()];
  picked = args.seed ? shuffle(uniq, Number(args.seed)).slice(0, count) : uniq.slice(0, count);
}

const name = args.name || `topik${level}-${Date.now()}`;
const vertical = !!args.vertical;
const repeat = Number(args.repeat || 2);
const topic = args.category || args.title || '단어';
const outDir = path.join(HERE, 'episodes', name);
fs.mkdirSync(path.join(outDir, 'cards'), { recursive: true });

const words = picked.map(([ko, rom, en, es]) => ({ ko, rom, en, es }));
fs.writeFileSync(path.join(outDir, 'words.json'), JSON.stringify({
  level: Number(level), topic, vertical, repeat, words,
}, null, 2) + '\n');

// ── 대본: 한 줄 = 브루 자막 한 줄. 단어 줄은 "단어." 만 (영상 만들 때 이 줄로 카드를 찾는다)
const intro = args.intro ||
  `안녕하세요. 오늘은 토픽 ${level}급, ${topic} 단어 ${words.length}개를 천천히 읽어 드릴게요. 편하게 들어 주세요.`;
const outro = args.outro || `오늘도 함께해 주셔서 고마워요. 편안한 밤 보내세요.`;
const lines = [intro];
for (const w of words) for (let i = 0; i < repeat; i++) lines.push(`${w.ko}.`);
lines.push(outro);
fs.writeFileSync(path.join(outDir, 'script.txt'), lines.join('\n') + '\n');

// ── 카드 그리기 (Playwright로 HTML → PNG)
const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;
let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch { die('playwright가 필요합니다: npm i -g playwright && npx playwright install chromium'); }
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });

async function shot(html, file) {
  await page.setContent(pageHtml(html), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(outDir, 'cards', file), type: 'jpeg', quality: 92 });
}

await shot(`<div class="tag">TOPIK ${level} · ${esc(topic)}</div>
  <div class="title">${esc(topic)}</div>
  <div class="sub">${words.length} words · ASMR</div>`, '00_title.jpg');

for (let i = 0; i < words.length; i++) {
  const w = words[i];
  await shot(`<div class="tag">TOPIK ${level} · ${esc(topic)}</div>
    <div class="ko" style="font-size:${koSize(w.ko)}px">${esc(w.ko)}</div>
    <div class="rom">${esc(w.rom)}</div>
    <div class="line"></div>
    <div class="tr"><span>EN</span> ${esc(w.en)}</div>
    <div class="tr"><span>ES</span> ${esc(w.es)}</div>
    <div class="num">${i + 1} / ${words.length}</div>`, `${String(i + 1).padStart(2, '0')}.jpg`);
}

await shot(`<div class="title" style="font-size:${vertical ? 110 : 130}px">잘 자요</div>
  <div class="sub">Good night · Buenas noches</div>
  <div class="sub small">idiomaster</div>`, '99_end.jpg');

await browser.close();
console.log(`완료: ${path.relative(ROOT, outDir)}  (단어 ${words.length}개, 카드 ${words.length + 2}장)`);
console.log(`다음: script.txt를 브루에 붙여넣어 목소리를 만든 뒤 make-video.mjs로 영상을 만드세요.`);

// ── 도우미
function koSize(s) {
  const base = vertical ? 260 : 300;
  return s.length <= 3 ? base : Math.max(120, Math.round(base * 3 / s.length));
}
function pageHtml(body) {
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Noto+Sans+KR:wght@300;500&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${vertical ? 34 : 26}px;
  background:radial-gradient(ellipse at 50% 40%,#3a2f45 0%,#221c2b 55%,#15121b 100%);
  color:#f3e9dc;font-family:'Gowun Dodum','Noto Sans KR',sans-serif;position:relative;overflow:hidden}
body::after{content:"";position:absolute;inset:${vertical ? 60 : 50}px;border:1.5px solid rgba(243,233,220,.14);border-radius:36px;pointer-events:none}
.tag{position:absolute;top:${vertical ? 120 : 90}px;font-family:'Noto Sans KR';font-weight:300;font-size:${vertical ? 40 : 34}px;letter-spacing:.12em;color:#c9b8d8;opacity:.85}
.ko{line-height:1.1;text-shadow:0 0 60px rgba(255,214,170,.25)}
.rom{font-family:'Noto Sans KR';font-weight:300;font-size:${vertical ? 60 : 56}px;color:#e8c9a0;letter-spacing:.06em}
.line{width:${vertical ? 220 : 180}px;height:2px;background:rgba(243,233,220,.25);margin:${vertical ? 20 : 10}px 0}
.tr{font-family:'Noto Sans KR';font-weight:300;font-size:${vertical ? 58 : 52}px;color:#efe4d6;text-align:center;padding:0 80px}
.tr span{font-size:.55em;font-weight:500;letter-spacing:.15em;color:#a99bb8;margin-right:.6em;vertical-align:middle}
.num{position:absolute;bottom:${vertical ? 120 : 90}px;font-family:'Noto Sans KR';font-weight:300;font-size:${vertical ? 36 : 30}px;color:#a99bb8;letter-spacing:.2em}
.title{font-size:${vertical ? 150 : 170}px;text-shadow:0 0 60px rgba(255,214,170,.25)}
.sub{font-family:'Noto Sans KR';font-weight:300;font-size:${vertical ? 50 : 46}px;color:#c9b8d8;letter-spacing:.1em}
.small{font-size:${vertical ? 34 : 30}px;opacity:.6;margin-top:20px}
</style></head><body>${body}</body></html>`;
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function shuffle(a, seed) {
  a = a.slice(); let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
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
