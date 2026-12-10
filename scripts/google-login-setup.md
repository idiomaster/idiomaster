# 구글 로그인 켜기 (한 번만 설정)

앱 코드는 이미 들어 있어요. 아래 설정을 마쳐야 "Google로 계속하기" 버튼이 실제로 작동해요.
Supabase 프로젝트 주소: `https://awzlnouoikspzqywcqoo.supabase.co`

## 1. Google Cloud에서 OAuth 클라이언트 만들기
1. https://console.cloud.google.com 에서 프로젝트를 만들거나 고릅니다.
2. **API 및 서비스 → OAuth 동의 화면**: 앱 이름 `idiomaster`, 지원 이메일, 개발자 연락처 이메일을 넣고 저장합니다. (범위는 기본값 email, profile, openid 로 충분해요.) 게시 상태를 **프로덕션**으로 바꿔야 아무 구글 계정이나 로그인할 수 있어요.
3. **API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID**
   - 애플리케이션 유형: **웹 애플리케이션**
   - **승인된 JavaScript 원본**: `https://idiomaster.vercel.app`
   - **승인된 리디렉션 URI**: `https://awzlnouoikspzqywcqoo.supabase.co/auth/v1/callback`
4. 만들어진 **클라이언트 ID**와 **클라이언트 보안 비밀번호**를 복사해 둡니다. (보안 비밀번호는 저장소·index.html에 넣지 마세요.)

## 2. Supabase에 연결
1. Supabase 대시보드 → **Authentication → Sign In / Providers → Google** 을 켭니다.
2. 위에서 복사한 클라이언트 ID와 보안 비밀번호를 붙여 넣고 저장합니다.
3. **Authentication → URL Configuration**
   - **Site URL**: `https://idiomaster.vercel.app`
   - **Redirect URLs**에 `https://idiomaster.vercel.app/**` 를 추가합니다. (테스트용으로 `http://localhost:3000/**` 등도 가능)

## 3. 확인
- 사이트에서 "Google로 계속하기"를 눌러 로그인되는지 확인합니다.
- 처음 구글로 로그인한 사람은 모국어를 고르는 화면이 한 번 나옵니다.
- 계정 삭제(`delete_my_account`)는 구글 로그인 사용자도 똑같이 작동합니다.

## 4. 봇 막기를 더 단단히 하려면
구글 로그인만으로는 이메일/비밀번호 가입이 그대로 열려 있어서 봇을 완전히 막지 못해요.
- Supabase → **Authentication → Attack Protection** 에서 **CAPTCHA(Cloudflare Turnstile 또는 hCaptcha)** 를 켜면 이메일 가입·로그인에 사람 확인이 붙습니다. (켜면 앱 로그인 화면에 캡차 위젯 코드가 추가로 필요해요.)
- 또는 이메일 가입을 아예 끄고 구글 로그인만 받을 수도 있어요 (Providers → Email 끄기). 이 경우 기존 이메일 사용자는 로그인할 수 없으니 신중히 결정하세요.

## 5. 안드로이드 앱(TWA) 참고
구글은 앱 안의 웹뷰에서 로그인을 막지만, TWA는 크롬 기반이라 허용됩니다. 그래도 14일 비공개 테스트 전에 **실제 폰의 설치된 앱에서** 구글 로그인이 되는지 꼭 확인해 주세요.
