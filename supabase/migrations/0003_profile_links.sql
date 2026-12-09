-- Point user references at profiles so the API can embed names, and add two read helpers
-- that expose only which dates or items are taken, never who took them.
alter table public.items drop constraint items_owner_id_fkey,
  add constraint items_owner_id_fkey foreign key (owner_id) references public.profiles (id) on delete cascade;
alter table public.bookings drop constraint bookings_owner_id_fkey,
  add constraint bookings_owner_id_fkey foreign key (owner_id) references public.profiles (id) on delete cascade;
alter table public.bookings drop constraint bookings_renter_id_fkey,
  add constraint bookings_renter_id_fkey foreign key (renter_id) references public.profiles (id) on delete cascade;
alter table public.members drop constraint members_user_id_fkey,
  add constraint members_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;
alter table public.blocks drop constraint blocks_blocked_id_fkey,
  add constraint blocks_blocked_id_fkey foreign key (blocked_id) references public.profiles (id) on delete cascade;
alter table public.reports drop constraint reports_user_id_fkey,
  add constraint reports_user_id_fkey foreign key (user_id) references public.profiles (id) on delete cascade;

create or replace function public.booked_days(p_item uuid)
returns setof date language sql stable security definer set search_path = public as $$
  select (b.start_date + g)::date from bookings b join items i on i.id = b.item_id
  cross join generate_series(0, b.days - 1) g
  where b.item_id = p_item and b.status in ('accepted', 'paid', 'picked_up', 'disputed') and is_member(i.community_id);
$$;

create or replace function public.items_out(p_community uuid)
returns setof uuid language sql stable security definer set search_path = public as $$
  select distinct b.item_id from bookings b join items i on i.id = b.item_id
  where i.community_id = p_community and is_member(p_community) and b.status in ('paid', 'picked_up', 'disputed')
    and current_date between b.start_date and b.start_date + b.days;
$$;

revoke execute on function public.booked_days(uuid), public.items_out(uuid) from public, anon;
grant execute on function public.booked_days(uuid), public.items_out(uuid) to authenticated;
