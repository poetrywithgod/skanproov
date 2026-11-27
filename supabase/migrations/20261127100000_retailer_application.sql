-- SKANPROOV: retailer sign-up application (Phase 1).
--
-- The new retailer sign-up is four steps: create the account, confirm the e-mail with a 6-digit
-- code, tell us about the business, then wait for review. This adds what step 3 collects that the
-- old one-step form did not: state and local government area (LGA), the contact person, and the
-- business type and RC number in one call.
--
-- The application is the shop plus its first branch, which waits for a Super Admin (approved by
-- hand in the SQL Editor until the Super Admin app exists; see supabase/README.md).

alter table public.retailers
  add column contact_name text check (contact_name is null or char_length(contact_name) between 2 and 120);

alter table public.retailer_branches
  add column state text check (state is null or char_length(state) between 2 and 40),
  add column lga text check (lga is null or char_length(lga) between 2 and 80);

-- Turns the signed-in account into a retailer and registers its first branch (pending approval).
-- The contact person's name also becomes the name on the account, because sign-up does not ask
-- for a name before this step.
create function public.submit_retailer_application(
  p_business text,
  p_rc text,
  p_store_type text,
  p_contact text,
  p_address text,
  p_state text,
  p_lga text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_retailer uuid;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.retailers where owner_id = v_uid) then
    raise exception 'already a retailer';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'no profile';
  end if;

  insert into public.retailers (owner_id, business_name, store_type, rc_number, contact_name)
  values (v_uid, btrim(p_business), btrim(p_store_type), nullif(btrim(coalesce(p_rc, '')), ''), btrim(p_contact))
  returning id into v_retailer;

  insert into public.retailer_branches (retailer_id, name, address, city, state, lga)
  values (v_retailer, 'Main branch', btrim(p_address), btrim(p_lga), btrim(p_state), btrim(p_lga));

  update public.profiles set account_type = 'retailer', full_name = btrim(p_contact) where id = v_uid;
  return v_retailer;
end;
$$;

revoke execute on function public.submit_retailer_application(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.submit_retailer_application(text, text, text, text, text, text, text) to authenticated;
