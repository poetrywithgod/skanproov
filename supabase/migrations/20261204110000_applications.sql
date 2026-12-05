-- SKANPROOV: Super Admin Applications (Phase 1).
--
-- One queue for manufacturer and retailer registrations. A manufacturer application is its own row
-- (manufacturer_applications). A retailer application is the shop plus its FIRST branch; approving it
-- approves that branch. Later branches are not part of this queue yet (docs/DEFERRED.md, D34).
--
-- Statuses: pending (waiting for review), awaiting_information (staff asked the applicant for
-- something), approved, rejected. The applicant answers an information request with a message and
-- the application goes back to pending. Nobody is e-mailed yet (docs/DEFERRED.md, D35).
-- The service target is 5 days from submission.

create sequence public.application_seq start 1001;

-- 1. Manufacturer side.
alter table public.manufacturer_applications drop constraint manufacturer_applications_status_check;
alter table public.manufacturer_applications
  add constraint manufacturer_applications_status_check
    check (status in ('pending', 'awaiting_information', 'approved', 'rejected')),
  add column app_no integer unique default nextval('public.application_seq'),
  add column reviewer_id uuid references auth.users (id) on delete set null,
  add column info_request text,
  add column info_requested_at timestamptz;

-- 2. Retailer side: the number, reviewer and request live on the shop, the status on its first branch.
alter table public.retailers
  add column app_no integer unique default nextval('public.application_seq'),
  add column reviewer_id uuid references auth.users (id) on delete set null,
  add column info_request text,
  add column info_requested_at timestamptz;
alter table public.retailer_branches drop constraint retailer_branches_status_check;
alter table public.retailer_branches
  add constraint retailer_branches_status_check
    check (status in ('pending', 'awaiting_information', 'approved', 'rejected')),
  add column review_note text;

-- 3. History of what staff and the applicant did. The "submitted" line comes from the application itself.
create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('manufacturer', 'retailer')),
  application_id uuid not null,
  actor_id uuid references auth.users (id) on delete set null,
  event text not null check (event in ('assigned', 'info_requested', 'info_received', 'approved', 'rejected')),
  body text,
  created_at timestamptz not null default now()
);
create index application_events_app_idx on public.application_events (kind, application_id, created_at desc);
revoke all on public.application_events from anon, authenticated;
alter table public.application_events enable row level security;

-- 4. Staff can open the uploaded documents (read only; the folder is the applicant's id).
create policy manufacturer_documents_select_admin on storage.objects for select to authenticated
  using (bucket_id = 'manufacturer-documents' and public.is_super_admin());

-- The first branch of a shop: the one that decides its application.
create view public.retailer_first_branch with (security_invoker = true) as
  select distinct on (retailer_id) retailer_id, id as branch_id, status, address, city, state, lga, review_note, reviewed_at, created_at
    from public.retailer_branches
   order by retailer_id, created_at;
revoke all on public.retailer_first_branch from anon, authenticated;

-- One row per application, from both sides.
create function public.admin_applications_base()
returns table (
  kind text, id uuid, app_no integer, name text, status text, submitted_at timestamptz,
  reviewer_id uuid, reviewed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select 'manufacturer'::text, a.id, a.app_no, a.company_name, a.status, a.created_at, a.reviewer_id, a.reviewed_at
    from public.manufacturer_applications a
  union all
  select 'retailer'::text, r.id, r.app_no, r.business_name, b.status, r.created_at, r.reviewer_id, b.reviewed_at
    from public.retailers r join public.retailer_first_branch b on b.retailer_id = r.id;
$$;
revoke execute on function public.admin_applications_base() from public, anon, authenticated;

create function public.admin_application_summary()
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
      'pending', count(*) filter (where status = 'pending'),
      'overdue', count(*) filter (where status in ('pending', 'awaiting_information') and submitted_at < now() - interval '5 days'),
      'awaiting', count(*) filter (where status = 'awaiting_information'),
      'open', count(*) filter (where status in ('pending', 'awaiting_information')),
      'approved', count(*) filter (where status = 'approved'),
      'approved_this_month', count(*) filter (where status = 'approved' and reviewed_at >= v_month),
      'rejected', count(*) filter (where status = 'rejected'),
      'rejected_this_month', count(*) filter (where status = 'rejected' and reviewed_at >= v_month),
      'total', count(*),
      'total_this_month', count(*) filter (where submitted_at >= v_month)
    )
    from public.admin_applications_base()
  );
end;
$$;
revoke execute on function public.admin_application_summary() from public, anon;
grant execute on function public.admin_application_summary() to authenticated;

-- One page of the queue. Open tabs: oldest first. Approved and rejected: newest first.
create function public.admin_list_applications(
  p_tab text, p_search text, p_kind text, p_reviewer text, p_limit integer, p_offset integer
)
returns table (
  kind text, id uuid, app_no integer, name text, status text, submitted_at timestamptz,
  reviewer_id uuid, reviewer_name text, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_search text := replace(replace(nullif(btrim(coalesce(p_search, '')), ''), '%', ''), '_', '');
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select a.kind, a.id, a.app_no, a.name, a.status, a.submitted_at, a.reviewer_id, p.full_name, count(*) over ()
    from public.admin_applications_base() a
    left join public.profiles p on p.id = a.reviewer_id
   where case coalesce(p_tab, 'open')
           when 'pending' then a.status = 'pending'
           when 'awaiting' then a.status = 'awaiting_information'
           when 'approved' then a.status = 'approved'
           when 'rejected' then a.status = 'rejected'
           else a.status in ('pending', 'awaiting_information')
         end
     and (p_kind is null or p_kind = '' or a.kind = p_kind)
     and (p_reviewer is null or p_reviewer = ''
          or (p_reviewer = 'unassigned' and a.reviewer_id is null)
          or a.reviewer_id::text = p_reviewer)
     and (v_search is null
          or ('AP-' || a.app_no::text) ilike '%' || v_search || '%'
          or a.name ilike '%' || v_search || '%')
   order by case when coalesce(p_tab, 'open') in ('approved', 'rejected') then null else a.submitted_at end asc,
            a.submitted_at desc
   limit greatest(least(coalesce(p_limit, 10), 1000), 1)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;
revoke execute on function public.admin_list_applications(text, text, text, text, integer, integer) from public, anon;
grant execute on function public.admin_list_applications(text, text, text, text, integer, integer) to authenticated;

-- Everything on the application page.
create function public.admin_application_detail(p_kind text, p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_out jsonb;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;

  if p_kind = 'manufacturer' then
    select jsonb_build_object(
      'kind', 'manufacturer', 'id', a.id, 'app_no', a.app_no, 'name', a.company_name, 'status', a.status,
      'submitted_at', a.created_at, 'reviewer_id', a.reviewer_id, 'reviewed_at', a.reviewed_at,
      'review_note', a.review_note, 'info_request', a.info_request,
      'business', jsonb_build_object(
        'type', 'Manufacturer' || coalesce(' · ' || a.category, ''),
        'address', concat_ws(', ', a.address, a.city, a.state),
        'contact', concat_ws(', ', a.contact_name, a.contact_role),
        'email', a.company_email, 'phone', coalesce(a.contact_phone, a.company_phone)
      ),
      'registration', jsonb_build_object(
        'rc_number', a.rc_number, 'regulatory_number', a.regulatory_number, 'tin', a.tin, 'year_incorporated', a.year_incorporated
      ),
      'documents', coalesce((
        select jsonb_agg(jsonb_build_object('kind', d.kind, 'file_name', d.file_name, 'size_bytes', d.size_bytes,
                                            'path', d.path, 'uploaded_at', d.uploaded_at) order by d.uploaded_at)
          from public.manufacturer_documents d where d.user_id = a.user_id
      ), '[]'::jsonb)
    ) into v_out
    from public.manufacturer_applications a where a.id = p_id;
  elsif p_kind = 'retailer' then
    select jsonb_build_object(
      'kind', 'retailer', 'id', r.id, 'app_no', r.app_no, 'name', r.business_name, 'status', b.status,
      'submitted_at', r.created_at, 'reviewer_id', r.reviewer_id, 'reviewed_at', b.reviewed_at,
      'review_note', b.review_note, 'info_request', r.info_request,
      'business', jsonb_build_object(
        'type', 'Retailer' || coalesce(' · ' || r.store_type, ''),
        'address', concat_ws(', ', b.address, b.lga, b.state),
        'contact', r.contact_name,
        'email', (select u.email from auth.users u where u.id = r.owner_id),
        'phone', (select pr.phone from public.profiles pr where pr.id = r.owner_id)
      ),
      'registration', jsonb_build_object('rc_number', r.rc_number),
      'documents', '[]'::jsonb
    ) into v_out
    from public.retailers r join public.retailer_first_branch b on b.retailer_id = r.id where r.id = p_id;
  else
    raise exception 'invalid kind';
  end if;

  if v_out is null then raise exception 'application not found'; end if;

  return v_out || jsonb_build_object('history', (
    select coalesce(jsonb_agg(h order by h ->> 'at' desc), '[]'::jsonb)
      from (
        select jsonb_build_object('at', e.created_at, 'event', e.event, 'body', e.body, 'actor', p.full_name) as h
          from public.application_events e left join public.profiles p on p.id = e.actor_id
         where e.kind = p_kind and e.application_id = p_id
        union all
        select jsonb_build_object('at', (v_out ->> 'submitted_at'), 'event', 'submitted', 'body', null, 'actor', null)
      ) x
  ));
end;
$$;
revoke execute on function public.admin_application_detail(text, uuid) from public, anon;
grant execute on function public.admin_application_detail(text, uuid) to authenticated;

-- Gives an application to a reviewer (any Super Admin).
create function public.admin_assign_application(p_kind text, p_id uuid, p_reviewer uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_n integer;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select full_name into v_name from public.profiles where id = p_reviewer and account_type = 'super_admin';
  if v_name is null then raise exception 'not a staff member'; end if;

  if p_kind = 'manufacturer' then
    update public.manufacturer_applications set reviewer_id = p_reviewer where id = p_id;
  elsif p_kind = 'retailer' then
    update public.retailers set reviewer_id = p_reviewer where id = p_id;
  else
    raise exception 'invalid kind';
  end if;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'application not found'; end if;

  insert into public.application_events (kind, application_id, actor_id, event, body)
  values (p_kind, p_id, auth.uid(), 'assigned', 'Assigned to ' || v_name || '.');
end;
$$;
revoke execute on function public.admin_assign_application(text, uuid, uuid) from public, anon;
grant execute on function public.admin_assign_application(text, uuid, uuid) to authenticated;

-- Approve, ask for information, or reject. The reviewer becomes the person who acts, if nobody had it.
create function public.admin_review_application(p_kind text, p_id uuid, p_action text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_msg text := btrim(coalesce(p_message, ''));
  v_branch uuid;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  if p_action not in ('approve', 'request_info', 'reject') then raise exception 'invalid action'; end if;
  if p_action <> 'approve' and char_length(v_msg) < 3 then raise exception 'message required'; end if;
  if char_length(v_msg) > 1500 then raise exception 'message too long'; end if;

  if p_kind = 'manufacturer' then
    select status into v_status from public.manufacturer_applications where id = p_id for update;
  elsif p_kind = 'retailer' then
    select b.status, b.branch_id into v_status, v_branch
      from public.retailers r join public.retailer_first_branch b on b.retailer_id = r.id where r.id = p_id;
    perform 1 from public.retailers where id = p_id for update;
  else
    raise exception 'invalid kind';
  end if;
  if v_status is null then raise exception 'application not found'; end if;

  if p_action = 'approve' and v_status <> 'pending' then raise exception 'only pending'; end if;
  if p_action = 'request_info' and v_status <> 'pending' then raise exception 'only pending'; end if;
  if p_action = 'reject' and v_status not in ('pending', 'awaiting_information') then raise exception 'already decided'; end if;

  if p_kind = 'manufacturer' then
    update public.manufacturer_applications
       set reviewer_id = coalesce(reviewer_id, auth.uid()) where id = p_id;
    if p_action = 'approve' then
      perform public.approve_manufacturer_application(p_id);
    elsif p_action = 'request_info' then
      update public.manufacturer_applications
         set status = 'awaiting_information', info_request = v_msg, info_requested_at = now() where id = p_id;
    else
      update public.manufacturer_applications
         set status = 'rejected', review_note = v_msg, reviewed_at = now() where id = p_id;
    end if;
  else
    update public.retailers set reviewer_id = coalesce(reviewer_id, auth.uid()) where id = p_id;
    if p_action = 'approve' then
      update public.retailer_branches set status = 'approved', reviewed_at = now(), review_note = null where id = v_branch;
    elsif p_action = 'request_info' then
      update public.retailer_branches set status = 'awaiting_information' where id = v_branch;
      update public.retailers set info_request = v_msg, info_requested_at = now() where id = p_id;
    else
      update public.retailer_branches set status = 'rejected', reviewed_at = now(), review_note = v_msg where id = v_branch;
    end if;
  end if;

  insert into public.application_events (kind, application_id, actor_id, event, body)
  values (p_kind, p_id, auth.uid(),
          case p_action when 'approve' then 'approved' when 'request_info' then 'info_requested' else 'rejected' end,
          nullif(v_msg, ''));
end;
$$;
revoke execute on function public.admin_review_application(text, uuid, text, text) from public, anon;
grant execute on function public.admin_review_application(text, uuid, text, text) to authenticated;

-- The applicant answers an information request. The application goes back to the review queue.
create function public.respond_to_information_request(p_response text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_resp text := btrim(coalesce(p_response, ''));
  v_app uuid;
  v_branch uuid;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if char_length(v_resp) < 3 or char_length(v_resp) > 1500 then raise exception 'response length'; end if;

  select id into v_app from public.manufacturer_applications where user_id = v_uid and status = 'awaiting_information';
  if v_app is not null then
    update public.manufacturer_applications set status = 'pending' where id = v_app;
    insert into public.application_events (kind, application_id, actor_id, event, body)
    values ('manufacturer', v_app, v_uid, 'info_received', v_resp);
    return;
  end if;

  select r.id, b.branch_id into v_app, v_branch
    from public.retailers r join public.retailer_first_branch b on b.retailer_id = r.id
   where r.owner_id = v_uid and b.status = 'awaiting_information';
  if v_app is null then raise exception 'nothing to respond to'; end if;
  update public.retailer_branches set status = 'pending' where id = v_branch;
  insert into public.application_events (kind, application_id, actor_id, event, body)
  values ('retailer', v_app, v_uid, 'info_received', v_resp);
end;
$$;
revoke execute on function public.respond_to_information_request(text) from public, anon;
grant execute on function public.respond_to_information_request(text) to authenticated;

-- The applicant's own application now also carries what staff asked for.
drop function public.my_manufacturer_application();
create function public.my_manufacturer_application()
returns table (company_name text, rc_number text, category text, city text, status text, review_note text, created_at timestamptz, info_request text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.company_name, a.rc_number, a.category, a.city, a.status, a.review_note, a.created_at, a.info_request
    from public.manufacturer_applications a
   where a.user_id = auth.uid();
$$;
revoke execute on function public.my_manufacturer_application() from public, anon;
grant execute on function public.my_manufacturer_application() to authenticated;
