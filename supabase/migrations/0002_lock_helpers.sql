-- Helper functions used by row level security: signed-in users only. The signup trigger: nobody.
revoke execute on function public.is_member(uuid), public.is_admin(uuid), public.shares_community(uuid), public.new_code() from public, anon;
grant execute on function public.is_member(uuid), public.is_admin(uuid), public.shares_community(uuid) to authenticated;
revoke execute on function public.new_code() from authenticated;
revoke execute on function public.on_new_user() from public, anon, authenticated;
