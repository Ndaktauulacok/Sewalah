-- Sign up without an email confirmation step.
-- Supabase's built-in mail service only delivers to the project team, so confirmation
-- emails cannot reach other people until custom SMTP is set up. This creates a
-- confirmed email + password account directly; the person then logs in with
-- supabase.auth.signInWithPassword. Remove it once confirmation emails work.
create or replace function public.sign_up(p_name text, p_email text, p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := gen_random_uuid(); e text := lower(trim(p_email)); n text := trim(coalesce(p_name, ''));
begin
  if n = '' or length(n) > 80 then raise exception 'Enter your name.'; end if;
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(e) > 254 then raise exception 'Enter a valid email address.'; end if;
  if length(coalesce(p_password, '')) < 8 or length(p_password) > 72 then raise exception 'The password needs 8 to 72 characters.'; end if;
  if exists (select 1 from auth.users where lower(email) = e) then raise exception 'This email already has an account. Log in instead.'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', e, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('name', n), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), u, u::text, jsonb_build_object('sub', u::text, 'email', e, 'email_verified', true), 'email', now(), now(), now());
end $$;
revoke execute on function public.sign_up(text, text, text) from public;
grant execute on function public.sign_up(text, text, text) to anon, authenticated;
