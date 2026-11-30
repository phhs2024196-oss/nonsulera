-- 대학 진단 잠금 해제(유형검사 + 실력검사 대수·미적분Ⅰ) 회원 수를 관리자 통계에 추가 (2026-11-30)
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
        where not p.is_admin group by 1 having count(*) >= 3 order by pct asc, n desc limit 15) s),
    'unlock', jsonb_build_object(
        'members', (select count(*) from public.profiles where not is_admin),
        'typed', (select count(*) from public.profiles where not is_admin and nonsul_type is not null),
        'skilled', (select count(*) from public.profiles p where not p.is_admin and exists (select 1 from public.skill_attempts a where a.user_id = p.id and a.subj = 'algebra') and exists (select 1 from public.skill_attempts a where a.user_id = p.id and a.subj = 'calc1')),
        'unlocked', (select count(*) from public.profiles p where not p.is_admin and p.nonsul_type is not null and exists (select 1 from public.skill_attempts a where a.user_id = p.id and a.subj = 'algebra') and exists (select 1 from public.skill_attempts a where a.user_id = p.id and a.subj = 'calc1')))
  );
end $$;
