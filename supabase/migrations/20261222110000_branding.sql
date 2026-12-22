-- SKANPROOV: company and product logos and websites (22 Dec 2026).
--
-- A manufacturer adds a company logo (its website is already in Contact details) and, per product, a
-- logo and a website. The logos go in the middle of the printed QR codes; the websites are offered to
-- shoppers on a genuine result. Logos are PNG files in the existing public product-images bucket.

alter table public.manufacturers add column logo_path text check (logo_path is null or char_length(logo_path) <= 300);
alter table public.products
  add column logo_path text check (logo_path is null or char_length(logo_path) <= 300),
  add column website text check (website is null or (website ~* '^https?://[^[:space:]]+$' and char_length(website) <= 200));

-- 1. The company logo. Administrators only.
create function public.my_company_logo()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select logo_path from public.manufacturers where id = public.current_manufacturer_id();
$$;

-- Returns the logo it replaced, so the app can delete the old file.
create function public.set_company_logo(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.require_permission('manage_settings');
  v_path text := nullif(btrim(coalesce(p_path, '')), '');
  v_old text;
begin
  if v_path is not null and split_part(v_path, '/', 1) <> v_m::text then raise exception 'wrong folder'; end if;
  select logo_path into v_old from public.manufacturers where id = v_m for update;
  update public.manufacturers set logo_path = v_path where id = v_m;
  perform public.add_manufacturer_activity(v_m, auth.uid(), 'settings_updated',
    case when v_path is null then 'Removed the company logo' else 'Updated the company logo' end);
  return case when v_old is distinct from v_path then v_old end;
end;
$$;

-- 2. A product's logo and website.
create function public.my_product_branding(p_id uuid)
returns table (logo_path text, website text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.current_manufacturer_id();
begin
  return query select p.logo_path, p.website from public.products p where p.id = p_id and p.manufacturer_id = v_m;
end;
$$;

-- Saved together with the rest of the product.
create or replace function public.save_product(p jsonb, p_id uuid default null)
returns table (id uuid, replaced_image text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_m uuid := public.require_permission('manage_products');
  v_id uuid;
  v_old text;
  v_name text;
  v_logo text := nullif(btrim(coalesce(p ->> 'logoPath', '')), '');
begin
  if v_logo is not null and split_part(v_logo, '/', 1) <> v_m::text then raise exception 'wrong folder'; end if;
  select c.id, c.replaced_image into v_id, v_old from public.save_product_core(p, p_id) c;
  update public.products pd
     set logo_path = case when p ? 'logoPath' then v_logo else pd.logo_path end,
         website = case when p ? 'website' then nullif(btrim(coalesce(p ->> 'website', '')), '') else pd.website end
   where pd.id = v_id;
  -- Logged only when this call is what registered the product (now() is the same all through a call).
  select pd.name into v_name from public.products pd where pd.id = v_id and pd.registered_at = now();
  if v_name is not null then
    perform public.add_manufacturer_activity(v_m, auth.uid(), 'product_registered', format('Registered product %s', v_name), v_name);
  end if;
  return query select v_id, v_old;
end;
$$;

-- 3. The websites shown to a shopper. Read only; only for codes of released batches.
create function public.code_links(p_code text)
returns table (product_website text, company_website text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.website, m.website
    from public.codes c
    join public.batches b on b.id = c.batch_id
    join public.products p on p.id = b.product_id
    join public.manufacturers m on m.id = p.manufacturer_id
   where b.released_at is not null
     and (c.qr_hash = public.code_hash(upper(left(btrim(coalesce(p_code, '')), 64)))
          or c.pin_hash = public.code_hash(regexp_replace(left(btrim(coalesce(p_code, '')), 64), '[[:space:]-]', '', 'g')))
   limit 1;
$$;

revoke execute on function
  public.my_company_logo(), public.set_company_logo(text), public.my_product_branding(uuid)
  from public, anon;
grant execute on function
  public.my_company_logo(), public.set_company_logo(text), public.my_product_branding(uuid)
  to authenticated;
revoke execute on function public.code_links(text) from public;
grant execute on function public.code_links(text) to anon, authenticated;
