-- SKANPROOV: fraud cases for the Super Admin console (Phase 1, part 1: the case list).
--
-- A case follows one batch. It opens by itself when a serious report (a suspected fake or a
-- tampered seal) arrives for a code we know; further reports on the same batch join the open case.
-- Staff then assign an analyst and set the severity. Everything here is private: only Super Admin
-- accounts can read or change it, and only through the functions below.
--
-- Severity decides how long staff have to respond (the design's wording):
--   critical 24 hours, high 48 hours, medium 5 days, low no deadline (monitor only).

-- True for a signed-in Super Admin. Used by every policy and function below.
create function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and account_type = 'super_admin');
$$;

revoke execute on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

create sequence public.fraud_case_seq start 1;

create table public.fraud_cases (
  id uuid primary key default gen_random_uuid(),
  -- Shown as FC-0001.
  case_no integer not null unique default nextval('public.fraud_case_seq'),
  code_id uuid references public.codes (id) on delete set null,
  batch_id uuid references public.batches (id) on delete set null,
  -- Copies of the names at the time the case opened, so the case reads right if the catalogue changes.
  product_name text not null,
  manufacturer_name text not null,
  batch_number text not null,
  severity text not null default 'medium' check (severity in ('critical', 'high', 'medium', 'low')),
  status text not null default 'open'
    check (status in ('open', 'under_investigation', 'awaiting_manufacturer', 'needs_more_data', 'resolved')),
  analyst_id uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now(),
  -- Empty for low severity (monitor only) and once resolved.
  due_at timestamptz,
  closed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index fraud_cases_status_idx on public.fraud_cases (status, severity);
create index fraud_cases_batch_idx on public.fraud_cases (batch_id) where status <> 'resolved';

-- Notes on a case. "system" notes are written by the functions below (assignments, severity changes).
create table public.fraud_case_notes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.fraud_cases (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('observation', 'evidence', 'action', 'system')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index fraud_case_notes_case_idx on public.fraud_case_notes (case_id, created_at desc);

alter table public.product_reports add column fraud_case_id uuid references public.fraud_cases (id) on delete set null;
create index product_reports_case_idx on public.product_reports (fraud_case_id) where fraud_case_id is not null;

revoke all on public.fraud_cases, public.fraud_case_notes from anon, authenticated;
revoke all on sequence public.fraud_case_seq from anon, authenticated;
alter table public.fraud_cases enable row level security;
alter table public.fraud_case_notes enable row level security;

grant select on public.fraud_cases, public.fraud_case_notes to authenticated;
create policy fraud_cases_admin_select on public.fraud_cases for select to authenticated using (public.is_super_admin());
create policy fraud_case_notes_admin_select on public.fraud_case_notes for select to authenticated using (public.is_super_admin());

-- Staff can read every report (to see what was said), not only their own.
create policy reports_select_admin on public.product_reports for select to authenticated using (public.is_super_admin());

-- When a case must be answered by, from when it opened.
create function public.fraud_due_at(p_severity text, p_from timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case p_severity
    when 'critical' then p_from + interval '24 hours'
    when 'high' then p_from + interval '48 hours'
    when 'medium' then p_from + interval '5 days'
    else null
  end;
$$;

-- A serious report opens a case, or joins the open case for the same batch.
create function public.attach_report_to_case()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
  v_case uuid;
begin
  if new.code_id is null or new.kind not in ('suspected_fake', 'tampered_seal') then
    return new;
  end if;

  select c.batch_id into v_batch from public.codes c where c.id = new.code_id;
  if v_batch is null then return new; end if;

  select id into v_case
    from public.fraud_cases
   where batch_id = v_batch and status <> 'resolved'
   order by opened_at
   limit 1;

  if v_case is null then
    insert into public.fraud_cases (code_id, batch_id, product_name, manufacturer_name, batch_number, severity, due_at)
    select new.code_id, b.id, p.name || coalesce(' ' || p.variant, ''), m.name, b.batch_number,
           'medium', public.fraud_due_at('medium', now())
      from public.batches b
      join public.products p on p.id = b.product_id
      join public.manufacturers m on m.id = p.manufacturer_id
     where b.id = v_batch
    returning id into v_case;

    insert into public.fraud_case_notes (case_id, kind, body)
    values (v_case, 'system', 'Case opened from a ' || case new.kind when 'tampered_seal' then 'tampered seal' else 'suspected fake' end || ' report.');
  end if;

  new.fraud_case_id := v_case;
  return new;
end;
$$;

revoke execute on function public.attach_report_to_case() from public, anon, authenticated;

create trigger product_reports_open_case
  before insert on public.product_reports
  for each row execute function public.attach_report_to_case();

-- Staff members who can be given a case (every Super Admin for now).
create function public.admin_staff()
returns table (id uuid, full_name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query select p.id, p.full_name from public.profiles p where p.account_type = 'super_admin' order by p.full_name;
end;
$$;

revoke execute on function public.admin_staff() from public, anon;
grant execute on function public.admin_staff() to authenticated;

-- The numbers above the case list and on its tabs.
create function public.fraud_case_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month timestamptz := date_trunc('month', now());
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return (
    select jsonb_build_object(
      'open', count(*) filter (where status <> 'resolved'),
      'overdue', count(*) filter (where status <> 'resolved' and due_at is not null and due_at < now()),
      'critical', count(*) filter (where status <> 'resolved' and severity = 'critical'),
      'critical_unassigned', count(*) filter (where status <> 'resolved' and severity = 'critical' and analyst_id is null),
      'unassigned', count(*) filter (where status <> 'resolved' and analyst_id is null),
      'resolved', count(*) filter (where status = 'resolved'),
      'resolved_this_month', count(*) filter (where status = 'resolved' and closed_at >= v_month),
      'total', count(*),
      'total_this_month', count(*) filter (where opened_at >= v_month)
    )
    from public.fraud_cases
  );
end;
$$;

revoke execute on function public.fraud_case_summary() from public, anon;
grant execute on function public.fraud_case_summary() to authenticated;

-- One page of the case list, most severe first, then oldest first. total is the count behind the filters.
create function public.list_fraud_cases(
  p_tab text,
  p_search text,
  p_severity text,
  p_status text,
  p_limit integer,
  p_offset integer
)
returns table (
  id uuid,
  case_no integer,
  product_name text,
  batch_number text,
  manufacturer_name text,
  severity text,
  status text,
  analyst_id uuid,
  analyst_name text,
  opened_at timestamptz,
  due_at timestamptz,
  overdue boolean,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select f.id, f.case_no, f.product_name, f.batch_number, f.manufacturer_name, f.severity, f.status,
         f.analyst_id, a.full_name, f.opened_at, f.due_at,
         (f.status <> 'resolved' and f.due_at is not null and f.due_at < now()),
         count(*) over ()
    from public.fraud_cases f
    left join public.profiles a on a.id = f.analyst_id
   where case coalesce(p_tab, 'open')
           when 'resolved' then f.status = 'resolved'
           when 'critical' then f.status <> 'resolved' and f.severity = 'critical'
           when 'unassigned' then f.status <> 'resolved' and f.analyst_id is null
           else f.status <> 'resolved'
         end
     and (p_severity is null or p_severity = '' or f.severity = p_severity)
     and (p_status is null or p_status = '' or f.status = p_status)
     and (v_search is null
          or ('FC-' || lpad(f.case_no::text, 4, '0')) ilike '%' || replace(replace(v_search, '%', ''), '_', '') || '%'
          or f.product_name ilike '%' || replace(replace(v_search, '%', ''), '_', '') || '%'
          or f.batch_number ilike '%' || replace(replace(v_search, '%', ''), '_', '') || '%'
          or f.manufacturer_name ilike '%' || replace(replace(v_search, '%', ''), '_', '') || '%')
   order by case f.severity when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end,
            f.opened_at
   limit greatest(least(coalesce(p_limit, 10), 50), 1)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.list_fraud_cases(text, text, text, text, integer, integer) from public, anon;
grant execute on function public.list_fraud_cases(text, text, text, text, integer, integer) to authenticated;

-- Gives a case to an analyst. A case that was only open starts being investigated.
create function public.assign_fraud_case(p_case uuid, p_analyst uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_status text;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;

  select full_name into v_name from public.profiles where id = p_analyst and account_type = 'super_admin';
  if v_name is null then raise exception 'not a staff member'; end if;

  select status into v_status from public.fraud_cases where id = p_case for update;
  if v_status is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;

  update public.fraud_cases
     set analyst_id = p_analyst,
         status = case when status = 'open' then 'under_investigation' else status end,
         updated_at = now()
   where id = p_case;

  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (p_case, auth.uid(), 'system', 'Assigned to ' || v_name || '.');
end;
$$;

revoke execute on function public.assign_fraud_case(uuid, uuid) from public, anon;
grant execute on function public.assign_fraud_case(uuid, uuid) to authenticated;

-- Changes the severity (and so the deadline) and keeps the reason with the case.
create function public.set_fraud_severity(p_case uuid, p_severity text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
  v_status text;
  v_opened timestamptz;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_severity not in ('critical', 'high', 'medium', 'low') then raise exception 'invalid severity'; end if;
  if char_length(v_reason) < 3 then raise exception 'reason required'; end if;
  if char_length(v_reason) > 500 then raise exception 'reason too long'; end if;

  select severity, status, opened_at into v_old, v_status, v_opened from public.fraud_cases where id = p_case for update;
  if v_old is null then raise exception 'case not found'; end if;
  if v_status = 'resolved' then raise exception 'case is resolved'; end if;
  if v_old = p_severity then raise exception 'same severity'; end if;

  update public.fraud_cases
     set severity = p_severity, due_at = public.fraud_due_at(p_severity, v_opened), updated_at = now()
   where id = p_case;

  insert into public.fraud_case_notes (case_id, author_id, kind, body)
  values (p_case, auth.uid(), 'system', 'Severity changed from ' || initcap(v_old) || ' to ' || initcap(p_severity) || '. ' || v_reason);
end;
$$;

revoke execute on function public.set_fraud_severity(uuid, text, text) from public, anon;
grant execute on function public.set_fraud_severity(uuid, text, text) to authenticated;
