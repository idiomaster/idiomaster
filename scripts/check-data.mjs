// 데이터 점검 (Node만 필요, 파이썬 불필요): node scripts/check-data.mjs
import fs from "node:fs";
const dir = "data", seen = {}, problems = [];
const lvOf = f => (f.match(/topik(\d)/) || [])[1];
let total = {};
for (const f of fs.readdirSync(dir).filter(f => /^topik\d.*\.json$/.test(f))) {
  let d; try { d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")); } catch (e) { problems.push(`${f}: JSON 오류`); continue; }
  const lv = lvOf(f);
  if (d.words && !Array.isArray(d.words)) for (const [cat, list] of Object.entries(d.words)) for (const w of list) {
    if (!Array.isArray(w) || w.length < 4 || w.slice(0, 4).some(x => typeof x !== "string" || !x.trim())) { problems.push(`${f}: 형식 오류 ${JSON.stringify(w)}`); continue; }
    (seen[lv] ||= {})[w[0]] = (seen[lv][w[0]] || 0) + 1; total[lv] = (total[lv] || 0) + 1;
  }
  for (const g of d.grammar || []) if (!g.p || !g.e || !g.ex?.length) problems.push(`${f}: 문법 항목 누락 ${g.p}`);
  for (const r of d.reading || []) if (!r.title || !r.text || !r.q?.length) problems.push(`${f}: 읽기 항목 누락 ${r.title}`);
  for (const l of d.listening || []) if (!l.s?.length || !l.q) problems.push(`${f}: 듣기 항목 누락`);
}
for (const lv of Object.keys(seen)) {
  const dup = Object.entries(seen[lv]).filter(([, n]) => n > 1).length;
  console.log(`T${lv}: 단어 ${total[lv]}개 (같은 급 중복 ${dup})`);
}
// 한글 기초 코스 (data/hangul_basic.json)
try {
  const H = JSON.parse(fs.readFileSync(`${dir}/hangul_basic.json`, "utf8")), ids = new Set();
  const two = x => Array.isArray(x) && x.length === 2 && x.every(v => typeof v === "string" && v.trim());
  for (const l of H.lessons) {
    const n = `hangul ${l.id}`;
    if (ids.has(l.id)) problems.push(`${n}: id 중복`); ids.add(l.id);
    if (!two(l.t) || !two(l.d) || !l.icon) problems.push(`${n}: 제목/설명 누락`);
    if (!l.steps?.length) problems.push(`${n}: steps 없음`);
    for (const st of l.steps || []) {
      if (st.k === "txt" && !(two(st.h) && two(st.b))) problems.push(`${n}: txt 번역 누락`);
      else if (st.k === "chars") for (const c of st.items) if (c.length !== 6 || c.some(v => typeof v !== "string" || !v)) problems.push(`${n}: chars 형식 ${c[0]}`);
      else if (st.k === "blocks") for (const b of st.items) if (b.length !== 3) problems.push(`${n}: blocks 형식 ${b[0]}`);
      else if (st.k === "words" || st.k === "ex") for (const x of st.items) if (x.length !== 4 || x.some(v => typeof v !== "string" || !v)) problems.push(`${n}: ${st.k} 형식 ${x[0]}`);
      else if (!["txt", "chars", "blocks", "words", "ex"].includes(st.k)) problems.push(`${n}: 알 수 없는 step ${st.k}`);
    }
    for (const q of l.qz || []) {
      const A = Array.isArray(q.a) ? q.a.join() : q.a, W = (q.w || []).map(v => Array.isArray(v) ? v.join() : v);
      if (!A || !W.length) problems.push(`${n}: 문제 형식 ${q.s || A}`);
      if (W.includes(A)) problems.push(`${n}: 오답에 정답 포함 ${q.s || A}`);
      if (new Set(W).size !== W.length) problems.push(`${n}: 오답 중복 ${q.s || A}`);
      if (!(q.p || l.qp)) problems.push(`${n}: 질문 문구 없음 ${q.s || A}`);
      if (q.s?.includes("___") && !(q.s.split("___").length === 2 && two(q.tr) && two(q.e))) problems.push(`${n}: 빈칸 문제에 번역/설명 필요 ${q.s}`);
    }
    for (const r of l.review || []) if (!H.lessons.some(x => x.id === r)) problems.push(`${n}: review 대상 없음 ${r}`);
  }
  console.log(`한글 기초: 레슨 ${H.lessons.length}개`);
} catch (e) { problems.push(`hangul_basic.json: ${e.message}`); }
console.log(problems.length ? "문제:\n" + problems.slice(0, 30).join("\n") : "형식 문제 없음");
process.exit(problems.length ? 1 : 0);
