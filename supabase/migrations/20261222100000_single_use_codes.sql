-- SKANPROOV: single-use codes, a location on every scan, and scan counts for manufacturers.
--
-- Decisions (22 Dec 2026):
--   * A code is used up by its first scan, with or without an account. Any later scan from another
--     person or phone reads as already scanned.
--   * Every scan is logged, signed in or not, with its location when the browser allows it.
--   * A manufacturer sees how many codes of a batch have been scanned, and where. Never who.

-- 1. Scans no longer need an account. A phone is told apart by a random id kept in a cookie.
alter table public.scans alter column user_id drop not null;
alter table public.scans add column device_id text;
create unique index scans_device_code_result_idx on public.scans (device_id, code_id, result)
  where user_id is null and code_id is not null;
create unique index scans_device_unknown_input_idx on public.scans (device_id, code_input)
  where user_id is null and code_id is null;
create index scans_code_time_idx on public.scans (code_id, scanned_at desc);

alter table public.codes add column first_device_id text;
alter table public.codes add column points_awarded boolean not null default false;
update public.codes set points_awarded = true where first_scanned_at is not null;

-- 2. Location is on unless a signed-in person turns it off (it was off unless turned on).
alter table public.profiles alter column geotag_scans set default true;
update public.profiles set geotag_scans = true;

-- 3. Verification: the first scan uses the code up.
drop function public.verify_product(text);

create function public.verify_product(p_code text, p_device text default null, p_record boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_input text := upper(left(btrim(coalesce(p_code, '')), 64));
  v_pin text := regexp_replace(upper(left(btrim(coalesce(p_code, '')), 64)), '[\s-]', '', 'g');
  v_uid uuid := auth.uid();
  v_device text := case when p_device ~ '^[A-Za-z0-9-]{16,64}$' then p_device end;
  v_record boolean := coalesce(p_record, true);
  v_mine boolean;
  r record;
  v_status text;
  v_points integer := 0;
  v_scan_id uuid;
  v_adopted boolean := false;
  v_note text;
  v_title text;
  v_body text;
  v_kind text;
  v_today date := (now() at time zone 'Africa/Lagos')::date;
  v_product jsonb;
begin
  if v_input = '' then
    return jsonb_build_object('status', 'not_verified');
  end if;

  select c.id as code_id, c.first_scanned_by, c.first_scanned_at, c.first_device_id, c.points_awarded, c.flagged_duplicate,
         b.status as batch_status, b.status_message, b.released_at, b.expires_on, b.batch_number, b.manufactured_on,
         p.name, p.variant, p.nafdac_number, p.points_per_scan, m.name as manufacturer
    into r
    from public.codes c
    join public.batches b on b.id = c.batch_id
    join public.products p on p.id = b.product_id
    join public.manufacturers m on m.id = p.manufacturer_id
   where c.qr_hash = public.code_hash(v_input)
      or (v_pin ~ '^[0-9]{12}$' and c.pin_hash = public.code_hash(v_pin))
   for update of c;

  -- Unknown, or the batch has not been released yet: we cannot confirm it. Never a verdict of "fake".
  if not found or r.released_at is null then
    if v_record and (v_uid is not null or v_device is not null) then
      insert into public.scans (user_id, device_id, code_input, result)
      values (v_uid, v_device, v_input, 'not_verified')
      on conflict do nothing;
    end if;
    return jsonb_build_object('status', 'not_verified');
  end if;

  v_product := jsonb_build_object(
    'name', r.name,
    'variant', r.variant,
    'manufacturer', r.manufacturer,
    'batch_number', r.batch_number,
    'nafdac_number', r.nafdac_number,
    'manufactured_on', r.manufactured_on,
    'expires_on', r.expires_on
  );

  if r.batch_status in ('recalled', 'revoked') then
    v_status := 'recalled';
    v_note := 'This batch has been recalled by the manufacturer.';
  elsif r.expires_on is not null and r.expires_on < v_today then
    v_status := 'expired';
    v_note := 'This product has passed its expiry date.';
  else
    -- A code is used up by its first scan, with or without an account. Only whoever made that scan
    -- (their account, or the same phone and browser) sees it as genuine again. Once an account
    -- owns the code, another account on the same phone does not.
    v_mine := coalesce(r.first_scanned_by = v_uid, false)
              or (coalesce(r.first_device_id = v_device, false) and (r.first_scanned_by is null or v_uid is null));
    v_status := case when r.first_scanned_at is null or v_mine then 'genuine' else 'duplicate' end;
  end if;

  if v_status = 'duplicate' then
    v_note := 'This code was already scanned by someone else.';
  end if;

  -- Link previews and page prefetches only read; they never use up a code or log a scan.
  if v_record then
    if v_status = 'genuine' and v_uid is not null and not r.points_awarded then
      v_points := r.points_per_scan;
    end if;

    -- Someone who scanned first and signed in afterwards takes over that scan rather than adding one.
    if v_uid is not null and v_device is not null and not exists (
      select 1 from public.scans where user_id = v_uid and code_id = r.code_id and result = v_status
    ) then
      update public.scans set user_id = v_uid, points = v_points, note = v_note
       where user_id is null and device_id = v_device and code_id = r.code_id and result = v_status
      returning id into v_scan_id;
    end if;
    v_adopted := v_scan_id is not null;

    if not v_adopted and (v_uid is not null or v_device is not null or r.first_scanned_at is null) then
      insert into public.scans (user_id, device_id, code_id, code_input, result, product_name, variant,
                                manufacturer_name, batch_number, nafdac_number, note, points)
      values (v_uid, v_device, r.code_id, v_input, v_status, r.name, r.variant,
              r.manufacturer, r.batch_number, r.nafdac_number, v_note, v_points)
      on conflict do nothing
      returning id into v_scan_id;
    end if;

    if v_scan_id is null then
      -- Seen before by this person or phone: show the result again, but nothing new is recorded or earned.
      v_points := 0;
    else
      update public.codes
         set scan_count = scan_count + case when v_adopted then 0 else 1 end,
             flagged_duplicate = flagged_duplicate or v_status = 'duplicate',
             first_device_id = case when v_status = 'genuine' and first_scanned_at is null then v_device else first_device_id end,
             first_scanned_by = case when v_status = 'genuine' and first_scanned_by is null
                                      and (first_scanned_at is null or v_mine) then v_uid else first_scanned_by end,
             first_scanned_at = case when v_status = 'genuine' and first_scanned_at is null then now() else first_scanned_at end,
             points_awarded = points_awarded or v_points > 0
       where id = r.code_id;
    end if;

    if v_scan_id is not null and v_uid is not null then
      if v_points > 0 then
        insert into public.points_ledger (user_id, scan_id, points, kind) values (v_uid, v_scan_id, v_points, 'earned');
      end if;

      v_kind := case v_status
        when 'genuine' then 'verified'
        when 'duplicate' then 'unverified'
        else v_status
      end;
      v_title := case v_status
        when 'genuine' then 'Your product has been verified!'
        when 'duplicate' then 'Your product is Unverified!'
        when 'recalled' then 'This Product Has Been Recalled'
        else 'Expired Product'
      end;
      v_body := case v_status
        when 'genuine' then 'Good news! Your scanned product is registered with SKANPROOV and has passed its verification checks.'
        when 'duplicate' then 'This product has unusual verification activity. Please review the scan result before proceeding.'
        when 'recalled' then 'This product has been recalled by the manufacturer. Do not purchase or use it. Follow the recommended next steps.'
        else 'This product has passed its expiry date. Do not purchase or use it.'
      end;
      insert into public.notifications (user_id, scan_id, kind, title, body)
      values (v_uid, v_scan_id, v_kind, v_title, v_body);
    end if;
  end if;

  return jsonb_build_object('status', v_status, 'product', v_product, 'points', v_points,
                            'message', case when v_status = 'recalled' then r.status_message end);
end;
$$;

revoke execute on function public.verify_product(text, text, boolean) from public;
grant execute on function public.verify_product(text, text, boolean) to anon, authenticated;

-- 4. Attaching a location, now also for scans made without an account.
drop function public.attach_scan_location(text, double precision, double precision);

create function public.attach_scan_location(p_code text, p_lat double precision, p_lng double precision, p_device text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_input text := upper(left(btrim(coalesce(p_code, '')), 64));
  v_scan uuid;
begin
  if v_input = '' or (v_uid is null and p_device is null) then
    return false;
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'invalid location';
  end if;
  if v_uid is not null and not exists (select 1 from public.profiles where id = v_uid and geotag_scans) then
    return false;
  end if;

  -- Only a scan made just now, so a later visit cannot stamp its place on an old scan.
  select id into v_scan
    from public.scans
   where code_input = v_input and lat is null and scanned_at > now() - interval '10 minutes'
     and ((v_uid is not null and user_id = v_uid) or (v_uid is null and user_id is null and device_id = p_device))
   order by scanned_at desc
   limit 1;
  if v_scan is null then
    return false;
  end if;

  update public.scans set lat = round(p_lat::numeric, 3), lng = round(p_lng::numeric, 3) where id = v_scan;
  return true;
end;
$$;

revoke execute on function public.attach_scan_location(text, double precision, double precision, text) from public;
grant execute on function public.attach_scan_location(text, double precision, double precision, text) to anon, authenticated;

-- 5. How many codes of each batch have been scanned. Any active member.
create function public.my_batch_scan_counts(p_batch uuid default null)
returns table (batch_id uuid, total bigint, scanned bigint, repeated bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.current_manufacturer_id();
begin
  return query
    select b.id, count(c.id),
           count(c.id) filter (where c.scan_count > 0 or c.first_scanned_at is not null),
           count(c.id) filter (where c.flagged_duplicate)
      from public.batches b
      join public.products p on p.id = b.product_id
      left join public.codes c on c.batch_id = b.id
     where p.manufacturer_id = v_m and (p_batch is null or b.id = p_batch)
     group by b.id;
end;
$$;

-- 6. Where and when a batch's codes were scanned, newest first. No shopper is identified.
create function public.my_batch_scans(p_batch uuid, p_limit integer default 100)
returns table (id uuid, scanned_at timestamptz, result text, lat numeric, lng numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.current_manufacturer_id();
begin
  return query
    select s.id, s.scanned_at, s.result, s.lat, s.lng
      from public.scans s
      join public.codes c on c.id = s.code_id
      join public.batches b on b.id = c.batch_id
      join public.products p on p.id = b.product_id
     where b.id = p_batch and p.manufacturer_id = v_m
     order by s.scanned_at desc
     limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

revoke execute on function public.my_batch_scan_counts(uuid), public.my_batch_scans(uuid, integer) from public, anon;
grant execute on function public.my_batch_scan_counts(uuid), public.my_batch_scans(uuid, integer) to authenticated;
