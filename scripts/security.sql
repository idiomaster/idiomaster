-- idiomaster 보안 설정 (서버 쪽). Supabase 대시보드 → SQL Editor 에서 한 번 실행하세요.
-- 앱(index.html)에도 같은 기기 기준 잠금이 있지만, 그건 우회할 수 있어서 진짜 잠금은 여기서 해요.

-- =====================================================================
-- 1) 무차별 대입 방지: 비밀번호를 5번 틀리면 그 계정은 15분 동안 로그인 불가
--    실행 후 대시보드 → Authentication → Hooks → "Password Verification Attempt"
--    에서 Postgres 함수 public.hook_password_verification_attempt 를 고르고 켜세요.
--    (이 훅은 Supabase 요금제에 따라 못 쓸 수도 있어요. 그때는 아래 3)의 대시보드 설정만 해도 돼요.)
-- =====================================================================
create table if not exists public.login_failures (
  user_id      uuid primary key,
  fails        int not null default 0,
  locked_until timestamptz
);
alter table public.login_failures enable row level security;
-- 앱 사용자(anon/authenticated)는 이 표를 전혀 못 봐요. 인증 서버만 읽고 써요.
revoke all on table public.login_failures from anon, authenticated, public;
grant all on table public.login_failures to supabase_auth_admin;
drop policy if exists "auth admin only" on public.login_failures;
create policy "auth admin only" on public.login_failures
  as permissive for all to supabase_auth_admin using (true) with check (true);

create or replace function public.hook_password_verification_attempt(event jsonb)
returns jsonb
language plpgsql
as $$
declare
  uid   uuid    := (event->>'user_id')::uuid;
  ok    boolean := (event->>'valid')::boolean;
  rec   public.login_failures%rowtype;
  max_fails constant int := 5;
  lock_for  constant interval := interval '15 minutes';
begin
  select * into rec from public.login_failures where user_id = uid;

  -- 잠겨 있는 동안에는 비밀번호가 맞아도 거절
  if found and rec.locked_until is not null and rec.locked_until > now() then
    return jsonb_build_object(
      'decision', 'reject',
      'message', '로그인 시도가 너무 많아요. 15분 뒤에 다시 해 보세요. / Too many attempts. Try again in 15 minutes.',
      'should_logout_user', false);
  end if;

  if ok then
    delete from public.login_failures where user_id = uid;
    return jsonb_build_object('decision', 'continue');
  end if;

  insert into public.login_failures as f (user_id, fails, locked_until)
  values (uid, 1, null)
  on conflict (user_id) do update
    set fails = case when f.locked_until is not null then 1 else f.fails + 1 end,
        locked_until = null;

  update public.login_failures
     set locked_until = now() + lock_for, fails = 0
   where user_id = uid and fails >= max_fails;

  return jsonb_build_object('decision', 'continue');  -- 틀린 비밀번호 오류는 원래대로 나가요
end;
$$;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_password_verification_attempt(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_password_verification_attempt(jsonb) from authenticated, anon, public;

-- =====================================================================
-- 2) SQL 인젝션 점검: 우리가 만든 함수 중 동적 SQL(EXECUTE)을 쓰는 것 찾기
--    결과에 나온 함수는 문자열을 이어 붙이지 말고 format('%I', ...) 와 USING $1 을 써야 해요.
--    (delete_my_account 는 이미 그렇게 되어 있어요.)
-- =====================================================================
select p.proname as function_name, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosrc ilike '%execute%';

-- 3) RLS(행 단위 보안)가 꺼진 표 찾기 — 결과가 비어 있어야 해요.
select tablename from pg_tables where schemaname = 'public' and rowsecurity = false;

-- =====================================================================
-- 4) 대시보드에서 직접 켤 것 (SQL로는 못 바꿔요)
--  - Authentication → Rate Limits: 로그인/가입 요청 수 제한 확인
--  - Authentication → Attack Protection: CAPTCHA(Turnstile/hCaptcha), 유출된 비밀번호 차단
--  - 비밀번호는 Supabase Auth가 bcrypt 해시로만 저장해요. 앱·DB 어디에도 비밀번호 원문을 저장하지 마세요.
-- =====================================================================
