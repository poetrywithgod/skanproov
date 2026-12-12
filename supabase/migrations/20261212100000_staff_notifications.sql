-- SKANPROOV: Super Admin Notifications (the bell and the Notification tab).
--
-- Every notification is written for each staff member who should see it, so "read" is personal.
-- Who should see it follows two rules: the person's role must include the screen the news is about
-- (the same role-to-screen list as the web app, see staff_role_can below), and they must not have
-- switched that topic off in Settings (staff_notification_prefs).
--
-- Triggers write them when things happen, so a notification and its event always go together and a
-- failing notification can never block the event (every trigger swallows its own errors):
--   fraud_alerts          a case opens, becomes Critical or is assigned to you
--   new_applications      a manufacturer or retailer applies
--   application_updates   an applicant answers a request for information, resubmits, or an
--                         application is assigned to you
--   payment_alerts        a payment is recorded
--   permission_requests   a role or threshold change needs your approval, or yours was decided
--   security_alerts       staff are suspended, reinstated, removed or join; a device is signed out;
--                         a role or settings change is made
-- Overdue fraud cases, overdue invoices and applications waiting past the target have no event to
-- hang on, so refresh_staff_alerts() adds them when the bell is read (at most every 10 minutes).
-- "manufacturer_responses" has no source yet: escalations are not sent to the manufacturer (D30).
-- Nothing is e-mailed (D35).

-- ---------------------------------------------------------------- role to screen (keep in step with apps/web/src/lib/admin/access.ts)
create function public.staff_role_can(p_role text, p_area text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_role
    when 'super_admin' then true
    when 'fraud_analyst' then p_area in ('overview', 'fraud')
    when 'onboarding_officer' then p_area in ('overview', 'applications')
    when 'finance_officer' then p_area in ('overview', 'payments')
    when 'support_officer' then p_area in ('overview', 'fraud', 'applications')
    else false
  end;
$$;
revoke execute on function public.staff_role_can(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- the table
create table public.staff_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null check (topic in ('fraud_alerts', 'new_applications', 'application_updates', 'payment_alerts', 'manufacturer_responses', 'permission_requests', 'security_alerts')),
  title text not null check (char_length(title) between 1 and 160),
  body text not null check (char_length(body) between 1 and 500),
  ref_label text check (ref_label is null or char_length(ref_label) between 1 and 80),
  link text check (link is null or (link like '/admin/%' and char_length(link) <= 200)),
  link_label text check (link_label is null or char_length(link_label) between 1 and 40),
  dedupe_key text check (dedupe_key is null or char_length(dedupe_key) <= 120),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index staff_notifications_user_idx on public.staff_notifications (user_id, created_at desc);
create index staff_notifications_unread_idx on public.staff_notifications (user_id) where read_at is null;
create unique index staff_notifications_dedupe on public.staff_notifications (user_id, dedupe_key) where dedupe_key is not null;

revoke all on public.staff_notifications from anon, authenticated;
alter table public.staff_notifications enable row level security;

-- When the lazy alerts last ran (one row).
create table public.staff_alert_runs (
  only_row boolean primary key default true check (only_row),
  ran_at timestamptz not null default now()
);
revoke all on public.staff_alert_runs from anon, authenticated;
alter table public.staff_alert_runs enable row level security;

-- ---------------------------------------------------------------- writing one
-- p_area picks who may see it by role; p_user narrows it to one person; p_exclude leaves out the person who acted.
create function public.notify_staff(
  p_topic text, p_area text, p_title text, p_body text,
  p_ref text default null, p_link text default null, p_link_label text default null,
  p_exclude uuid default null, p_user uuid default null, p_dedupe text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.staff_notifications (user_id, topic, title, body, ref_label, link, link_label, dedupe_key)
  select p.id, p_topic, p_title, left(p_body, 500), p_ref, p_link, p_link_label, p_dedupe
    from public.profiles p
    left join public.staff_members s on s.user_id = p.id
   where p.account_type = 'super_admin'
     and coalesce(s.status, 'active') = 'active'
     and public.staff_role_can(coalesce(s.role, 'super_admin'), p_area)
     and p.id is distinct from p_exclude
     and (p_user is null or p.id = p_user)
     and coalesce((select f.enabled from public.staff_notification_prefs f where f.user_id = p.id and f.topic = p_topic), true)
  on conflict do nothing;
$$;
revoke execute on function public.notify_staff(text, text, text, text, text, text, text, uuid, uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- fraud cases
create function public.trg_notify_fraud_case()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := 'FC-' || lpad(new.case_no::text, 4, '0');
begin
  begin
    if tg_op = 'INSERT' then
      perform public.notify_staff('fraud_alerts', 'fraud', 'New fraud case ' || v_code,
        new.product_name || ' by ' || new.manufacturer_name || ', batch ' || new.batch_number || '. Severity: ' || new.severity || '.',
        v_code, '/admin/fraud/' || new.id, 'Open case', auth.uid());
    else
      if new.severity = 'critical' and old.severity is distinct from 'critical' then
        perform public.notify_staff('fraud_alerts', 'fraud', 'Case ' || v_code || ' is now Critical',
          new.product_name || ', batch ' || new.batch_number || '. Response needed within 24 hours.',
          v_code, '/admin/fraud/' || new.id, 'Open case', auth.uid());
      end if;
      if new.analyst_id is not null and new.analyst_id is distinct from old.analyst_id then
        perform public.notify_staff('fraud_alerts', 'fraud', 'Case ' || v_code || ' was assigned to you',
          new.product_name || ', batch ' || new.batch_number || '. Severity: ' || new.severity || '.',
          v_code, '/admin/fraud/' || new.id, 'Open case', auth.uid(), new.analyst_id);
      end if;
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_fraud_case() from public, anon, authenticated;
create trigger notify_fraud_case after insert or update of severity, analyst_id on public.fraud_cases
  for each row execute function public.trg_notify_fraud_case();

-- ---------------------------------------------------------------- applications
create function public.trg_notify_manufacturer_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    if tg_op = 'INSERT' then
      perform public.notify_staff('new_applications', 'applications', 'New manufacturer application',
        new.company_name || ' in ' || new.city || ' applied.', 'AP-' || new.app_no, '/admin/applications/manufacturer/' || new.id, 'Review', auth.uid());
    elsif new.status = 'pending' and old.status = 'rejected' then
      perform public.notify_staff('application_updates', 'applications', 'Application sent again',
        new.company_name || ' applied again after a rejection.', 'AP-' || new.app_no, '/admin/applications/manufacturer/' || new.id, 'Review', auth.uid());
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_manufacturer_application() from public, anon, authenticated;
create trigger notify_manufacturer_application after insert or update of status on public.manufacturer_applications
  for each row execute function public.trg_notify_manufacturer_application();

create function public.trg_notify_retailer_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform public.notify_staff('new_applications', 'applications', 'New retailer application',
      new.business_name || ' applied.', 'AP-' || new.app_no, '/admin/applications/retailer/' || new.id, 'Review', auth.uid());
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_retailer_application() from public, anon, authenticated;
create trigger notify_retailer_application after insert on public.retailers
  for each row execute function public.trg_notify_retailer_application();

create function public.trg_notify_application_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a record;
begin
  begin
    if new.event in ('info_received', 'assigned') then
      select b.name, b.app_no, b.reviewer_id into a from public.admin_applications_base() b where b.kind = new.kind and b.id = new.application_id;
      if found then
        if new.event = 'info_received' then
          perform public.notify_staff('application_updates', 'applications', 'Applicant replied',
            a.name || ' answered the request for information.', 'AP-' || a.app_no, '/admin/applications/' || new.kind || '/' || new.application_id, 'Review', auth.uid());
        elsif a.reviewer_id is not null then
          perform public.notify_staff('application_updates', 'applications', 'An application was assigned to you',
            a.name || ' is waiting for your review.', 'AP-' || a.app_no, '/admin/applications/' || new.kind || '/' || new.application_id, 'Review', auth.uid(), a.reviewer_id);
        end if;
      end if;
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_application_event() from public, anon, authenticated;
create trigger notify_application_event after insert on public.application_events
  for each row execute function public.trg_notify_application_event();

-- ---------------------------------------------------------------- payments
create function public.trg_notify_invoice_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  i record;
begin
  begin
    if new.event = 'payment' then
      select invoice_no, business_name, status into i from public.invoices where id = new.invoice_id;
      if found then
        perform public.notify_staff('payment_alerts', 'payments',
          case when i.status = 'paid' then 'Invoice paid in full' else 'Payment recorded' end,
          new.body || ' for ' || i.business_name || '.', 'INV-' || i.invoice_no, '/admin/payments/' || new.invoice_id, 'Open invoice', new.actor_id);
      end if;
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_invoice_event() from public, anon, authenticated;
create trigger notify_invoice_event after insert on public.invoice_events
  for each row execute function public.trg_notify_invoice_event();

-- ---------------------------------------------------------------- permission requests and staff security
create function public.trg_notify_change_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_what text;
begin
  begin
    if new.kind = 'role_change' then
      v_what := 'Role change for ' || coalesce((select nullif(full_name, '') from public.profiles where id = new.target_user), 'a staff member') || ' to ' || replace(new.payload ->> 'role', '_', ' ');
    else
      v_what := 'New fraud detection thresholds';
    end if;
    if tg_op = 'INSERT' then
      perform public.notify_staff('permission_requests', 'staff', 'Approval needed', v_what || '. A second Super Admin has to decide.', null, '/admin/staff?view=requests', 'Review request', new.requested_by);
    elsif old.status = 'pending' and new.status <> 'pending' and new.requested_by is not null then
      perform public.notify_staff('permission_requests', 'staff', 'Your request was ' || new.status, v_what || '.', null, '/admin/staff?view=requests', 'Open', null, new.requested_by);
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_change_request() from public, anon, authenticated;
create trigger notify_change_request after insert or update of status on public.admin_change_requests
  for each row execute function public.trg_notify_change_request();

create function public.trg_notify_staff_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
  v_link text;
begin
  begin
    v_title := case new.event
      when 'suspended' then 'Staff account suspended'
      when 'reinstated' then 'Staff account reinstated'
      when 'removed' then 'Staff access removed'
      when 'joined' then 'New staff member joined'
      when 'session_revoked' then 'A staff device was signed out'
      when 'role_changed' then 'A staff role was changed'
      when 'settings_changed' then 'Settings were changed'
      when 'thresholds_changed' then 'Fraud thresholds were changed'
    end;
    if v_title is not null then
      v_link := case when new.event in ('suspended', 'reinstated', 'joined', 'role_changed', 'session_revoked') and new.subject_id is not null
                     then '/admin/staff/' || new.subject_id else '/admin/settings' end;
      if new.event = 'removed' then v_link := '/admin/staff'; end if;
      perform public.notify_staff('security_alerts', 'staff', v_title, new.body || '.', null, v_link, 'Open', new.actor_id);
    end if;
  exception when others then
    raise warning 'staff notification failed: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke execute on function public.trg_notify_staff_event() from public, anon, authenticated;
create trigger notify_staff_event after insert on public.staff_events
  for each row execute function public.trg_notify_staff_event();

-- ---------------------------------------------------------------- alerts with no event to hang on
create function public.refresh_staff_alerts()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_days integer := coalesce(public.setting_int('application_review_days'), 5);
  v_today date := (now() at time zone 'Africa/Lagos')::date;
begin
  if exists (select 1 from public.staff_alert_runs where ran_at > now() - interval '10 minutes') then return; end if;
  insert into public.staff_alert_runs (only_row, ran_at) values (true, now())
  on conflict (only_row) do update set ran_at = now();

  for r in select id, case_no, product_name, batch_number, due_at from public.fraud_cases where status <> 'resolved' and due_at < now() loop
    perform public.notify_staff('fraud_alerts', 'fraud', 'Case FC-' || lpad(r.case_no::text, 4, '0') || ' is overdue',
      r.product_name || ', batch ' || r.batch_number || '. The response window has ended.', 'FC-' || lpad(r.case_no::text, 4, '0'),
      '/admin/fraud/' || r.id, 'Open case', null, null, 'fraud-overdue:' || r.id);
  end loop;

  for r in select id, invoice_no, business_name, due_on from public.invoices where status = 'pending' and due_on < v_today loop
    perform public.notify_staff('payment_alerts', 'payments', 'Invoice overdue',
      r.business_name || ' has not paid. It was due on ' || to_char(r.due_on, 'DD Mon') || '.', 'INV-' || r.invoice_no,
      '/admin/payments/' || r.id, 'Open invoice', null, null, 'invoice-overdue:' || r.id);
  end loop;

  for r in select kind, id, app_no, name from public.admin_applications_base() where status = 'pending' and submitted_at < now() - make_interval(days => v_days) loop
    perform public.notify_staff('application_updates', 'applications', 'Application waiting past the target',
      r.name || ' has waited more than ' || v_days || ' days.', 'AP-' || r.app_no,
      '/admin/applications/' || r.kind || '/' || r.id, 'Review', null, null, 'application-overdue:' || r.kind || r.id);
  end loop;

  -- Old notifications are tidied away after 90 days.
  delete from public.staff_notifications where created_at < now() - interval '90 days';
exception when others then
  raise warning 'staff alert refresh failed: %', sqlerrm;
end;
$$;
revoke execute on function public.refresh_staff_alerts() from public, anon, authenticated;

-- ---------------------------------------------------------------- reading and marking (your own only)
create function public.admin_notification_summary()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  perform public.refresh_staff_alerts();
  return (select count(*)::integer from public.staff_notifications where user_id = auth.uid() and read_at is null);
end;
$$;

create function public.admin_list_notifications()
returns table (id uuid, topic text, title text, body text, ref_label text, link text, link_label text, created_at timestamptz, read_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  perform public.refresh_staff_alerts();
  return query
    select n.id, n.topic, n.title, n.body, n.ref_label, n.link, n.link_label, n.created_at, n.read_at
      from public.staff_notifications n
     where n.user_id = auth.uid()
     order by n.created_at desc
     limit 200;
end;
$$;

create function public.admin_set_notification_read(p_id uuid, p_read boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  update public.staff_notifications set read_at = case when p_read then coalesce(read_at, now()) else null end
   where id = p_id and user_id = auth.uid();
end;
$$;

create function public.admin_mark_all_notifications_read()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  update public.staff_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
end;
$$;

revoke execute on function public.admin_notification_summary(), public.admin_list_notifications(),
  public.admin_set_notification_read(uuid, boolean), public.admin_mark_all_notifications_read() from public, anon;
grant execute on function public.admin_notification_summary(), public.admin_list_notifications(),
  public.admin_set_notification_read(uuid, boolean), public.admin_mark_all_notifications_read() to authenticated;
