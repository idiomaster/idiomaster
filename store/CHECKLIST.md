# 플레이스토어 출시 체크리스트 (idiomaster)

예상 기간: 신원 확인 ~3일 + 앱 설정 1~2일 + 비공개 테스트 14일 + 심사 최대 ~7일 = **약 4주**
`[ ]` 를 `[x]` 로 바꾸며 진행하세요.

## A. 지금 바로 (오늘)
- [ ] Play Console 개발자 계정 가입 (등록비 US$25, 1회). 개인 계정으로 진행 (조직 계정은 D-U-N-S 필요, 더 오래 걸림)
- [ ] 신원 확인: 정부 신분증 + 주소 증빙. **입력한 이름·주소가 서류와 똑같아야 해요**
- [ ] (개인 계정) Play Console 모바일 앱으로 **안드로이드 기기 인증**
- [ ] 연락용 이메일 정하기 → Claude에게 알려 주기 (`privacy.html`, `delete-account.html`의 `CONTACT_EMAIL_HERE` 교체)

## B. Supabase 설정 (SQL Editor에서 한 번씩 실행)
- [ ] `scripts/security.sql` (보안 강화) — 이미 했다면 건너뛰기
- [ ] `scripts/delete_account.sql` (계정 삭제 함수). 실행 후 **테스트 계정으로 삭제가 실제로 되는지 확인**
- [ ] `scripts/feedback.sql` (의견 보내기). 받은 의견은 Table Editor > feedback
- [ ] 구글 로그인: `scripts/google-login-setup.md` 순서대로 (Google Cloud OAuth + Supabase Providers)
- [ ] (선택) 봇 방지: Supabase > Authentication > Attack Protection > CAPTCHA

## C. 심사용 준비물
- [ ] **테스트 계정** 만들기 (이메일 + 비밀번호). 심사원이 로그인할 수 있어야 해요. 게임·하트·친구 기능이 보이도록 간단한 활동도 해 두기
- [ ] 개인정보처리방침 주소: `https://idiomaster.vercel.app/privacy.html` 접속 확인
- [ ] 계정 삭제 안내 주소: `https://idiomaster.vercel.app/delete-account.html` 접속 확인 (Data safety 양식에 입력)
- [ ] 스토어 문안·스크린샷: `store/LISTING.md`, `store/screenshot-*.png`, `store/feature-graphic-1024x500.png`

## D. 안드로이드 앱 만들기
- [ ] PWABuilder (https://www.pwabuilder.com) 에 `https://idiomaster.vercel.app` 입력 → Android 패키지(AAB) 생성
  - 패키지 이름은 한 번 정하면 못 바꿔요 (예: `app.vercel.idiomaster` 또는 내 도메인 역순)
  - 타깃 API **36**
- [ ] **키 파일(keystore)과 비밀번호 백업** (구글 드라이브 + USB 등 2곳). 잃어버리면 업데이트가 어려워져요
- [ ] Play Console > 앱 서명에서 **SHA-256 지문** 복사 → Claude에게 알려 주기 → `/.well-known/assetlinks.json` 배포
- [ ] 실제 폰에서 확인: 앱 주소창이 안 보이는지(전체화면), 이메일 로그인·**구글 로그인**·소리·진동

## E. Play Console 앱 설정
- [ ] 앱 만들기 (무료 앱, 기본 언어, 카테고리 교육)
- [ ] 스토어 등록정보 입력 (`store/LISTING.md` 복사)
- [ ] 콘텐츠 등급 설문 (성인 단어 토글은 기본 꺼짐. 설문에 솔직하게 답하기)
- [ ] Data safety 양식 (이메일·이름·학습 기록·메시지 수집, 계정 삭제 가능, 암호화 전송)
- [ ] 광고 포함 여부: **아니요** (광고를 붙이게 되면 그때 변경)
- [ ] 개인정보처리방침 URL 입력

## F. 비공개 테스트 (14일 연속, 12명 이상)
- [ ] 비공개 테스트 트랙에 AAB 업로드 → 테스터 이메일 목록(또는 구글 그룹) 등록
- [ ] 테스터 모집 글 보내기 (`store/TESTER_INVITE.md` 복사). **목표 15~20명** (중간 이탈 대비)
- [ ] 테스터가 참여 링크로 들어가 **Play 스토어에서 설치**했는지 확인 (파일 직접 설치는 인정 안 돼요)
- [ ] 시작일: ____ / 14일째: ____  (테스터가 중간에 나가면 그 사람 일수가 끊겨요. 12명 아래로 떨어지지 않게 관리)
- [ ] 테스트 중 받은 피드백과 **고친 내용 기록** (아래 표). 프로덕션 신청서에 써야 해요
- [ ] 테스트 중 업데이트는 새 AAB(버전 코드 +1)를 같은 트랙에 올리면 돼요. 웹 내용은 푸시만 하면 바로 반영

### 피드백 기록
| 날짜 | 받은 의견 (누가/무엇) | 조치 |
|------|-----------------------|------|
|      |                       |      |

## G. 프로덕션 신청 (14일 후)
- [ ] Play Console 대시보드에서 "프로덕션 신청"
- [ ] 질문 답변 준비: 테스터 모집은 어땠는지 / 받은 피드백 요약 / 대상 사용자 / 첫해 예상 설치 수 / 테스트 후 바꾼 점
- [ ] 심사 통과 후 **단계적 출시**(예: 20% → 100%) 권장

## H. 출시 후
- [ ] 크래시·평점 확인, 리뷰에 답글
- [ ] 정책에 걸리는 변경(결제·광고·데이터 수집)은 Data safety·개인정보처리방침도 같이 수정
- [ ] 매년 타깃 API 요건이 올라가요. 알림이 오면 AAB 다시 빌드
