-- SKANPROOV: Super Admin Staff & Permissions.
--
-- Until now every Super Admin account could do everything. This adds staff roles, invitations,
-- suspending and removing staff, and the "second Super Admin approves" rule for role changes.
--
--   Super Admin         everything, including Staff & Permissions and Settings
--   Fraud Analyst       Overview, Fraud
--   Onboarding Officer  Overview, Applications
--   Finance Officer     Overview, Payment & Invoices
--   Support Officer     Overview, Applications and Fraud (read and assist)
--
-- The role decides which screens open (checked in the web app). The database blocks suspended
-- staff everywhere and limits Staff & Permissions and Settings to Super Admins.
-- Nothing is e-mailed (D35): an invited person signs up or signs in with the invited e-mail and
-- opens the console, and the invitation is claimed then.

-- ---------------------------------------------------------------- tables
create table public.staff_members (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null check (role in ('super_admin', 'fraud_analyst', 'onboarding_officer', 'finance_officer', 'support_officer')),
  department text check (department is null or char_length(department) <= 80),
  status text not null default 'active' check (status in ('active', 'suspended')),
  added_at timestamptz not null default now(),
  suspended_at timestamptz,
  suspended_reason text check (suspended_reason is null or char_length(suspended_reason) <= 400)
);

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  full_name text not null check (char_length(full_name) between 2 and 80),
  department text check (department is null or char_length(department) <= 80),
  role text not null check (role in ('fraud_analyst', 'onboarding_officer', 'finance_officer', 'support_officer')),
  invited_by uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index staff_invitations_one_pending on public.staff_invitations (email) where status = 'pending';

-- Changes that need a second Super Admin: role changes here, fraud thresholds in Settings.
create table public.admin_change_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('role_change', 'fraud_thresholds')),
  target_user uuid references auth.users (id) on delete cascade,
  payload jsonb not null,
  reason text check (reason is null or char_length(reason) <= 400),
  requested_by uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  decided_by uuid references auth.users (id) on delete set null,
  decision_note text check (decision_note is null or char_length(decision_note) <= 400),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index admin_change_requests_pending on public.admin_change_requests (created_at desc) where status = 'pending';
create unique index admin_change_requests_one_role_change on public.admin_change_requests (target_user) where status = 'pending' and kind = 'role_change';

create table public.staff_events (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid,
  actor_id uuid references auth.users (id) on delete set null,
  event text not null,
  body text not null check (char_length(body) <= 400),
  created_at timestamptz not null default now()
);
create index staff_events_subject_idx on public.staff_events (subject_id, created_at desc);

revoke all on public.staff_members, public.staff_invitations, public.admin_change_requests, public.staff_events from anon, authenticated;
alter table public.staff_members enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.admin_change_requests enable row level security;
alter table public.staff_events enable row level security;

-- Every Super Admin account that exists today becomes a Super Admin staff member.
insert into public.staff_members (user_id, role)
select id, 'super_admin' from public.profiles where account_type = 'super_admin'
on conflict do nothing;

-- ---------------------------------------------------------------- who is allowed
-- Console staff: a Super Admin account that is not suspended. Replaces the earlier definition
-- (same name, so every policy and function keeps working) so a suspended person is locked out at once.
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_type = 'super_admin'
      and not exists (select 1 from public.staff_members s where s.user_id = p.id and s.status = 'suspended')
  );
$$;

-- A person's role. A Super Admin account with no staff row (set by hand in SQL) counts as Super Admin.
create function public.staff_role_of(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select s.role from public.staff_members s where s.user_id = p_user), 'super_admin')
  where exists (select 1 from public.profiles p where p.id = p_user and p.account_type = 'super_admin');
$$;
revoke execute on function public.staff_role_of(uuid) from public, anon, authenticated;

-- True for an active staff member whose role is Super Admin.
create function public.is_top_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_super_admin() and public.staff_role_of(auth.uid()) = 'super_admin';
$$;
revoke execute on function public.is_top_admin() from public, anon;
grant execute on function public.is_top_admin() to authenticated;

-- The signed-in staff member's role, for the web app (null when not active staff).
create function public.my_staff_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_super_admin() then public.staff_role_of(auth.uid()) end;
$$;
revoke execute on function public.my_staff_role() from public, anon;
grant execute on function public.my_staff_role() to authenticated;

-- Active Super Admins (used to protect the last one).
create function public.active_top_admins()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.profiles p
  where p.account_type = 'super_admin' and public.staff_role_of(p.id) = 'super_admin'
    and not exists (select 1 from public.staff_members s where s.user_id = p.id and s.status = 'suspended');
$$;
revoke execute on function public.active_top_admins() from public, anon, authenticated;

-- The pick-list for "assign to" now leaves out suspended staff (same columns as before).
create or replace function public.admin_staff()
returns table (id uuid, full_name text, open_cases bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select p.id, p.full_name,
         (select count(*) from public.fraud_cases f where f.analyst_id = p.id and f.status <> 'resolved')
    from public.profiles p
   where p.account_type = 'super_admin'
     and not exists (select 1 from public.staff_members s where s.user_id = p.id and s.status = 'suspended')
   order by p.full_name;
end;
$$;

-- ---------------------------------------------------------------- the list
create function public.admin_staff_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'active', (select count(*) from public.profiles p where p.account_type = 'super_admin'
                 and not exists (select 1 from public.staff_members s where s.user_id = p.id and s.status = 'suspended')),
    'pending_invitations', (select count(*) from public.staff_invitations where status = 'pending'),
    'suspended', (select count(*) from public.staff_members where status = 'suspended'),
    'permission_requests', (select count(*) from public.admin_change_requests where status = 'pending' and kind = 'role_change'),
    'top_admins', public.active_top_admins()
  );
end;
$$;
revoke execute on function public.admin_staff_summary() from public, anon;
grant execute on function public.admin_staff_summary() to authenticated;

-- Staff and open invitations in one list. Suspended people stay on it.
create function public.admin_list_staff(p_limit integer, p_offset integer)
returns table (
  kind text, id uuid, full_name text, email text, role text, status text,
  mfa boolean, last_login timestamptz, is_me boolean, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  return query
  with rows as (
    select 'member'::text as kind, p.id, coalesce(nullif(p.full_name, ''), u.email) as full_name, u.email::text as email,
           public.staff_role_of(p.id) as role,
           case when exists (select 1 from public.staff_members s where s.user_id = p.id and s.status = 'suspended') then 'suspended' else 'active' end as status,
           exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified') as mfa,
           u.last_sign_in_at as last_login, p.id = auth.uid() as is_me, 0 as sort
    from public.profiles p join auth.users u on u.id = p.id
    where p.account_type = 'super_admin'
    union all
    select 'invitation', i.id, i.full_name, i.email, i.role, 'pending_invitation', false, null::timestamptz, false, 1
    from public.staff_invitations i where i.status = 'pending'
  )
  select r.kind, r.id, r.full_name, r.email, r.role, r.status, r.mfa, r.last_login, r.is_me, count(*) over ()
  from rows r
  order by (case r.role when 'super_admin' then 0 else 1 end), r.sort, r.full_name
  limit greatest(least(p_limit, 50), 1) offset greatest(p_offset, 0);
end;
$$;
revoke execute on function public.admin_list_staff(integer, integer) from public, anon;
grant execute on function public.admin_list_staff(integer, integer) to authenticated;

-- ---------------------------------------------------------------- one person
create function public.admin_staff_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  select jsonb_build_object(
    'id', p.id,
    'full_name', coalesce(nullif(p.full_name, ''), u.email),
    'email', u.email,
    'role', public.staff_role_of(p.id),
    'department', s.department,
    'status', case when s.status = 'suspended' then 'suspended' else 'active' end,
    'suspended_reason', s.suspended_reason,
    'mfa', exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
    'added_at', coalesce(s.added_at, p.created_at),
    'last_login', u.last_sign_in_at,
    'is_me', p.id = auth.uid(),
    'pending_request', (select jsonb_build_object('id', r.id, 'role', r.payload ->> 'role', 'reason', r.reason,
                                                   'requested_by', r.requested_by, 'created_at', r.created_at)
                        from public.admin_change_requests r where r.target_user = p.id and r.kind = 'role_change' and r.status = 'pending'),
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'user_agent', x.user_agent, 'created_at', x.created_at, 'updated_at', x.updated_at)
                                          order by x.updated_at desc)
                          from auth.sessions x where x.user_id = p.id), '[]'::jsonb),
    'activity', coalesce((
      select jsonb_agg(a order by (a ->> 'at') desc) from (
        select jsonb_build_object('at', n.created_at, 'text', 'Added ' || n.kind || ' note to FC-' || lpad(c.case_no::text, 4, '0'), 'tone', 'grey') as a
          from public.fraud_case_notes n join public.fraud_cases c on c.id = n.case_id where n.author_id = p.id and n.kind <> 'system'
        union all
        select jsonb_build_object('at', n.created_at, 'text', n.body, 'tone', 'green')
          from public.fraud_case_notes n where n.author_id = p.id and n.kind = 'system'
        union all
        select jsonb_build_object('at', e.created_at, 'text', coalesce(e.body, initcap(replace(e.event, '_', ' '))), 'tone', 'amber')
          from public.application_events e where e.actor_id = p.id
        union all
        select jsonb_build_object('at', e.created_at, 'text', e.body, 'tone', 'blue')
          from public.invoice_events e where e.actor_id = p.id
        union all
        select jsonb_build_object('at', e.created_at, 'text', e.body, 'tone', 'grey')
          from public.staff_events e where e.subject_id = p.id or e.actor_id = p.id
        order by 1 desc limit 40
      ) q), '[]'::jsonb)
  ) into v
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.staff_members s on s.user_id = p.id
  where p.id = p_id and p.account_type = 'super_admin';
  return v;
end;
$$;
revoke execute on function public.admin_staff_detail(uuid) from public, anon;
grant execute on function public.admin_staff_detail(uuid) to authenticated;

-- ---------------------------------------------------------------- invitations
create function public.admin_invite_staff(p_name text, p_email text, p_department text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if char_length(v_name) < 2 then raise exception 'invalid name'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid email'; end if;
  if p_role not in ('fraud_analyst', 'onboarding_officer', 'finance_officer', 'support_officer') then raise exception 'invalid role'; end if;
  if exists (select 1 from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = v_email and p.account_type = 'super_admin') then
    raise exception 'already staff';
  end if;
  if exists (select 1 from auth.users u join public.profiles p on p.id = u.id where lower(u.email) = v_email and p.account_type in ('manufacturer', 'retailer')) then
    raise exception 'business account';
  end if;
  if exists (select 1 from public.staff_invitations where email = v_email and status = 'pending') then raise exception 'already invited'; end if;

  insert into public.staff_invitations (email, full_name, department, role, invited_by)
  values (v_email, v_name, nullif(btrim(coalesce(p_department, '')), ''), p_role, auth.uid())
  returning id into v_id;
  insert into public.staff_events (subject_id, actor_id, event, body) values (v_id, auth.uid(), 'invited', 'Invited ' || v_name || ' as ' || replace(p_role, '_', ' '));
  return v_id;
end;
$$;
revoke execute on function public.admin_invite_staff(text, text, text, text) from public, anon;
grant execute on function public.admin_invite_staff(text, text, text, text) to authenticated;

create function public.admin_cancel_invitation(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  update public.staff_invitations set status = 'cancelled', decided_at = now() where id = p_id and status = 'pending';
  if not found then raise exception 'unknown invitation'; end if;
  insert into public.staff_events (subject_id, actor_id, event, body) values (p_id, auth.uid(), 'invitation_cancelled', 'Cancelled an invitation');
end;
$$;
revoke execute on function public.admin_cancel_invitation(uuid) from public, anon;
grant execute on function public.admin_cancel_invitation(uuid) to authenticated;

-- Called when someone opens the console without being staff: if a confirmed e-mail matches an open
-- invitation, they become staff. Only plain (consumer) accounts can be claimed.
create function public.claim_staff_invitation()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_type text;
  v_inv public.staff_invitations;
begin
  if v_uid is null then return false; end if;
  select lower(email), email_confirmed_at into v_email, v_confirmed from auth.users where id = v_uid;
  select account_type into v_type from public.profiles where id = v_uid;
  if v_confirmed is null or v_type is distinct from 'consumer' then return false; end if;
  select * into v_inv from public.staff_invitations where email = v_email and status = 'pending' order by created_at desc limit 1;
  if not found then return false; end if;

  update public.profiles set account_type = 'super_admin' where id = v_uid;
  insert into public.staff_members (user_id, role, department) values (v_uid, v_inv.role, v_inv.department)
  on conflict (user_id) do update set role = excluded.role, department = excluded.department, status = 'active', suspended_at = null, suspended_reason = null;
  update public.staff_invitations set status = 'accepted', decided_at = now() where id = v_inv.id;
  insert into public.staff_events (subject_id, actor_id, event, body) values (v_uid, v_uid, 'joined', 'Joined as ' || replace(v_inv.role, '_', ' '));
  return true;
end;
$$;
revoke execute on function public.claim_staff_invitation() from public, anon;
grant execute on function public.claim_staff_invitation() to authenticated;

-- ---------------------------------------------------------------- suspend, reinstate, remove
create function public.admin_suspend_staff(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if p_id = auth.uid() then raise exception 'not yourself'; end if;
  select coalesce(nullif(full_name, ''), 'a staff member') into v_name from public.profiles where id = p_id and account_type = 'super_admin';
  if not found then raise exception 'unknown staff'; end if;
  if public.staff_role_of(p_id) = 'super_admin' and public.active_top_admins() <= 1
     and not exists (select 1 from public.staff_members s where s.user_id = p_id and s.status = 'suspended') then
    raise exception 'last super admin';
  end if;

  insert into public.staff_members (user_id, role) values (p_id, public.staff_role_of(p_id))
  on conflict (user_id) do nothing;
  update public.staff_members set status = 'suspended', suspended_at = now(), suspended_reason = nullif(btrim(coalesce(p_reason, '')), '') where user_id = p_id;
  delete from auth.sessions where user_id = p_id;
  insert into public.staff_events (subject_id, actor_id, event, body) values (p_id, auth.uid(), 'suspended', 'Suspended ' || v_name);
end;
$$;
revoke execute on function public.admin_suspend_staff(uuid, text) from public, anon;
grant execute on function public.admin_suspend_staff(uuid, text) to authenticated;

create function public.admin_reinstate_staff(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  update public.staff_members set status = 'active', suspended_at = null, suspended_reason = null where user_id = p_id and status = 'suspended';
  if not found then raise exception 'unknown staff'; end if;
  insert into public.staff_events (subject_id, actor_id, event, body) values (p_id, auth.uid(), 'reinstated', 'Reinstated an account');
end;
$$;
revoke execute on function public.admin_reinstate_staff(uuid) from public, anon;
grant execute on function public.admin_reinstate_staff(uuid) to authenticated;

-- Removing access turns the account back into a plain consumer account. Nothing else is deleted:
-- notes and decisions they made stay on the records.
create function public.admin_remove_staff(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if p_id = auth.uid() then raise exception 'not yourself'; end if;
  select coalesce(nullif(full_name, ''), 'a staff member') into v_name from public.profiles where id = p_id and account_type = 'super_admin';
  if not found then raise exception 'unknown staff'; end if;
  if public.staff_role_of(p_id) = 'super_admin' and public.active_top_admins() <= 1
     and not exists (select 1 from public.staff_members s where s.user_id = p_id and s.status = 'suspended') then
    raise exception 'last super admin';
  end if;

  update public.profiles set account_type = 'consumer' where id = p_id;
  delete from public.staff_members where user_id = p_id;
  update public.admin_change_requests set status = 'declined', decided_at = now(), decision_note = 'Staff access was removed' where target_user = p_id and status = 'pending';
  delete from auth.sessions where user_id = p_id;
  insert into public.staff_events (subject_id, actor_id, event, body) values (p_id, auth.uid(), 'removed', 'Removed staff access for ' || v_name);
end;
$$;
revoke execute on function public.admin_remove_staff(uuid) from public, anon;
grant execute on function public.admin_remove_staff(uuid) to authenticated;

create function public.admin_revoke_session(p_user uuid, p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  delete from auth.sessions where id = p_session and user_id = p_user;
  if not found then raise exception 'unknown session'; end if;
  insert into public.staff_events (subject_id, actor_id, event, body) values (p_user, auth.uid(), 'session_revoked', 'Signed a device out');
end;
$$;
revoke execute on function public.admin_revoke_session(uuid, uuid) from public, anon;
grant execute on function public.admin_revoke_session(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- role changes need a second Super Admin
create function public.admin_request_role_change(p_id uuid, p_role text, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current text;
  v_id uuid;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if p_role not in ('super_admin', 'fraud_analyst', 'onboarding_officer', 'finance_officer', 'support_officer') then raise exception 'invalid role'; end if;
  if not exists (select 1 from public.profiles where id = p_id and account_type = 'super_admin') then raise exception 'unknown staff'; end if;
  v_current := public.staff_role_of(p_id);
  if v_current = p_role then raise exception 'same role'; end if;
  if v_current = 'super_admin' and public.active_top_admins() <= 1
     and not exists (select 1 from public.staff_members s where s.user_id = p_id and s.status = 'suspended') then
    raise exception 'last super admin';
  end if;
  if exists (select 1 from public.admin_change_requests where target_user = p_id and kind = 'role_change' and status = 'pending') then raise exception 'already requested'; end if;

  insert into public.admin_change_requests (kind, target_user, payload, reason, requested_by)
  values ('role_change', p_id, jsonb_build_object('role', p_role, 'from', v_current), nullif(btrim(coalesce(p_reason, '')), ''), auth.uid())
  returning id into v_id;
  insert into public.staff_events (subject_id, actor_id, event, body)
  values (p_id, auth.uid(), 'role_requested', 'Asked to change the role from ' || replace(v_current, '_', ' ') || ' to ' || replace(p_role, '_', ' '));
  return v_id;
end;
$$;
revoke execute on function public.admin_request_role_change(uuid, text, text) from public, anon;
grant execute on function public.admin_request_role_change(uuid, text, text) to authenticated;

create function public.admin_list_change_requests()
returns table (id uuid, kind text, target_user uuid, target_name text, payload jsonb, reason text, requested_by uuid, requested_by_name text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  return query
    select r.id, r.kind, r.target_user, coalesce(nullif(t.full_name, ''), 'Staff member'), r.payload, r.reason, r.requested_by,
           coalesce(nullif(b.full_name, ''), 'A Super Admin'), r.created_at
    from public.admin_change_requests r
    left join public.profiles t on t.id = r.target_user
    left join public.profiles b on b.id = r.requested_by
    where r.status = 'pending'
    order by r.created_at;
end;
$$;
revoke execute on function public.admin_list_change_requests() from public, anon;
grant execute on function public.admin_list_change_requests() to authenticated;

-- Approve applies the change; decline leaves things as they were. The person who asked can never decide.
create function public.admin_decide_change_request(p_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.admin_change_requests;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  select * into r from public.admin_change_requests where id = p_id and status = 'pending' for update;
  if not found then raise exception 'unknown request'; end if;
  if r.requested_by = auth.uid() then raise exception 'own request'; end if;

  if p_approve then
    if r.kind = 'role_change' then
      if not exists (select 1 from public.profiles where id = r.target_user and account_type = 'super_admin') then raise exception 'unknown staff'; end if;
      if public.staff_role_of(r.target_user) = 'super_admin' and (r.payload ->> 'role') <> 'super_admin' and public.active_top_admins() <= 1
         and not exists (select 1 from public.staff_members s where s.user_id = r.target_user and s.status = 'suspended') then
        raise exception 'last super admin';
      end if;
      insert into public.staff_members (user_id, role) values (r.target_user, r.payload ->> 'role')
      on conflict (user_id) do update set role = excluded.role;
      insert into public.staff_events (subject_id, actor_id, event, body)
      values (r.target_user, auth.uid(), 'role_changed', 'Role changed to ' || replace(r.payload ->> 'role', '_', ' '));
    elsif r.kind = 'fraud_thresholds' then
      perform public.apply_fraud_thresholds(r.payload);
    end if;
  end if;

  update public.admin_change_requests
     set status = case when p_approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now(),
         decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_id;
end;
$$;
revoke execute on function public.admin_decide_change_request(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_change_request(uuid, boolean, text) to authenticated;

-- ================================================================ Settings
-- One row per setting. Only Super Admins read or change them (reads go through the functions below).
create table public.platform_settings (
  key text primary key,
  int_value integer not null,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
revoke all on public.platform_settings from anon, authenticated;
alter table public.platform_settings enable row level security;

insert into public.platform_settings (key, int_value) values
  ('application_review_days', 5),
  ('reminder_interval_days', 7),
  ('max_reminders', 3),
  ('grace_days', 14),
  ('fraud_duplicate_scans', 3),
  ('fraud_duplicate_hours', 24),
  ('fraud_locations', 3),
  ('fraud_expired_scans', 6);

create function public.setting_int(p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select int_value from public.platform_settings where key = p_key;
$$;
revoke execute on function public.setting_int(text) from public, anon, authenticated;

-- Each person's own notification choices (Settings, "Your own account").
create table public.staff_notification_prefs (
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null check (topic in ('fraud_alerts', 'new_applications', 'application_updates', 'payment_alerts', 'manufacturer_responses', 'permission_requests', 'security_alerts')),
  enabled boolean not null default true,
  primary key (user_id, topic)
);
revoke all on public.staff_notification_prefs from anon, authenticated;
alter table public.staff_notification_prefs enable row level security;

create function public.admin_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'values', (select jsonb_object_agg(key, int_value) from public.platform_settings),
    'pending_fraud_request', (select jsonb_build_object('id', r.id, 'payload', r.payload, 'requested_by', r.requested_by, 'created_at', r.created_at)
                              from public.admin_change_requests r where r.kind = 'fraud_thresholds' and r.status = 'pending' order by r.created_at desc limit 1)
  );
end;
$$;
revoke execute on function public.admin_settings() from public, anon;
grant execute on function public.admin_settings() to authenticated;

-- Maximum reminders and the grace period change straight away (Super Admin only, logged). The review
-- target and the reminder interval are stored but nothing reads them yet (D43), so they are not editable.
create function public.admin_update_settings(p_max_reminders integer, p_grace_days integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if p_max_reminders not between 1 and 20 or p_grace_days not between 0 and 90 then raise exception 'out of range'; end if;
  update public.platform_settings set updated_by = auth.uid(), updated_at = now(),
    int_value = case key when 'max_reminders' then p_max_reminders else p_grace_days end
  where key in ('max_reminders', 'grace_days');
  insert into public.staff_events (subject_id, actor_id, event, body)
  values (null, auth.uid(), 'settings_changed', 'Changed settings: at most ' || p_max_reminders || ' reminders per invoice, grace period ' || p_grace_days || ' days');
end;
$$;
revoke execute on function public.admin_update_settings(integer, integer) from public, anon;
grant execute on function public.admin_update_settings(integer, integer) to authenticated;

-- Fraud thresholds change only after a second Super Admin approves (admin_decide_change_request).
create function public.admin_propose_fraud_thresholds(p_scans integer, p_hours integer, p_locations integer, p_expired integer, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_top_admin() then raise exception 'not allowed'; end if;
  if p_scans not between 2 and 50 or p_hours not between 1 and 168 or p_locations not between 2 and 20 or p_expired not between 1 and 50 then raise exception 'out of range'; end if;
  if exists (select 1 from public.admin_change_requests where kind = 'fraud_thresholds' and status = 'pending') then raise exception 'already requested'; end if;
  insert into public.admin_change_requests (kind, payload, reason, requested_by)
  values ('fraud_thresholds', jsonb_build_object('fraud_duplicate_scans', p_scans, 'fraud_duplicate_hours', p_hours, 'fraud_locations', p_locations, 'fraud_expired_scans', p_expired),
          nullif(btrim(coalesce(p_reason, '')), ''), auth.uid())
  returning id into v_id;
  insert into public.staff_events (subject_id, actor_id, event, body) values (null, auth.uid(), 'thresholds_proposed', 'Proposed new fraud detection thresholds');
  return v_id;
end;
$$;
revoke execute on function public.admin_propose_fraud_thresholds(integer, integer, integer, integer, text) from public, anon;
grant execute on function public.admin_propose_fraud_thresholds(integer, integer, integer, integer, text) to authenticated;

create function public.apply_fraud_thresholds(p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
begin
  foreach k in array array['fraud_duplicate_scans', 'fraud_duplicate_hours', 'fraud_locations', 'fraud_expired_scans'] loop
    update public.platform_settings set int_value = (p ->> k)::integer, updated_by = auth.uid(), updated_at = now() where key = k;
  end loop;
  insert into public.staff_events (subject_id, actor_id, event, body) values (null, auth.uid(), 'thresholds_changed', 'Fraud detection thresholds changed');
end;
$$;
revoke execute on function public.apply_fraud_thresholds(jsonb) from public, anon, authenticated;

create function public.my_notification_prefs()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return coalesce((select jsonb_object_agg(topic, enabled) from public.staff_notification_prefs where user_id = auth.uid()), '{}'::jsonb);
end;
$$;
revoke execute on function public.my_notification_prefs() from public, anon;
grant execute on function public.my_notification_prefs() to authenticated;

create function public.set_notification_pref(p_topic text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  insert into public.staff_notification_prefs (user_id, topic, enabled) values (auth.uid(), p_topic, p_enabled)
  on conflict (user_id, topic) do update set enabled = excluded.enabled;
end;
$$;
revoke execute on function public.set_notification_pref(text, boolean) from public, anon;
grant execute on function public.set_notification_pref(text, boolean) to authenticated;

-- ---------------------------------------------------------------- settings that already change behaviour
-- Invoices take their grace period from Settings, and reminders stop at the maximum.
-- The two billing functions are rewritten in place; the migration stops if the text is not found.
do $$
declare
  def text;
  changed text;
begin
  select pg_get_functiondef('public.admin_create_invoice(uuid, uuid, integer, date)'::regprocedure) into def;
  if position('setting_int(''grace_days'')' in def) = 0 then
    changed := replace(def, 'p_due_on + 14', 'p_due_on + public.setting_int(''grace_days'')');
    if changed = def then raise exception 'admin_create_invoice: grace period text not found'; end if;
    execute changed;
  end if;

  select pg_get_functiondef('public.admin_send_reminder(uuid)'::regprocedure) into def;
  if position('setting_int(''max_reminders'')' in def) = 0 then
    changed := replace(def,
      'select count(*) + 1 into v_attempt from public.invoice_events where invoice_id = p_id and event = ''reminder'';',
      'select count(*) + 1 into v_attempt from public.invoice_events where invoice_id = p_id and event = ''reminder'';' || chr(10) ||
      '  if v_attempt > public.setting_int(''max_reminders'') then raise exception ''too many reminders''; end if;');
    if changed = def then raise exception 'admin_send_reminder: reminder text not found'; end if;
    execute changed;
  end if;
end;
$$;
