# idiomaster — Claude Code 작업 메모 (회사/집 컴퓨터 공통)

- 목표: 외국인(영어·스페인어 모국어)이 이 앱만으로 TOPIK 1~6급을 준비. 게임 중심 학습.
- 구조: `index.html` 한 파일 앱(바닐라 JS) + `data/*.json`. main에 푸시하면 Vercel이 자동 배포.
- 화면 문구 번역: `index.html`의 `TRL`(고정 문구)과 `RXT`(숫자가 들어간 문구)에 한국어→영/스 추가. 새 화면을 만들면 번역도 같이 넣을 것.
- 데이터 형식: 단어 `[한국어, 로마자, 영어, 스페인어]`, 문법/읽기/듣기는 `data/topik{n}_*.json` 참고.
- 파이썬이 없어도 됨: 점검은 `node scripts/check-data.mjs`.
- 작업 시작 전 `git pull`, 끝나면 main에 바로 푸시.

## 보안 규칙 (출시 점검 항목)
- 취약점 점검: `node scripts/audit.mjs` (CDN 라이브러리 npm audit + SRI 확인). 라이브러리 버전을 바꾸면 `integrity` 해시도 새로 넣을 것.
- SQL 인젝션: DB는 Supabase 클라이언트(`db.from/rpc`)로만 접근. 필터 문자열(`.or(...)`)에 사용자 입력을 넣지 말 것. SQL 함수에서 동적 SQL은 `format('%I')` + `USING`만.
- 로그인: 5번 실패하면 15분 잠금 (앱: `LOCK_MAX`, 서버: `scripts/security.sql`의 비밀번호 확인 훅).
- 비밀번호: Supabase Auth가 bcrypt 해시로 저장. 앱·localStorage·DB 어디에도 원문 저장 금지.
- 파일 업로드(지금은 없음): 만들게 되면 사진만 — jpg/png/webp, 2MB 이하. 앱에서 확장자·MIME·파일 앞부분(매직 바이트) 확인 + Supabase Storage 버킷에 `allowed_mime_types`·`file_size_limit` 설정, 파일 이름은 서버에서 새로 지을 것.
- 화면에 사용자 글을 넣을 때는 `txt()`로 감싸거나 `textContent` 사용 (XSS 방지).
