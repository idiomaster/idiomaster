# channel — 유튜브 채널 작업 폴더

앱(idiomaster)과는 별개인 **채널 콘텐츠** 작업 공간입니다.
`data/`의 TOPIK 단어만 가져다 쓰고, 앱 코드와는 섞지 않습니다.
`.vercelignore`에 들어 있어서 앱 배포(Vercel)에는 올라가지 않습니다.

## asmr-wordcards — 단어 읽기 ASMR + 낱말카드 영상

필요한 것: Node.js, ffmpeg, playwright(`npm i -g playwright && npx playwright install chromium`)

### 1) 에피소드 만들기 (단어 고르기 → 대본 → 카드)

```bash
node channel/asmr-wordcards/make-episode.mjs --list 1                       # 1급 카테고리 보기
node channel/asmr-wordcards/make-episode.mjs --level 1 --category "몸과 건강" --count 10 --name ep01-body
node channel/asmr-wordcards/make-episode.mjs --level 2 --words "병원,약국,감기" --name ep02-hospital
```

옵션: `--vertical`(쇼츠 1080×1920), `--repeat 2`(단어당 읽는 횟수), `--seed 7`(무작위로 고르기), `--intro "…"`, `--outro "…"`

결과: `channel/asmr-wordcards/episodes/<이름>/`
- `script.txt`: 브루에 넣을 대본 (한 줄 = 자막 한 줄)
- `cards/`: 제목 카드, 단어 카드, 끝 카드
- `words.json`: 고른 단어

### 2) 브루(Vrew)에서 목소리 만들기

1. 브루의 "내 목소리" AI 목소리에 `script.txt` 내용을 붙여넣습니다. 줄이 나뉜 그대로 두세요.
2. 말하기 속도는 0.8~0.9배 정도, 문장 사이 간격은 넉넉하게 둡니다.
3. 내보내기에서 **음성 파일(mp3/wav)** 과 **자막 파일(srt)** 을 둘 다 받습니다.
   - 단어 줄의 자막 글자를 바꾸지 마세요. "머리." 같은 줄을 보고 카드를 찾습니다.

### 3) 영상 만들기

```bash
node channel/asmr-wordcards/make-video.mjs --ep ep01-body --audio voice.mp3 --srt voice.srt --asmr --bed rain.mp3
```

- 단어를 읽는 순간 해당 카드가 부드럽게 바뀝니다.
- `--asmr`: 목소리를 ASMR 느낌으로 처리합니다. 치찰음 줄이기, 따뜻한 저음, 작은 방 울림, 전체 음량 낮추기.
- `--bed rain.mp3 --bed-volume 0.12`: 빗소리 같은 배경음을 반복해서 깝니다. 저작권이 자유로운 소리만 쓰세요.
- `--srt`가 없으면 무음 구간으로 대본 줄을 찾습니다. 덜 정확하니 srt를 권장합니다.
- `--audio-only`: 영상 없이 ASMR 처리한 음성만 뽑습니다. 브루에 다시 넣어 편집하고 싶을 때 씁니다.
