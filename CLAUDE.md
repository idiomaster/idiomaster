# idiomaster — Claude Code 작업 메모 (회사/집 컴퓨터 공통)

- 목표: 외국인(영어·스페인어 모국어)이 이 앱만으로 TOPIK 1~6급을 준비. 게임 중심 학습.
- 구조: `index.html` 한 파일 앱(바닐라 JS) + `data/*.json`. main에 푸시하면 Vercel이 자동 배포.
- 화면 문구 번역: `index.html`의 `TRL`(고정 문구)과 `RXT`(숫자가 들어간 문구)에 한국어→영/스 추가. 새 화면을 만들면 번역도 같이 넣을 것.
- 데이터 형식: 단어 `[한국어, 로마자, 영어, 스페인어]`, 문법/읽기/듣기는 `data/topik{n}_*.json` 참고.
- 한글 기초 코스(처음 배우는 사람용): `data/hangul_basic.json` (레슨 16개: 모음·자음·받침·조사). 형식은 `scripts/check-data.mjs`가 검사. 레슨 글은 [영어, 스페인어] 쌍이고 화면은 `gHangul`(index.html)이 translate="no" 안에서 직접 골라 보여줌.
- 의견 보내기 버튼: 서버 함수 `submit_feedback` (`scripts/feedback.sql`을 Supabase에서 한 번 실행). 받은 의견은 대시보드 Table Editor > feedback.
- 파이썬이 없어도 됨: 점검은 `node scripts/check-data.mjs`.
- 작업 시작 전 `git pull`, 끝나면 main에 바로 푸시.

## 보안 규칙 (출시 점검 항목)
- 취약점 점검: `node scripts/audit.mjs` (CDN 라이브러리 npm audit + SRI 확인). 라이브러리 버전을 바꾸면 `integrity` 해시도 새로 넣을 것.
- SQL 인젝션: DB는 Supabase 클라이언트(`db.from/rpc`)로만 접근. 필터 문자열(`.or(...)`)에 사용자 입력을 넣지 말 것. SQL 함수에서 동적 SQL은 `format('%I')` + `USING`만.
- 로그인: 5번 실패하면 15분 잠금 (앱: `LOCK_MAX`, 서버: `scripts/security.sql`의 비밀번호 확인 훅).
- 비밀번호: Supabase Auth가 bcrypt 해시로 저장. 앱·localStorage·DB 어디에도 원문 저장 금지.
- 파일 업로드(지금은 없음): 만들게 되면 사진만 — jpg/png/webp, 2MB 이하. 앱에서 확장자·MIME·파일 앞부분(매직 바이트) 확인 + Supabase Storage 버킷에 `allowed_mime_types`·`file_size_limit` 설정, 파일 이름은 서버에서 새로 지을 것.
- 화면에 사용자 글을 넣을 때는 `txt()`로 감싸거나 `textContent` 사용 (XSS 방지).
- 서버 강화 SQL: `scripts/security.sql` (RLS 본인 것만, 하트·XP·권한 칸은 서버 함수만 변경, 번역문 위조 금지, 로그인 안 한 사람의 함수 호출 금지). 새 표·함수를 만들면 같은 규칙을 적용할 것.
- 하트·XP·초대 보상처럼 값이 바뀌는 건 항상 서버 함수에서 계산하고, 앱이 보낸 숫자는 범위(음수·너무 큰 값)를 검사할 것. 결제를 붙이면 결제 성공은 서버(웹훅)에서만 확인.
- 관리자 화면(/admin)은 만들지 않음. 필요하면 Supabase 대시보드 사용.
- 비밀 키(service_role, sb_secret, 외부 API 키)는 저장소·index.html에 절대 넣지 않음 (`.gitignore`에 .env). 배포 제외 파일은 `.vercelignore`.
