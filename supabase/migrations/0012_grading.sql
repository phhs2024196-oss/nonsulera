-- AI 첨삭 (2026-12-08, 시제품). 대표가 Supabase SQL Editor에서 실행한다.
-- 사진은 저장하지 않는다. 답안 글·결과는 30일 뒤 grading_purge()로 지운다(초안, 대표 결정 필요).
create table if not exists public.grading_settings (
  id int primary key default 1 check (id = 1),
  per_user_daily int not null default 2,
  site_daily int not null default 40,
  enabled boolean not null default true
);
insert into public.grading_settings (id) values (1) on conflict do nothing;
alter table public.grading_settings enable row level security;

create table if not exists public.grading_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null,
  mode text not null check (mode in ('score','feedback')),
  input_kind text not null check (input_kind in ('photo','text')),
  status text not null default 'pending' check (status in ('pending','done','failed')),
  model text,
  in_tokens int not null default 0,
  out_tokens int not null default 0,
  cost_usd numeric(10,5) not null default 0,
  answer_text text,
  result jsonb,
  reported boolean not null default false,
  report_reason text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists grading_requests_user_day on public.grading_requests (user_id, created_at);
alter table public.grading_requests enable row level security;
create policy "own grading read" on public.grading_requests for select using (auth.uid() = user_id);

-- 한도 확인 후 'pending' 행을 만들고 id를 돌려준다. 실패(failed)는 횟수에서 뺀다.
create or replace function public.grading_take_quota(p_item text, p_mode text, p_kind text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_id bigint; s public.grading_settings; v_mine int; v_all int; v_admin boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into s from public.grading_settings where id = 1;
  if not s.enabled then raise exception 'disabled'; end if;
  select coalesce(is_admin,false) into v_admin from public.profiles where id = auth.uid();
  select count(*) into v_mine from public.grading_requests where user_id = auth.uid() and status <> 'failed' and created_at > now() - interval '1 day';
  select count(*) into v_all from public.grading_requests where status <> 'failed' and created_at > date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  if not coalesce(v_admin,false) then
    if v_mine >= s.per_user_daily then raise exception 'user limit'; end if;
    if v_all >= s.site_daily then raise exception 'site limit'; end if;
  end if;
  insert into public.grading_requests (user_id, item_id, mode, input_kind) values (auth.uid(), left(p_item,40), p_mode, p_kind) returning id into v_id;
  return v_id;
end $$;

create or replace function public.grading_finish(p_id bigint, p_status text, p_model text, p_in int, p_out int, p_cost numeric, p_answer text, p_result jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if pg_column_size(p_result) > 60000 then raise exception 'too big'; end if;
  update public.grading_requests set status = p_status, model = left(p_model,60), in_tokens = greatest(p_in,0), out_tokens = greatest(p_out,0),
    cost_usd = cost_usd + least(greatest(p_cost,0),5), answer_text = left(p_answer, 6000), result = p_result, finished_at = now()
  where id = p_id and user_id = auth.uid() and status = 'pending';
end $$;

-- 사진 옮기기 비용을 대기 중인 요청에 더한다
create or replace function public.grading_add_usage(p_id bigint, p_in int, p_out int, p_cost numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.grading_requests set in_tokens = in_tokens + greatest(p_in,0), out_tokens = out_tokens + greatest(p_out,0), cost_usd = cost_usd + least(greatest(p_cost,0),5)
  where id = p_id and user_id = auth.uid() and status = 'pending';
end $$;

create or replace function public.grading_report(p_id bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.grading_requests set reported = true, report_reason = left(p_reason, 500) where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.admin_grading_stats() returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.grading_settings;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'forbidden'; end if;
  select * into s from public.grading_settings where id = 1;
  return jsonb_build_object(
    'settings', to_jsonb(s),
    'today', (select count(*) from public.grading_requests where status = 'done' and created_at > date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'),
    'week', (select count(*) from public.grading_requests where status = 'done' and created_at > now() - interval '7 days'),
    'total', (select count(*) from public.grading_requests where status = 'done'),
    'failed', (select count(*) from public.grading_requests where status = 'failed'),
    'users', (select count(distinct user_id) from public.grading_requests where status = 'done'),
    'cost_week', (select coalesce(sum(cost_usd),0) from public.grading_requests where created_at > now() - interval '7 days'),
    'cost_total', (select coalesce(sum(cost_usd),0) from public.grading_requests),
    'items', (select coalesce(jsonb_agg(x order by x.n desc),'[]') from (select item_id, count(*) n from public.grading_requests where status='done' group by item_id order by n desc limit 15) x),
    'reports', (select coalesce(jsonb_agg(x order by x.created_at desc),'[]') from (select id, item_id, report_reason, result->'total' as total, created_at from public.grading_requests where reported order by created_at desc limit 30) x)
  );
end $$;

create or replace function public.admin_grading_set(p_user int, p_site int, p_enabled boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'forbidden'; end if;
  update public.grading_settings set per_user_daily = greatest(0, least(p_user, 20)), site_daily = greatest(0, least(p_site, 1000)), enabled = p_enabled where id = 1;
end $$;

-- 30일 지난 답안 글·결과 지우기(관리자가 실행하거나 pg_cron으로 매일 실행)
create or replace function public.grading_purge() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.grading_requests set answer_text = null, result = null where created_at < now() - interval '30 days' and (answer_text is not null or result is not null);
  get diagnostics n = row_count; return n;
end $$;
revoke execute on function public.grading_purge() from public, anon, authenticated;
