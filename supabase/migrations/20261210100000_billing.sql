-- SKANPROOV: Payment & Invoices (Super Admin console).
-- Manufacturers are invoiced for their plan. Staff create invoices and record bank transfers.
-- There is no payment gateway yet, so "failed" and "under review" exist for when one is connected.
-- Nothing is e-mailed: sending an invoice or a reminder is recorded on the invoice.
-- Money is in naira. Every table is closed to the API; Super Admins read and change them through the functions below.

-- ---------------------------------------------------------------- plans

create table public.billing_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 40),
  monthly_price numeric(12, 2) not null check (monthly_price >= 0),
  -- Naira charged for each code generated above the plan's allowance.
  overage_per_code numeric(8, 2) not null default 5 check (overage_per_code >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.billing_plans (name, monthly_price, overage_per_code, sort_order)
values ('Standard', 120000, 5, 1), ('Premium', 420000, 5, 2), ('Enterprise', 850000, 5, 3);

-- ---------------------------------------------------------------- invoices, payments, events

create sequence public.invoice_no_seq start 20001;
create sequence public.payment_no_seq start 88001;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no integer not null unique default nextval('public.invoice_no_seq'),
  manufacturer_id uuid not null references public.manufacturers (id) on delete restrict,
  business_name text not null,
  plan_name text not null,
  -- [{ "label": "Enterprise", "detail": null, "amount": 850000 }, ...]
  line_items jsonb not null,
  amount numeric(12, 2) not null check (amount > 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  -- "overdue" is not stored: a pending invoice past its due date is overdue.
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'under_review')),
  issued_on date not null default ((now() at time zone 'Africa/Lagos')::date),
  due_on date not null,
  grace_ends_on date not null,
  sent_at timestamptz,
  paid_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (due_on >= issued_on),
  check (grace_ends_on >= due_on),
  check (amount_paid <= amount)
);
create index invoices_manufacturer_idx on public.invoices (manufacturer_id);
create index invoices_status_due_idx on public.invoices (status, due_on);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_no integer not null unique default nextval('public.payment_no_seq'),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null default 'bank_transfer' check (method in ('bank_transfer', 'card')),
  status text not null default 'confirmed' check (status in ('confirmed', 'failed')),
  reference text check (reference is null or char_length(reference) <= 80),
  failure_reason text check (failure_reason is null or char_length(failure_reason) <= 300),
  received_on date not null default ((now() at time zone 'Africa/Lagos')::date),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);

create table public.invoice_events (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  event text not null check (event in ('issued', 'sent', 'reminder', 'payment')),
  body text not null check (char_length(body) <= 400),
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index invoice_events_invoice_idx on public.invoice_events (invoice_id, created_at);

alter table public.billing_plans enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.invoice_events enable row level security;
revoke all on public.billing_plans, public.invoices, public.payments, public.invoice_events from anon, authenticated;
revoke all on sequence public.invoice_no_seq, public.payment_no_seq from anon, authenticated;

-- ---------------------------------------------------------------- lookups for the screens

create function public.admin_billing_plans()
returns table (id uuid, name text, monthly_price numeric, overage_per_code numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query select p.id, p.name, p.monthly_price, p.overage_per_code from public.billing_plans p order by p.sort_order, p.name;
end;
$$;

create function public.admin_billing_manufacturers()
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query select m.id, m.name from public.manufacturers m order by m.name;
end;
$$;

-- ---------------------------------------------------------------- summary tiles

create function public.admin_billing_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_month date := date_trunc('month', now() at time zone 'Africa/Lagos')::date;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'overdue', (select count(*) from public.invoices where status = 'pending' and due_on < v_today),
    'overdue_amount', (select coalesce(sum(amount - amount_paid), 0) from public.invoices where status = 'pending' and due_on < v_today),
    'pending', (select count(*) from public.invoices where status = 'pending' and due_on >= v_today),
    'pending_amount', (select coalesce(sum(amount - amount_paid), 0) from public.invoices where status = 'pending' and due_on >= v_today),
    'failed', (select count(*) from public.invoices where status = 'failed'),
    'failed_this_month', (select count(*) from public.payments where status = 'failed' and received_on >= v_month),
    'paid', (select count(*) from public.invoices where status = 'paid'),
    'paid_this_month', (select count(*) from public.invoices where status = 'paid' and (paid_at at time zone 'Africa/Lagos')::date >= v_month),
    'revenue', (select coalesce(sum(amount), 0) from public.payments where status = 'confirmed'),
    'revenue_this_month', (select coalesce(sum(amount), 0) from public.payments where status = 'confirmed' and received_on >= v_month),
    'total', (select count(*) from public.invoices)
  );
end;
$$;

-- ---------------------------------------------------------------- the list

-- p_status: overdue, pending, failed, under_review, paid. p_period: 30d, 90d, year; anything else is all time.
create function public.admin_list_invoices(p_status text, p_plan text, p_period text, p_limit integer, p_offset integer)
returns table (
  id uuid,
  invoice_no integer,
  business_name text,
  plan_name text,
  amount numeric,
  amount_paid numeric,
  issued_on date,
  due_on date,
  status text,
  total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_from date := case coalesce(p_period, '')
                   when '30d' then v_today - 30
                   when '90d' then v_today - 90
                   when 'year' then date_trunc('year', v_today::timestamp)::date
                   else null end;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  return query
  select x.id, x.invoice_no, x.business_name, x.plan_name, x.amount, x.amount_paid, x.issued_on, x.due_on, x.effective, count(*) over ()
    from (
      select i.id, i.invoice_no, i.business_name, i.plan_name, i.amount, i.amount_paid, i.issued_on, i.due_on,
             case when i.status = 'pending' and i.due_on < v_today then 'overdue' else i.status end as effective
        from public.invoices i
    ) x
   where (nullif(p_status, '') is null or x.effective = p_status)
     and (nullif(p_plan, '') is null or x.plan_name = p_plan)
     and (v_from is null or x.issued_on >= v_from)
   order by case x.effective when 'overdue' then 0 when 'failed' then 1 when 'pending' then 2 when 'under_review' then 3 else 4 end,
            x.due_on, x.invoice_no
   limit greatest(least(coalesce(p_limit, 8), 50), 1)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- ---------------------------------------------------------------- one invoice

create function public.admin_invoice_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  i public.invoices;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select * into i from public.invoices where id = p_id;
  if not found then return null; end if;
  return jsonb_build_object(
    'id', i.id,
    'invoice_no', i.invoice_no,
    'manufacturer_id', i.manufacturer_id,
    'business_name', i.business_name,
    'plan_name', i.plan_name,
    'line_items', i.line_items,
    'amount', i.amount,
    'amount_paid', i.amount_paid,
    'status', case when i.status = 'pending' and i.due_on < v_today then 'overdue' else i.status end,
    'issued_on', i.issued_on,
    'due_on', i.due_on,
    'grace_ends_on', i.grace_ends_on,
    'sent_at', i.sent_at,
    'paid_at', i.paid_at,
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'payment_no', p.payment_no, 'amount', p.amount, 'method', p.method, 'status', p.status,
               'reference', p.reference, 'failure_reason', p.failure_reason, 'received_on', p.received_on, 'created_at', p.created_at)
             order by p.created_at desc)
        from public.payments p where p.invoice_id = i.id), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('event', e.event, 'body', e.body, 'at', e.created_at, 'actor', a.full_name)
             order by e.created_at desc)
        from public.invoice_events e left join public.profiles a on a.id = e.actor_id
       where e.invoice_id = i.id), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------- changes

-- A new invoice for a manufacturer: the plan, plus overage for codes above the plan's allowance.
create function public.admin_create_invoice(p_manufacturer uuid, p_plan uuid, p_extra_codes integer, p_due_on date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_name text;
  v_plan public.billing_plans;
  v_extra integer := greatest(coalesce(p_extra_codes, 0), 0);
  v_items jsonb;
  v_amount numeric;
  v_id uuid;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select m.name into v_name from public.manufacturers m where m.id = p_manufacturer;
  if v_name is null then raise exception 'unknown manufacturer'; end if;
  select * into v_plan from public.billing_plans where id = p_plan;
  if not found then raise exception 'unknown plan'; end if;
  if v_extra > 10000000 then raise exception 'too many codes'; end if;
  if p_due_on is null or p_due_on < v_today or p_due_on > v_today + 120 then raise exception 'invalid due date'; end if;

  v_items := jsonb_build_array(jsonb_build_object('label', v_plan.name, 'detail', null, 'amount', v_plan.monthly_price));
  v_amount := v_plan.monthly_price;
  if v_extra > 0 and v_plan.overage_per_code > 0 then
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'label', 'Overage charges', 'detail', to_char(v_extra, 'FM999,999,999') || ' codes above plan', 'amount', v_extra * v_plan.overage_per_code));
    v_amount := v_amount + v_extra * v_plan.overage_per_code;
  end if;
  if v_amount <= 0 then raise exception 'nothing to invoice'; end if;

  insert into public.invoices (manufacturer_id, business_name, plan_name, line_items, amount, due_on, grace_ends_on, created_by)
  values (p_manufacturer, v_name, v_plan.name, v_items, v_amount, p_due_on, p_due_on + 14, auth.uid())
  returning id into v_id;
  insert into public.invoice_events (invoice_id, event, body, actor_id) values (v_id, 'issued', 'Invoice created.', auth.uid());
  return v_id;
end;
$$;

-- Staff record that a bank transfer arrived. A part payment keeps the invoice open.
create function public.admin_record_transfer(p_id uuid, p_amount numeric, p_reference text, p_received_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  i public.invoices;
  v_ref text := nullif(btrim(coalesce(p_reference, '')), '');
  v_paid numeric;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select * into i from public.invoices where id = p_id for update;
  if not found then raise exception 'unknown invoice'; end if;
  if i.status = 'paid' then raise exception 'already paid'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid amount'; end if;
  if p_amount > i.amount - i.amount_paid then raise exception 'more than the balance'; end if;
  if p_received_on is null or p_received_on > v_today or p_received_on < v_today - 365 then raise exception 'invalid date'; end if;
  if v_ref is not null and char_length(v_ref) > 80 then raise exception 'reference too long'; end if;

  insert into public.payments (invoice_id, amount, method, status, reference, received_on, recorded_by)
  values (i.id, p_amount, 'bank_transfer', 'confirmed', v_ref, p_received_on, auth.uid());

  v_paid := i.amount_paid + p_amount;
  update public.invoices
     set amount_paid = v_paid,
         status = case when v_paid >= amount then 'paid' else 'pending' end,
         paid_at = case when v_paid >= amount then now() else null end
   where id = i.id;

  insert into public.invoice_events (invoice_id, event, body, actor_id)
  values (i.id, 'payment',
          'Transfer of NGN ' || to_char(p_amount, 'FM999,999,999,990') || ' recorded'
            || coalesce('. Reference ' || v_ref, '') || case when v_paid >= i.amount then '. Invoice paid in full.' else '. Part payment.' end,
          auth.uid());
end;
$$;

-- Records that staff sent the invoice to the customer. Nothing is e-mailed from here yet.
create function public.admin_send_invoice(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  perform 1 from public.invoices where id = p_id for update;
  if not found then raise exception 'unknown invoice'; end if;
  update public.invoices set sent_at = coalesce(sent_at, now()) where id = p_id;
  insert into public.invoice_events (invoice_id, event, body, actor_id) values (p_id, 'sent', 'Invoice sent to the customer.', auth.uid());
end;
$$;

-- Records a payment reminder and returns which attempt it was. Nothing is e-mailed from here yet.
create function public.admin_send_reminder(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_attempt integer;
begin
  if not public.is_super_admin() then raise exception 'not allowed'; end if;
  select status into v_status from public.invoices where id = p_id for update;
  if v_status is null then raise exception 'unknown invoice'; end if;
  if v_status = 'paid' then raise exception 'already paid'; end if;
  select count(*) + 1 into v_attempt from public.invoice_events where invoice_id = p_id and event = 'reminder';
  insert into public.invoice_events (invoice_id, event, body, actor_id)
  values (p_id, 'reminder', 'Reminder recorded. Attempt ' || v_attempt || '.', auth.uid());
  return v_attempt;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_billing_plans()', 'admin_billing_manufacturers()', 'admin_billing_summary()',
    'admin_list_invoices(text, text, text, integer, integer)', 'admin_invoice_detail(uuid)',
    'admin_create_invoice(uuid, uuid, integer, date)', 'admin_record_transfer(uuid, numeric, text, date)',
    'admin_send_invoice(uuid)', 'admin_send_reminder(uuid)']
  loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
