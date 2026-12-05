-- SKANPROOV: numbers and recent activity for the Super Admin Overview.
-- Fraud and application numbers come from admin_application_summary / fraud_case_summary.
-- This adds the platform totals and a log of what staff and applicants last did.

create function public.admin_overview_totals()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'manufacturers', (select count(*) from public.manufacturers),
    -- A retailer counts once its first branch is approved.
    'retailers', (select count(*) from public.retailer_first_branch where status = 'approved'),
    -- Genuine consumer scans plus carton scans that came back safe.
    'verified_scans',
      (select count(*) from public.scans where result = 'genuine')
      + (select count(*) from public.carton_scans where result = 'safe')
  );
end;
$$;
revoke execute on function public.admin_overview_totals() from public, anon;
grant execute on function public.admin_overview_totals() to authenticated;

-- The latest things staff did on fraud cases and applications, and what applicants answered.
create function public.admin_recent_activity(p_limit integer)
returns table (happened_at timestamptz, actor text, text text, link text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select t.happened_at, t.actor, t.text, t.link
    from (
      select n.created_at as happened_at,
             coalesce(p.full_name, 'SKANPROOV') as actor,
             'FC-' || lpad(c.case_no::text, 4, '0') || ': ' || left(n.body, 140) as text,
             '/admin/fraud/' || c.id::text as link
        from public.fraud_case_notes n
        join public.fraud_cases c on c.id = n.case_id
        left join public.profiles p on p.id = n.author_id
      union all
      select e.created_at,
             coalesce(p.full_name, 'Applicant'),
             'AP-' || coalesce(m.app_no, r.app_no)::text || ' ' || coalesce(m.company_name, r.business_name, '') || ': '
               || case e.event when 'assigned' then 'assigned' when 'info_requested' then 'information requested'
                               when 'info_received' then 'applicant responded' when 'approved' then 'approved' else 'rejected' end,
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
