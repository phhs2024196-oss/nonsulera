-- 실력검사 응시 기록 (2026-11-30). 채점은 서버(Next)에서 하고, 회원이면 결과만 저장한다.
create table if not exists public.skill_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subj text not null check (subj in ('common','algebra','calc1','prob','calc2','geom')),
  score int not null check (score between 0 and 100),
  stage int not null check (stage between 1 and 9),
  items jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists skill_attempts_user on public.skill_attempts (user_id, created_at desc);
alter table public.skill_attempts enable row level security;
create policy "own skill read" on public.skill_attempts for select using (auth.uid() = user_id);

create or replace function public.save_skill(p_subj text, p_score int, p_stage int, p_items jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint;
begin
  if auth.uid() is null then return null; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 12 or pg_column_size(p_items) > 4000 then raise exception 'bad items'; end if;
  if (select count(*) from public.skill_attempts where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then raise exception 'too many'; end if;
  insert into public.skill_attempts (user_id, subj, score, stage, items) values (auth.uid(), p_subj, p_score, p_stage, p_items) returning id into v_id;
  return v_id;
end $$;

create or replace function public.admin_skill_stats() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'subjects', (select coalesce(jsonb_agg(s), '[]') from (
        select a.subj, count(*) as n, count(distinct a.user_id) as users, round(avg(a.score)) as avg
        from public.skill_attempts a join public.profiles p on p.id = a.user_id where not p.is_admin group by 1 order by 2 desc) s),
    'stages', (select coalesce(jsonb_agg(s), '[]') from (
        select a.stage, count(*) as n from public.skill_attempts a join public.profiles p on p.id = a.user_id where not p.is_admin group by 1 order by 1) s),
    'items', (select coalesce(jsonb_agg(s), '[]') from (
        select x->>'id' as id, count(*) as n, round(100.0 * avg(case when (x->>'ok')::boolean then 1 else 0 end)) as pct
        from public.skill_attempts a join public.profiles p on p.id = a.user_id, jsonb_array_elements(a.items) x
        where not p.is_admin group by 1 having count(*) >= 3 order by pct asc, n desc limit 15) s)
  );
end $$;

revoke execute on function public.save_skill(text, int, int, jsonb), public.admin_skill_stats() from public, anon;
grant execute on function public.save_skill(text, int, int, jsonb), public.admin_skill_stats() to authenticated;
