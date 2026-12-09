-- Inbox: read state for chat messages, a conversation list, and unread counts.
alter table public.messages add column if not exists read_at timestamptz;

create or replace function public.mark_read(p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from bookings b where b.id = p_booking and auth.uid() in (b.renter_id, b.owner_id)) then return; end if;
  update messages set read_at = now() where booking_id = p_booking and sender_id <> auth.uid() and read_at is null;
end $$;

create or replace function public.inbox()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.last_at desc), '[]'::json) from (
    select b.id, b.ref, b.status, i.name as item_name, i.photos[1] as photo,
      case when b.renter_id = auth.uid() then b.owner_id else b.renter_id end as other_id,
      p.name as other_name, p.avatar_url as other_avatar,
      (case when b.renter_id = auth.uid() then 'renter' else 'owner' end) as role,
      lm.body as last_body, lm.sender_id = auth.uid() as last_mine,
      coalesce(lm.created_at, b.created_at) as last_at,
      (select count(*) from messages m where m.booking_id = b.id and m.sender_id <> auth.uid() and m.read_at is null) as unread
    from bookings b
    join items i on i.id = b.item_id
    join profiles p on p.id = case when b.renter_id = auth.uid() then b.owner_id else b.renter_id end
    left join lateral (select body, sender_id, created_at from messages m where m.booking_id = b.id order by created_at desc limit 1) lm on true
    where auth.uid() in (b.renter_id, b.owner_id)
  ) x;
$$;

create or replace function public.unread_messages()
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from messages m join bookings b on b.id = m.booking_id
  where auth.uid() in (b.renter_id, b.owner_id) and m.sender_id <> auth.uid() and m.read_at is null;
$$;

-- Reviews show the author's name on a neighbour's profile.
alter table public.reviews drop constraint if exists reviews_author_profile_fkey;
alter table public.reviews add constraint reviews_author_profile_fkey foreign key (author_id) references public.profiles (id) on delete cascade;

-- Return reminders: called when the app opens; adds at most one reminder per booking per day.
create or replace function public.due_reminders()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; due date;
begin
  for r in select b.*, i.name as item_name from bookings b join items i on i.id = b.item_id
           where b.status = 'picked_up' and auth.uid() in (b.renter_id, b.owner_id) loop
    due := r.start_date + r.days;
    if due > current_date + 1 then continue; end if;
    if exists (select 1 from notifications where user_id = auth.uid() and title like 'Return%' and body like '%' || r.ref || '%' and created_at::date = current_date) then continue; end if;
    perform notify(auth.uid(), 'rental',
      case when due < current_date then 'Return overdue' when due = current_date then 'Return due today' else 'Return due tomorrow' end,
      r.item_name || ' · ' || r.ref || case when auth.uid() = r.renter_id then '. Please bring it back to the owner.' else '. The renter brings it back.' end,
      case when auth.uid() = r.renter_id then 'Pinjaman.html' else 'Pinjaman.html?tab=owner' end);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function public.mark_read(uuid), public.inbox(), public.unread_messages(), public.due_reminders() from public, anon;
grant execute on function public.mark_read(uuid), public.inbox(), public.unread_messages(), public.due_reminders() to authenticated;
