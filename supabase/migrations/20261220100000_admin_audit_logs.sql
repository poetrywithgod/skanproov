-- Super Admin > Audit Logs: one read-only list that merges what staff and applicants did across the
-- console. It reads the history tables that already exist; nothing new is recorded and nothing is copied.
--
--   fraud         fraud_case_notes  (notes, evidence, actions, assignments and severity changes)
--   applications  application_events (assigned, information asked and received, approved, rejected)
--   payments      invoice_events    (issued, sent, reminder, payment)
--   staff         staff_events      (invitations, suspensions, removals, devices, settings changes)
--
-- Only a Super Admin (the top role) can read it. Other staff roles never see this screen.

create function public.admin_audit_log(p_source text, p_search text, p_period text, p_limit integer, p_offset integer)
returns table (id uuid, source text, event text, body text, actor_name text, subject text, happened_at timestamptz, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_from timestamptz := case coalesce(p_period, '')
                          when '7d' then ((v_today - 7)::timestamp at time zone 'Africa/Lagos')
                          when '30d' then ((v_today - 30)::timestamp at time zone 'Africa/Lagos')
                          when '90d' then ((v_today - 90)::timestamp at time zone 'Africa/Lagos')
                          when 'year' then (date_trunc('year', v_today::timestamp) at time zone 'Africa/Lagos')
                          else null end;
  -- Characters that mean something inside a LIKE pattern are matched as plain text.
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
  v_pattern text := case when v_search is null then null
                         else '%' || replace(replace(replace(left(v_search, 80), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;

  return query
  with merged as (
    select n.id, 'fraud'::text as source, n.kind as event, left(n.body, 400) as body, n.author_id as actor,
           (case when f.case_no is null then 'Fraud case'
                 else 'FC-' || lpad(f.case_no::text, 4, '0') || ' · ' || f.product_name end) as subject,
           n.created_at as happened
      from public.fraud_case_notes n
      left join public.fraud_cases f on f.id = n.case_id
    union all
    select e.id, 'applications', e.event, coalesce(left(e.body, 400), ''), e.actor_id,
           coalesce('AP-' || a.app_no::text || ' · ' || a.name, 'Application'),
           e.created_at
      from public.application_events e
      left join public.admin_applications_base() a on a.kind = e.kind and a.id = e.application_id
    union all
    select v.id, 'payments', v.event, v.body, v.actor_id,
           coalesce('INV-' || i.invoice_no::text || ' · ' || i.business_name, 'Invoice'),
           v.created_at
      from public.invoice_events v
      left join public.invoices i on i.id = v.invoice_id
    union all
    select s.id, 'staff', s.event, s.body, s.actor_id,
           coalesce((select p.full_name from public.profiles p where p.id = s.subject_id), 'Platform settings'),
           s.created_at
      from public.staff_events s
  ), named as (
    select m.*, coalesce(p.full_name, 'System') as actor_name
      from merged m
      left join public.profiles p on p.id = m.actor
  )
  select x.id, x.source, x.event, x.body, x.actor_name, x.subject, x.happened, count(*) over ()
    from named x
   where (nullif(p_source, '') is null or x.source = p_source)
     and (v_from is null or x.happened >= v_from)
     and (v_pattern is null
          or x.body ilike v_pattern escape '\'
          or x.subject ilike v_pattern escape '\'
          or x.actor_name ilike v_pattern escape '\')
   order by x.happened desc, x.id
   limit greatest(least(coalesce(p_limit, 20), 200), 1)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke execute on function public.admin_audit_log(text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_audit_log(text, text, text, integer, integer) to authenticated;
