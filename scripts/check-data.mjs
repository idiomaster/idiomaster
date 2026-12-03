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
console.log(problems.length ? "문제:\n" + problems.slice(0, 30).join("\n") : "형식 문제 없음");
process.exit(problems.length ? 1 : 0);
