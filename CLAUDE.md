# idiomaster — Claude Code 작업 메모 (회사/집 컴퓨터 공통)

- 목표: 외국인(영어·스페인어 모국어)이 이 앱만으로 TOPIK 1~6급을 준비. 게임 중심 학습.
- 구조: `index.html` 한 파일 앱(바닐라 JS) + `data/*.json`. main에 푸시하면 Vercel이 자동 배포.
- 화면 문구 번역: `index.html`의 `TRL`(고정 문구)과 `RXT`(숫자가 들어간 문구)에 한국어→영/스 추가. 새 화면을 만들면 번역도 같이 넣을 것.
- 데이터 형식: 단어 `[한국어, 로마자, 영어, 스페인어]`, 문법/읽기/듣기는 `data/topik{n}_*.json` 참고.
- 파이썬이 없어도 됨: 점검은 `node scripts/check-data.mjs`.
- 작업 시작 전 `git pull`, 끝나면 main에 바로 푸시.
