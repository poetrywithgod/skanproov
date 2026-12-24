-- SKANPROOV: company lists.
--
-- Super Admin console: every manufacturer and every retailer, for staff whose role deals with them
-- (Super Admin, Onboarding Officer, Support Officer).
-- Manufacturer portal: the approved shops that have connected to that manufacturer. A shop that
-- never connected, or has no approved branch, is not shown to it.

create function public.admin_list_manufacturers(p_search text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  id uuid, name text, rc_number text, state text, contact_name text, email text, phone text,
  verified boolean, products bigint, batches bigint, retailers bigint, joined_at timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_search, '')));
begin
  if coalesce(public.my_staff_role(), '') not in ('super_admin', 'onboarding_officer', 'support_officer') then
    raise exception 'not allowed';
  end if;
  return query
    select m.id, m.name, m.rc_number, a.state, m.contact_name,
           coalesce(m.contact_email, a.company_email), coalesce(m.contact_phone, a.company_phone),
           m.verified_at is not null,
           (select count(*) from public.products p where p.manufacturer_id = m.id),
           (select count(*) from public.batches b join public.products p on p.id = b.product_id where p.manufacturer_id = m.id),
           (select count(*) from public.retailer_connections c where c.manufacturer_id = m.id),
           m.created_at,
           count(*) over ()
      from public.manufacturers m
      -- State and company e-mail are only on the application that created the company.
      left join lateral (
        select x.state, x.company_email, x.company_phone
          from public.manufacturer_applications x
          join public.manufacturer_members mm on mm.user_id = x.user_id and mm.manufacturer_id = m.id
         where x.status = 'approved'
         limit 1
      ) a on true
     where v_q = ''
        or strpos(lower(concat_ws(' ', m.name, m.rc_number, a.state, m.contact_name, m.contact_email, a.company_email)), v_q) > 0
     order by m.created_at desc, m.name
     limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

create function public.admin_list_retailers(p_search text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  id uuid, name text, store_type text, rc_number text, state text, contact_name text, email text, phone text,
  status text, branches bigint, approved_branches bigint, manufacturers bigint, joined_at timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := lower(btrim(coalesce(p_search, '')));
begin
  if coalesce(public.my_staff_role(), '') not in ('super_admin', 'onboarding_officer', 'support_officer') then
    raise exception 'not allowed';
  end if;
  return query
    select r.id, r.business_name, r.store_type, r.rc_number, f.state,
           coalesce(r.contact_name, pr.full_name), u.email::text, pr.phone,
           coalesce(f.status, 'pending'),
           (select count(*) from public.retailer_branches b where b.retailer_id = r.id),
           (select count(*) from public.retailer_branches b where b.retailer_id = r.id and b.status = 'approved'),
           (select count(*) from public.retailer_connections c where c.retailer_id = r.id),
           r.created_at,
           count(*) over ()
      from public.retailers r
      join auth.users u on u.id = r.owner_id
      left join public.profiles pr on pr.id = r.owner_id
      left join public.retailer_first_branch f on f.retailer_id = r.id
     where v_q = ''
        or strpos(lower(concat_ws(' ', r.business_name, r.rc_number, f.state, r.contact_name, pr.full_name, u.email)), v_q) > 0
     order by r.created_at desc, r.business_name
     limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

create function public.my_retailers(p_search text default '', p_limit integer default 20, p_offset integer default 0)
returns table (
  id uuid, name text, store_type text, contact_name text, email text, phone text,
  branches jsonb, cartons_received bigint, connected_at timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.current_manufacturer_id();
  v_q text := lower(btrim(coalesce(p_search, '')));
begin
  return query
    select r.id, r.business_name, r.store_type, coalesce(r.contact_name, pr.full_name), u.email::text, pr.phone,
           a.branches,
           (select count(*) from public.cartons k
              join public.batches bt on bt.id = k.batch_id
              join public.products p on p.id = bt.product_id
             where k.received_by_retailer = r.id and p.manufacturer_id = v_m),
           c.created_at,
           count(*) over ()
      from public.retailer_connections c
      join public.retailers r on r.id = c.retailer_id
      join auth.users u on u.id = r.owner_id
      left join public.profiles pr on pr.id = r.owner_id
      cross join lateral (
        select jsonb_agg(jsonb_build_object('name', b.name, 'address', b.address, 'city', b.city, 'state', b.state)
                         order by b.created_at) as branches
          from public.retailer_branches b
         where b.retailer_id = r.id and b.status = 'approved'
      ) a
     where c.manufacturer_id = v_m
       and a.branches is not null
       and (v_q = '' or strpos(lower(concat_ws(' ', r.business_name, r.store_type, a.branches::text)), v_q) > 0)
     order by c.created_at desc, r.business_name
     limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

revoke execute on function
  public.admin_list_manufacturers(text, integer, integer), public.admin_list_retailers(text, integer, integer),
  public.my_retailers(text, integer, integer)
  from public, anon;
grant execute on function
  public.admin_list_manufacturers(text, integer, integer), public.admin_list_retailers(text, integer, integer),
  public.my_retailers(text, integer, integer)
  to authenticated;
