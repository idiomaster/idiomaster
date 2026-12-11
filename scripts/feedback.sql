-- 의견 보내기 (앱의 "의견 보내기" 버튼) — Supabase 대시보드 > SQL Editor 에서 한 번 실행하세요.
-- 규칙: 표는 직접 읽고 쓸 수 없고(RLS 켬, 정책 없음), 로그인한 사람만 submit_feedback() 함수로만 보낼 수 있어요.
--       종류·길이를 서버에서 검사하고, 하루 10개까지만 받아요. 받은 의견은 대시보드 Table Editor > feedback 에서 보세요.
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,  -- 계정 삭제 시 같이 지워져요
  kind       text not null check (kind in ('bug','translation','idea','other')),
  message    text not null check (char_length(message) between 3 and 1000),
  app_lang   text,
  platform   text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.submit_feedback(p_kind text, p_message text, p_lang text default null, p_platform text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); msg text := btrim(coalesce(p_message, ''));
begin
  if uid is null then raise exception 'login required'; end if;
  if p_kind not in ('bug','translation','idea','other') then raise exception 'bad kind'; end if;
  if char_length(msg) < 3 or char_length(msg) > 1000 then raise exception 'bad length'; end if;
  if (select count(*) from public.feedback where user_id = uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'too many';
  end if;
  insert into public.feedback (user_id, kind, message, app_lang, platform)
  values (uid, p_kind, msg, left(p_lang, 5), left(p_platform, 40));
end $$;
revoke execute on function public.submit_feedback(text, text, text, text) from public, anon;
grant  execute on function public.submit_feedback(text, text, text, text) to authenticated;
