-- 시간장부: Supabase SQL Editor에 전체를 붙여넣고 한 번 실행한다. 다시 실행해도 안전하다.
create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null,
  kind       text        not null,
  data       jsonb       not null default '{}'::jsonb,
  updated_at bigint      not null,
  deleted    boolean     not null default false,
  synced_at  timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index if not exists records_pull_idx on public.records (user_id, synced_at, id);

-- 더 오래된 수정이 최신 수정을 덮어쓰지 못하게 한다.
create or replace function public.records_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists records_guard on public.records;
create trigger records_guard before insert or update on public.records
  for each row execute function public.records_guard();

-- 본인 기록만 읽고 쓸 수 있다.
alter table public.records enable row level security;

drop policy if exists records_select on public.records;
create policy records_select on public.records for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists records_update on public.records;
create policy records_update on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;
