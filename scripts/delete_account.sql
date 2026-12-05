-- idiomaster 계정 삭제용 함수. Supabase 대시보드 → SQL Editor 에서 한 번 실행하세요.
-- 로그인한 사용자 본인의 데이터만 지우고 계정을 삭제해요.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
  r record;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  -- 사용자 id를 담고 있는 모든 uuid 컬럼(user_id, sender_id, receiver_id 등)의 행을 지워요.
  for r in
    select c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
    where c.table_schema = 'public'
      and c.data_type = 'uuid'
      and c.column_name <> 'id'
      and c.table_name in ('friendships','messages','mock_attempts','saved_words','review_items')
  loop
    execute format('delete from public.%I where %I = $1', r.table_name, r.column_name) using uid;
  end loop;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
