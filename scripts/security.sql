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

-- =====================================================================
-- 5) 공격 대비 강화 (영상의 14개 항목 중 서버 쪽)
--    아래는 "좁히기만" 하는 설정이라 기존 기능을 넓히지 않아요.
--    표·열 이름이 다르면 그 항목만 건너뛰고 NOTICE로 알려 줘요.
-- =====================================================================

-- 2·14) 남의 데이터 보기/고치기(URL의 ID 바꾸기, DB에 직접 쿼리) 차단
--  RESTRICTIVE 정책은 기존 정책과 "그리고(AND)"로 묶여서, 기존 규칙이 느슨해도 본인 것만 허용돼요.
do $$
declare s text;
begin
  foreach s in array array[
    -- 모든 표: RLS 켜기
    'alter table public.profiles enable row level security',
    'alter table public.messages enable row level security',
    'alter table public.friendships enable row level security',
    'alter table public.saved_words enable row level security',
    'alter table public.review_items enable row level security',
    'alter table public.mock_attempts enable row level security',
    -- 프로필: 내 것만 만들기·고치기·지우기 (보기는 친구 이름 때문에 기존 규칙 유지)
    'create policy im_own_ins on public.profiles as restrictive for insert to authenticated with check (id = auth.uid())',
    'create policy im_own_upd on public.profiles as restrictive for update to authenticated using (id = auth.uid()) with check (id = auth.uid())',
    'create policy im_own_del on public.profiles as restrictive for delete to authenticated using (id = auth.uid())',
    -- 메시지: 내가 보낸 사람으로만 쓰기, 내가 낀 대화만 보기
    'create policy im_own_ins on public.messages as restrictive for insert to authenticated with check (sender_id = auth.uid())',
    'create policy im_own_sel on public.messages as restrictive for select to authenticated using (auth.uid() in (sender_id, receiver_id))',
    -- 단어장·복습·모의고사 기록: 내 것만
    'create policy im_own_all on public.saved_words as restrictive for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
    'create policy im_own_all on public.review_items as restrictive for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
    'create policy im_own_all on public.mock_attempts as restrictive for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())',
    -- 로그인 안 한 사람(anon)은 표를 직접 못 건드리게
    'revoke all on table public.profiles, public.messages, public.friendships, public.saved_words, public.review_items, public.mock_attempts from anon'
  ] loop
    begin execute s;
    exception when duplicate_object then null;
              when others then raise notice '건너뜀: % (%)', s, sqlerrm;
    end;
  end loop;
end $$;

-- 4·5·8) 가격·수량·관리자 권한 같은 값을 앱에서 직접 못 바꾸게
--  앱은 프로필을 만들 때 id·display_name·native_lang 세 칸만 넣어요. 나머지 칸(하트·XP·권한 등)은
--  서버 함수만 바꿀 수 있게 열 단위 권한으로 막아요. 가입 때 넘기는 user_metadata는 이름·언어 말고는 쓰지 않아요.
do $$
declare bad text;
begin
  -- profiles를 고치는 함수가 SECURITY INVOKER면 권한을 막는 순간 그 함수가 고장 나요. 그런 게 있으면 건너뛰어요.
  select string_agg(p.proname, ', ') into bad
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and not p.prosecdef and p.prosrc ~* '(update|insert into)\s+(public\.)?profiles';
  if bad is not null then
    raise notice 'profiles 열 권한 제한 건너뜀: SECURITY INVOKER 함수(%)가 profiles를 고쳐요. 이 함수 정의를 보내 주세요.', bad;
  else
    revoke insert, update on table public.profiles from authenticated;
    grant insert (id, display_name, native_lang) on table public.profiles to authenticated;
  end if;
exception when others then raise notice 'profiles 열 권한 제한 건너뜀: %', sqlerrm;
end $$;

-- 10) 번역 결과 위조 막기: translated_text는 서버(번역 기능)만 채워요
do $$ begin
  revoke insert, update on table public.messages from authenticated;
  grant insert (sender_id, receiver_id, original_text, source_lang, kind) on table public.messages to authenticated;
exception when others then raise notice 'messages 열 권한 제한 건너뜀: %', sqlerrm;
end $$;

-- 11) 닉네임·메시지에 스크립트/너무 긴 글 막기 (기존 데이터는 그대로 두고 새 글부터 검사: NOT VALID)
do $$ declare s text;
begin
  foreach s in array array[
    'alter table public.profiles add constraint im_name_ok check (char_length(display_name) between 1 and 30 and display_name !~ ''[<>]'') not valid',
    'alter table public.messages add constraint im_msg_len check (char_length(original_text) <= 1000) not valid',
    'alter table public.saved_words add constraint im_word_len check (char_length(word) <= 200 and char_length(meaning) <= 500) not valid'
  ] loop
    begin execute s;
    exception when duplicate_object then null;
              when others then raise notice '건너뜀: % (%)', s, sqlerrm;
    end;
  end loop;
end $$;

-- 14) 로그인 안 한 사람이 서버 함수를 직접 부르지 못하게 (앱의 체험 모드는 서버 함수를 안 써요)
do $$ declare f record;
begin
  for f in select p.oid, p.oid::regprocedure as sig, p.proname, p.prorettype = 'trigger'::regtype as is_trg
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f' loop
    -- 로그인한 사용자가 PUBLIC 권한으로만 부르던 앱 함수는 authenticated에 직접 권한을 줘서 계속 되게 해요.
    if not f.is_trg and f.proname not like 'hook\_%' and has_function_privilege('authenticated', f.oid, 'execute') then
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
    execute format('revoke execute on function %s from anon, public', f.sig);
  end loop;
end $$;
alter default privileges in schema public revoke execute on functions from anon;
-- (훅 함수는 위 1)에서 supabase_auth_admin에게 따로 권한을 줬어요.)
grant execute on function public.hook_password_verification_attempt(jsonb) to supabase_auth_admin;

-- =====================================================================
-- 6) 아직 못 본 서버 함수 확인용 — 이 결과를 복사해서 Claude에게 보내 주세요.
--    XP(add_xp·import_progress)·하트(spend_heart·refresh_hearts)·초대(redeem_invite)·친구 코드(send_friend_request)
--    함수에서 "음수/너무 큰 값", "같은 초대 코드 여러 번 쓰기", "코드 무작위 대입"을 막는지 확인해서 고쳐 드릴게요.
-- =====================================================================
select p.proname, p.prosecdef as security_definer, pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('add_xp','import_progress','get_progress','spend_heart','refresh_hearts','redeem_invite','send_friend_request','accept_friend')
union all
select 'policies', null, string_agg(format('%s.%s %s %s: %s / %s', tablename, policyname, permissive, cmd, qual, with_check), E'\n')
from pg_policies where schemaname = 'public';
