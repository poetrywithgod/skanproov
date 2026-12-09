-- SKANPROOV: data for the corrected Super Admin Overview, Fraud list and case page.
--  * admin_recent_activity now returns a kind, a title and a detail line, and also lists new registrations.
--  * admin_monthly_scans gives real scan totals per month for the Overview chart.
--  * list_fraud_cases also returns how many scans the case's batch has.
--  * fraud_related_cases lists other cases on the same batch or product.
-- Super Admins only, like the rest of the console.

-- ---------------------------------------------------------------- recent activity

drop function public.admin_recent_activity(integer);

create function public.admin_recent_activity(p_limit integer)
returns table (happened_at timestamptz, kind text, title text, detail text, link text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select t.happened_at, t.kind, t.title, t.detail, t.link
    from (
      -- Staff and system notes on fraud cases.
      select n.created_at as happened_at,
             'fraud'::text as kind,
             case when n.kind = 'system'
                  then regexp_replace(split_part(split_part(n.body, E'\n', 1), '. ', 1), '\.$', '')
                  else 'Note added' end as title,
             'FC-' || lpad(c.case_no::text, 4, '0') || ' · ' || c.product_name
               || ' · ' || coalesce(p.full_name, 'SKANPROOV') as detail,
             '/admin/fraud/' || c.id::text as link
        from public.fraud_case_notes n
        join public.fraud_cases c on c.id = n.case_id
        left join public.profiles p on p.id = n.author_id
      union all
      -- New applications.
      select a.submitted_at,
             'registration'::text,
             case a.kind when 'manufacturer' then 'New manufacturer registration' else 'New retailer registration' end,
             a.name || ' submitted an application',
             '/admin/applications/' || a.kind || '/' || a.id::text
        from public.admin_applications_base() a
      union all
      -- What staff did with an application, and what applicants answered.
      select e.created_at,
             'application'::text,
             case e.event when 'assigned' then 'Application assigned'
                          when 'info_requested' then 'Information requested'
                          when 'info_received' then 'Applicant responded'
                          when 'approved' then 'Application approved'
                          else 'Application rejected' end,
             coalesce(m.company_name, r.business_name, 'Application') || ' · ' || coalesce(p.full_name, 'Applicant'),
             '/admin/applications/' || e.kind || '/' || e.application_id::text
        from public.application_events e
        left join public.profiles p on p.id = e.actor_id
        left join public.manufacturer_applications m on e.kind = 'manufacturer' and m.id = e.application_id
        left join public.retailers r on e.kind = 'retailer' and r.id = e.application_id
    ) t
   order by t.happened_at desc
   limit greatest(least(coalesce(p_limit, 8), 30), 1);
end;
$$;
revoke execute on function public.admin_recent_activity(integer) from public, anon;
grant execute on function public.admin_recent_activity(integer) to authenticated;

-- ---------------------------------------------------------------- monthly scans

-- One row per month of the year (1 to 12) with what customers and retailers scanned.
-- "authentic" is a genuine or safe result; "flagged" is a duplicate or suspicious one.
create function public.admin_monthly_scans(p_year integer)
returns table (month integer, authentic bigint, flagged bigint, other bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start timestamptz;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_year is null or p_year not between 2020 and 2100 then raise exception 'invalid year'; end if;
  v_start := make_timestamptz(p_year, 1, 1, 0, 0, 0, 'Africa/Lagos');

  return query
  select m.n,
         coalesce(sum(s.n) filter (where s.result in ('genuine', 'safe')), 0)::bigint,
         coalesce(sum(s.n) filter (where s.result in ('duplicate', 'suspicious')), 0)::bigint,
         coalesce(sum(s.n) filter (where s.result not in ('genuine', 'safe', 'duplicate', 'suspicious')), 0)::bigint
    from generate_series(1, 12) as m(n)
    left join (
      select extract(month from x.scanned_at at time zone 'Africa/Lagos')::integer as month, x.result, count(*) as n
        from (
          select scanned_at, result from public.scans
           where scanned_at >= v_start and scanned_at < v_start + interval '1 year'
          union all
          select scanned_at, result from public.carton_scans
           where scanned_at >= v_start and scanned_at < v_start + interval '1 year'
        ) x
       group by 1, 2
    ) s on s.month = m.n
   group by m.n
   order by m.n;
end;
$$;
revoke execute on function public.admin_monthly_scans(integer) from public, anon;
grant execute on function public.admin_monthly_scans(integer) to authenticated;

-- ---------------------------------------------------------------- fraud list: scan counts

drop function public.list_fraud_cases(text, text, text, text, integer, integer);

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
  scan_count bigint,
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
         case when f.batch_id is null then 0::bigint else
           (select count(*) from public.scans s join public.codes c on c.id = s.code_id where c.batch_id = f.batch_id)
           + (select count(*) from public.carton_scans cs join public.cartons ct on ct.id = cs.carton_id where ct.batch_id = f.batch_id)
         end,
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

-- ---------------------------------------------------------------- other cases on the same batch or product

create function public.fraud_related_cases(p_case uuid, p_limit integer)
returns table (id uuid, case_no integer, product_name text, batch_number text, severity text, status text, opened_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
  v_product text;
  v_manufacturer text;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select f.batch_id, f.product_name, f.manufacturer_name into v_batch, v_product, v_manufacturer
    from public.fraud_cases f where f.id = p_case;
  if not found then return; end if;

  return query
  select f.id, f.case_no, f.product_name, f.batch_number, f.severity, f.status, f.opened_at
    from public.fraud_cases f
   where f.id <> p_case
     and ((v_batch is not null and f.batch_id = v_batch)
          or (f.product_name = v_product and f.manufacturer_name = v_manufacturer))
   order by f.opened_at desc
   limit greatest(least(coalesce(p_limit, 5), 20), 1);
end;
$$;
revoke execute on function public.fraud_related_cases(uuid, integer) from public, anon;
grant execute on function public.fraud_related_cases(uuid, integer) to authenticated;
