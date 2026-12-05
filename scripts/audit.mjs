// 취약점 점검: node scripts/audit.mjs
// 이 앱은 npm 패키지 없이 CDN으로 라이브러리를 불러와요. index.html에 적힌 버전을 읽어
// 임시 폴더에서 `npm audit`을 돌려요. (package.json을 저장소에 두지 않아 배포는 그대로예요.)
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const deps = {};
for (const m of html.matchAll(/cdn\.jsdelivr\.net\/npm\/((?:@[\w.-]+\/)?[\w.-]+)@([\w.-]+)/g)) deps[m[1]] = m[2];
if (!Object.keys(deps).length) { console.log("CDN 라이브러리를 찾지 못했어요."); process.exit(0); }
console.log("점검할 라이브러리:", deps);

const dir = mkdtempSync(join(tmpdir(), "im-audit-"));
let code = 0;
try {
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "im-audit", private: true, dependencies: deps }));
  execSync("npm install --package-lock-only --ignore-scripts --no-audit --no-fund", { cwd: dir, stdio: "inherit" });
  try { execSync("npm audit", { cwd: dir, stdio: "inherit" }); }
  catch { code = 1; }
} finally { rmSync(dir, { recursive: true, force: true }); }

// script 태그에 integrity(SRI)가 없으면 알려 줘요: CDN 파일이 바뀌어도 브라우저가 막아 주는 장치예요.
for (const t of html.match(/<script[^>]+src="https?:[^"]+"[^>]*>/g) || [])
  if (!/integrity=/.test(t)) { console.log("⚠ integrity 없음:", t); code = 1; }
process.exit(code);
