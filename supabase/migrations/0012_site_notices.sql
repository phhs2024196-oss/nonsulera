-- 사이트 공지(공지 탭). 누구나 읽고, 쓰기·수정·삭제는 관리자만 (2026-12-06)
create table if not exists public.site_notices (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.site_notices enable row level security;
create policy "site notices read" on public.site_notices for select using (true);

create or replace function public.admin_save_site_notice(p_id bigint, p_title text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'forbidden'; end if;
  if p_id is null then
    insert into public.site_notices (title, body) values (left(p_title, 120), left(p_body, 4000));
  else
    update public.site_notices set title = left(p_title, 120), body = left(p_body, 4000), updated_at = now() where id = p_id;
  end if;
end $$;

create or replace function public.admin_delete_site_notice(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'forbidden'; end if;
  delete from public.site_notices where id = p_id;
end $$;

revoke execute on function public.admin_save_site_notice(bigint,text,text), public.admin_delete_site_notice(bigint) from public, anon;
grant execute on function public.admin_save_site_notice(bigint,text,text), public.admin_delete_site_notice(bigint) to authenticated;

-- 첫 공지
insert into public.site_notices (title, body)
select '부산대·대전대·한성대·한양대(ERICA) 교재를 만들지 않습니다',
'부산대는 2028학년도 논술을 폐지해서 교재를 만들지 않습니다.' || E'\n\n' ||
'대전대, 한성대, 한양대(ERICA)는 2028학년도에 논술을 새로 시작해서 공개된 기출이 없습니다. 기출이 필요한 교재(학교편, 기출문제집)는 만들지 않습니다.'
where not exists (select 1 from public.site_notices);
