-- Batch numbers are assigned by the system, not typed.
--
-- Format:  <company letters>-<year and month>-<counter>      e.g.  GTF-2612-0007
--   * company letters: up to three letters taken from the company name (Greenfield Test Foods Ltd -> GTF),
--     worked out once and then kept, so renaming the company never changes numbers already printed.
--   * year and month: when the batch was declared, in Nigerian time.
--   * counter: one counter per manufacturer that only goes up. The database hands out each value once, even
--     when two people declare a batch at the same moment, and a declaration that fails gives its number back.
--
-- Batches declared before this change keep the number they have. The number can no longer be typed or
-- changed by the browser: declare_batch ignores any batchNumber it is sent and puts its own in.

-- 1. The company letters.
alter table public.manufacturers
  add column code_prefix text check (code_prefix is null or code_prefix ~ '^[A-Z0-9]{2,4}$');

-- 2. The counters. Closed to the API; only the functions below touch them.
create table public.manufacturer_counters (
  manufacturer_id uuid not null references public.manufacturers (id) on delete cascade,
  kind text not null check (char_length(kind) between 1 and 30),
  last_value integer not null default 0 check (last_value >= 0),
  primary key (manufacturer_id, kind)
);
alter table public.manufacturer_counters enable row level security;
revoke all on public.manufacturer_counters from public, anon, authenticated;

-- 3. The next value of a counter. The row lock held by the upsert makes concurrent callers take turns.
create function public.next_manufacturer_number(p_manufacturer uuid, p_kind text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_value integer;
begin
  insert into public.manufacturer_counters as c (manufacturer_id, kind, last_value)
  values (p_manufacturer, p_kind, 1)
  on conflict (manufacturer_id, kind) do update set last_value = c.last_value + 1
  returning c.last_value into v_value;
  return v_value;
end;
$$;

revoke execute on function public.next_manufacturer_number(uuid, text) from public, anon, authenticated;

-- 4. The company letters, set the first time they are needed.
create function public.manufacturer_code_prefix(p_manufacturer uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_name text;
  v_words text[];
  v_candidate text;
begin
  select m.code_prefix, m.name into v_prefix, v_name
    from public.manufacturers m where m.id = p_manufacturer for update;
  if not found then raise exception 'no such manufacturer'; end if;
  if v_prefix is not null then return v_prefix; end if;

  -- The words of the name, without endings such as "Ltd" or "Nigeria".
  select coalesce(array_agg(t.w order by t.n), '{}') into v_words
    from regexp_split_to_table(upper(regexp_replace(v_name, '[^A-Za-z ]', ' ', 'g')), '\s+') with ordinality as t(w, n)
   where t.w <> '' and t.w not in ('LTD', 'LIMITED', 'PLC', 'INC', 'CO', 'COMPANY', 'NIGERIA', 'NIG', 'NG', 'THE', 'AND', 'OF', 'LLC');

  v_candidate := case
    when cardinality(v_words) >= 3 then left(v_words[1], 1) || left(v_words[2], 1) || left(v_words[3], 1)
    when cardinality(v_words) = 2 then left(v_words[1], 1) || left(v_words[2], 2)
    when cardinality(v_words) = 1 then left(v_words[1], 3)
    else 'MFR'
  end;
  if char_length(v_candidate) < 2 then v_candidate := 'MFR'; end if;

  update public.manufacturers set code_prefix = v_candidate where id = p_manufacturer;
  return v_candidate;
end;
$$;

revoke execute on function public.manufacturer_code_prefix(uuid) from public, anon, authenticated;

-- 5. Declaring a batch assigns its number. Replaces the version from 20261116100000_team_management.sql;
--    everything else it did (permission check, activity entry) is unchanged.
create or replace function public.declare_batch(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.require_permission('declare_batches');
  v_id uuid;
  v_no text;
  v_units integer;
  v_number text;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'invalid batch'; end if;

  v_number := format('%s-%s-%s',
    public.manufacturer_code_prefix(v_m),
    to_char((now() at time zone 'Africa/Lagos')::date, 'YYMM'),
    lpad(public.next_manufacturer_number(v_m, 'batch')::text, 4, '0'));

  -- Whatever batchNumber the caller sent is replaced.
  v_id := public.declare_batch_core(p || jsonb_build_object('batchNumber', v_number));

  select b.batch_number, b.units into v_no, v_units from public.batches b where b.id = v_id;
  perform public.add_manufacturer_activity(v_m, auth.uid(), 'batch_declared',
    format('Declared batch %s (%s units)', v_no, to_char(v_units, 'FM999,999,999,999')), v_no);
  return v_id;
end;
$$;
