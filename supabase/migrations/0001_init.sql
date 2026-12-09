-- Sewalah: neighbourhood rentals. Initial schema.
-- Every table has row level security. State changes that involve money or another person
-- (bookings, payments, joining, approving) go through security definer functions that check
-- the caller, so clients cannot write those rows directly.

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  avatar_url text,
  phone text,
  bank_name text,
  bank_last4 text check (bank_last4 is null or bank_last4 ~ '^[0-9]{4}$'),
  notify_rentals boolean not null default true,
  notify_payments boolean not null default true,
  lang text not null default 'en' check (lang in ('en', 'ms')),
  created_at timestamptz not null default now()
);

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 80),
  kind text not null default 'Taman',
  area text not null default '',
  code text not null unique,
  approve_required boolean not null default true,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin')),
  status text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(name) between 2 and 80),
  category text not null,
  description text not null default '',
  price_per_day numeric(8, 2) not null check (price_per_day >= 0),
  deposit numeric(8, 2) not null default 0 check (deposit >= 0),
  max_days int not null default 7 check (max_days between 1 and 60),
  photos text[] not null default '{}',
  available boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.items (community_id);
create index on public.items (owner_id);

create table public.blocked_dates (
  item_id uuid not null references public.items (id) on delete cascade,
  day date not null,
  primary key (item_id, day)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('SW-' || upper(substr(md5(gen_random_uuid()::text), 1, 6))),
  item_id uuid not null references public.items (id) on delete cascade,
  renter_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  start_date date not null,
  days int not null check (days between 1 and 60),
  rent numeric(8, 2) not null,
  deposit numeric(8, 2) not null,
  method text not null check (method in ('fpx', 'card', 'ewallet', 'cash')),
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'declined', 'paid', 'picked_up', 'returned', 'cancelled', 'disputed')),
  condition text check (condition in ('as_before', 'minor_wear', 'damaged')),
  deduction numeric(8, 2) not null default 0,
  return_note text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.bookings (renter_id);
create index on public.bookings (owner_id);
create index on public.bookings (item_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index on public.messages (booking_id, created_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null references auth.users (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  tags text[] not null default '{}',
  comment text not null default '',
  created_at timestamptz not null default now(),
  unique (booking_id, author_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('rental', 'payment')),
  title text not null,
  body text not null default '',
  link text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.favourites (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.items (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  community_id uuid not null references public.communities (id) on delete cascade,
  item_id uuid references public.items (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  reason text not null,
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'kept', 'hidden')),
  created_at timestamptz not null default now(),
  check (item_id is not null or user_id is not null)
);

create table public.blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  opened_by uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  status text not null default 'sent' check (status in ('sent', 'failed')),
  created_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where community_id = cid and user_id = auth.uid() and status = 'active');
$$;

create or replace function public.is_admin(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where community_id = cid and user_id = auth.uid() and status = 'active' and role = 'admin');
$$;

create or replace function public.shares_community(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members a join members b on a.community_id = b.community_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = other and b.status in ('active', 'pending'));
$$;

create or replace function public.notify(uid uuid, k text, t text, b text, l text) returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, link) values (uid, k, t, b, l);
$$;
revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.new_code() returns text
language plpgsql volatile set search_path = public as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    c := 'SWL-';
    for i in 1..4 loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop;
    exit when not exists (select 1 from communities where code = c);
  end loop;
  return c;
end $$;

-- new auth user -> profile
create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name, phone)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1)), new.phone)
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.on_new_user();

-- ---------- row level security ----------
alter table public.profiles enable row level security;
alter table public.communities enable row level security;
alter table public.members enable row level security;
alter table public.items enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.favourites enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.disputes enable row level security;
alter table public.payouts enable row level security;

create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_community(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy communities_read on public.communities for select to authenticated
  using (exists (select 1 from public.members m where m.community_id = id and m.user_id = auth.uid()));
create policy communities_admin_update on public.communities for update to authenticated
  using (public.is_admin(id)) with check (public.is_admin(id));

create policy members_read on public.members for select to authenticated
  using (user_id = auth.uid() or public.is_member(community_id));
create policy members_leave on public.members for delete to authenticated
  using (user_id = auth.uid());

create policy items_read on public.items for select to authenticated
  using (owner_id = auth.uid() or (public.is_member(community_id) and (not hidden or public.is_admin(community_id))));
create policy items_insert on public.items for insert to authenticated
  with check (owner_id = auth.uid() and public.is_member(community_id) and not hidden);
create policy items_update on public.items for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy items_delete on public.items for delete to authenticated
  using (owner_id = auth.uid());

create policy blocked_read on public.blocked_dates for select to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and public.is_member(i.community_id)));
create policy blocked_write on public.blocked_dates for all to authenticated
  using (exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid()))
  with check (exists (select 1 from public.items i where i.id = item_id and i.owner_id = auth.uid()));

create policy bookings_read on public.bookings for select to authenticated
  using (renter_id = auth.uid() or owner_id = auth.uid());

create policy messages_read on public.messages for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and auth.uid() in (b.renter_id, b.owner_id)));
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and exists (
    select 1 from public.bookings b where b.id = booking_id and auth.uid() in (b.renter_id, b.owner_id)
      and not exists (select 1 from public.blocks k where k.blocker_id in (b.renter_id, b.owner_id) and k.blocked_id in (b.renter_id, b.owner_id))));

create policy reviews_read on public.reviews for select to authenticated
  using (author_id = auth.uid() or subject_id = auth.uid() or public.shares_community(subject_id));

create policy notifications_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy favourites_own on public.favourites for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy reports_read on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin(community_id));
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.is_member(community_id));

create policy blocks_own on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy disputes_read on public.disputes for select to authenticated
  using (opened_by = auth.uid() or exists (
    select 1 from public.bookings b join public.items i on i.id = b.item_id
    where b.id = booking_id and (auth.uid() in (b.renter_id, b.owner_id) or public.is_admin(i.community_id))));

create policy payouts_read on public.payouts for select to authenticated using (user_id = auth.uid());

-- ---------- functions the app calls ----------
create or replace function public.create_community(p_name text, p_kind text, p_area text, p_approve boolean)
returns public.communities language plpgsql security definer set search_path = public as $$
declare c communities;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  insert into communities (name, kind, area, code, approve_required, created_by)
  values (p_name, coalesce(p_kind, 'Taman'), coalesce(p_area, ''), new_code(), coalesce(p_approve, true), auth.uid())
  returning * into c;
  insert into members (community_id, user_id, role, status) values (c.id, auth.uid(), 'admin', 'active');
  return c;
end $$;

create or replace function public.join_community(p_code text)
returns json language plpgsql security definer set search_path = public as $$
declare c communities; st text;
begin
  if auth.uid() is null then raise exception 'Log in first'; end if;
  select * into c from communities where code = upper(trim(p_code));
  if not found then raise exception 'No community has that code'; end if;
  st := case when c.approve_required then 'pending' else 'active' end;
  insert into members (community_id, user_id, status) values (c.id, auth.uid(), st)
  on conflict (community_id, user_id) do update set status = case when members.status = 'declined' then 'pending' else members.status end
  returning status into st;
  if st = 'pending' then
    perform notify(m.user_id, 'rental', 'New member waiting', 'Someone asked to join ' || c.name || '.', 'Admin.html')
    from members m where m.community_id = c.id and m.role = 'admin' and m.status = 'active';
  end if;
  return json_build_object('community_id', c.id, 'name', c.name, 'status', st);
end $$;

create or replace function public.decide_member(p_community uuid, p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin(p_community) then raise exception 'Only an admin can do this'; end if;
  update members set status = case when p_approve then 'active' else 'declined' end
  where community_id = p_community and user_id = p_user and status = 'pending';
  if p_approve then perform notify(p_user, 'rental', 'You are in', 'Your community approved you. Start renting.', 'Komuniti.html'); end if;
end $$;

create or replace function public.regen_code(p_community uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_admin(p_community) then raise exception 'Only an admin can do this'; end if;
  c := new_code();
  update communities set code = c where id = p_community;
  return c;
end $$;

create or replace function public.resolve_report(p_report uuid, p_hide boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  select * into r from reports where id = p_report;
  if not found or not is_admin(r.community_id) then raise exception 'Only an admin can do this'; end if;
  update reports set status = case when p_hide then 'hidden' else 'kept' end where id = p_report;
  if p_hide and r.item_id is not null then update items set hidden = true where id = r.item_id; end if;
end $$;

create or replace function public.request_booking(p_item uuid, p_start date, p_days int, p_method text)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare i items; b bookings;
begin
  select * into i from items where id = p_item;
  if not found or not is_member(i.community_id) or i.hidden then raise exception 'Item not found'; end if;
  if i.owner_id = auth.uid() then raise exception 'You own this item'; end if;
  if not i.available then raise exception 'This item is not available'; end if;
  if p_days < 1 or p_days > i.max_days then raise exception 'Choose 1 to % days', i.max_days; end if;
  if p_start < current_date then raise exception 'Pick a date from today'; end if;
  if exists (select 1 from blocks where (blocker_id = i.owner_id and blocked_id = auth.uid()) or (blocker_id = auth.uid() and blocked_id = i.owner_id)) then
    raise exception 'You cannot rent from this person';
  end if;
  if exists (select 1 from blocked_dates d where d.item_id = p_item and d.day between p_start and p_start + p_days - 1)
     or exists (select 1 from bookings x where x.item_id = p_item and x.status in ('accepted', 'paid', 'picked_up', 'disputed')
                and daterange(x.start_date, x.start_date + x.days) && daterange(p_start, p_start + p_days)) then
    raise exception 'Those dates are taken';
  end if;
  insert into bookings (item_id, renter_id, owner_id, start_date, days, rent, deposit, method)
  values (p_item, auth.uid(), i.owner_id, p_start, p_days, i.price_per_day * p_days, i.deposit, p_method)
  returning * into b;
  perform notify(i.owner_id, 'rental', 'Booking request', i.name || ', ' || p_days || ' day(s) from ' || to_char(p_start, 'DD Mon') || '.', 'Pinjaman.html');
  return b;
end $$;

-- One function moves a booking along; it checks who may take each step.
create or replace function public.booking_action(p_booking uuid, p_action text, p_method text default null)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare b bookings; i items; me uuid := auth.uid(); other uuid; title text;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or me not in (b.renter_id, b.owner_id) then raise exception 'Booking not found'; end if;
  select * into i from items where id = b.item_id;
  other := case when me = b.owner_id then b.renter_id else b.owner_id end;

  if p_action = 'accept' and me = b.owner_id and b.status = 'requested' then
    update bookings set status = 'accepted', updated_at = now() where id = b.id returning * into b; title := 'Request accepted';
  elsif p_action = 'decline' and me = b.owner_id and b.status = 'requested' then
    update bookings set status = 'declined', updated_at = now() where id = b.id returning * into b; title := 'Request declined';
  elsif p_action = 'pay' and me = b.renter_id and b.status = 'accepted' then
    -- Test mode: marks the booking paid. A payment gateway callback replaces this in production.
    update bookings set status = 'paid', method = coalesce(p_method, method), paid_at = now(), updated_at = now()
    where id = b.id returning * into b;
    perform notify(b.renter_id, 'payment', 'Payment received', 'RM' || (b.rent + b.deposit) || ' paid. Ref ' || b.ref || '.', 'Pinjaman.html');
    title := 'Booking paid';
  elsif p_action = 'pickup' and me = b.owner_id and (b.status = 'paid' or (b.status = 'accepted' and b.method = 'cash')) then
    update bookings set status = 'picked_up', paid_at = coalesce(paid_at, now()), updated_at = now() where id = b.id returning * into b; title := 'Item picked up';
  elsif p_action = 'cancel' and b.status in ('requested', 'accepted', 'paid') then
    update bookings set status = 'cancelled', updated_at = now() where id = b.id returning * into b;
    title := 'Booking cancelled';
    if b.paid_at is not null then
      perform notify(b.renter_id, 'payment', 'Refund on its way', 'RM' || (b.rent + b.deposit) || ' goes back within 1 working day.', 'Pinjaman.html');
    end if;
  else
    raise exception 'That step is not possible now';
  end if;
  perform notify(other, 'rental', title, i.name || ' · ' || b.ref, 'Pinjaman.html');
  return b;
end $$;

create or replace function public.extend_booking(p_booking uuid, p_extra int)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare b bookings; i items;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or b.renter_id <> auth.uid() or b.status not in ('paid', 'picked_up') then raise exception 'Cannot extend this booking'; end if;
  select * into i from items where id = b.item_id;
  if b.days + p_extra > i.max_days or p_extra < 1 then raise exception 'Longest rental is % days', i.max_days; end if;
  if exists (select 1 from blocked_dates d where d.item_id = b.item_id and d.day between b.start_date + b.days and b.start_date + b.days + p_extra - 1)
     or exists (select 1 from bookings x where x.item_id = b.item_id and x.id <> b.id and x.status in ('accepted', 'paid', 'picked_up')
                and daterange(x.start_date, x.start_date + x.days) && daterange(b.start_date + b.days, b.start_date + b.days + p_extra)) then
    raise exception 'Those dates are taken';
  end if;
  update bookings set days = days + p_extra, rent = rent + i.price_per_day * p_extra, updated_at = now() where id = b.id returning * into b;
  perform notify(b.owner_id, 'rental', 'Rental extended', i.name || ' by ' || p_extra || ' day(s).', 'Pinjaman.html');
  return b;
end $$;

create or replace function public.return_check(p_booking uuid, p_condition text, p_deduction numeric, p_note text)
returns public.bookings language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or b.owner_id <> auth.uid() or b.status <> 'picked_up' then raise exception 'Cannot check this return'; end if;
  if p_deduction < 0 or p_deduction > b.deposit then raise exception 'Deduction must be between 0 and the deposit'; end if;
  update bookings set status = 'returned', condition = p_condition, deduction = case when p_condition = 'damaged' then p_deduction else 0 end,
    return_note = p_note, updated_at = now() where id = b.id returning * into b;
  perform notify(b.renter_id, 'payment', 'Deposit returned', 'RM' || (b.deposit - b.deduction) || ' of your RM' || b.deposit || ' deposit comes back.', 'Pinjaman.html');
  return b;
end $$;

create or replace function public.open_dispute(p_booking uuid, p_reason text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings; i items;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or auth.uid() not in (b.renter_id, b.owner_id) or b.status not in ('picked_up', 'returned') then raise exception 'Cannot open a dispute here'; end if;
  insert into disputes (booking_id, opened_by, reason, note) values (b.id, auth.uid(), p_reason, coalesce(p_note, ''));
  update bookings set status = 'disputed', updated_at = now() where id = b.id;
  select * into i from items where id = b.item_id;
  perform notify(m.user_id, 'rental', 'Dispute opened', i.name || ' · ' || b.ref || '. Reply within 48 hours.', 'Admin.html')
  from members m where m.community_id = i.community_id and m.role = 'admin' and m.status = 'active';
end $$;

create or replace function public.post_review(p_booking uuid, p_rating int, p_tags text[], p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings; subject uuid;
begin
  select * into b from bookings where id = p_booking;
  if not found or auth.uid() not in (b.renter_id, b.owner_id) or b.status <> 'returned' then raise exception 'You can review after the item is returned'; end if;
  subject := case when auth.uid() = b.owner_id then b.renter_id else b.owner_id end;
  insert into reviews (booking_id, author_id, subject_id, rating, tags, comment)
  values (b.id, auth.uid(), subject, p_rating, coalesce(p_tags, '{}'), coalesce(p_comment, ''));
  perform notify(subject, 'rental', 'New review', p_rating || ' stars.', 'Profil.html');
end $$;

create or replace function public.earnings()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'earned', coalesce((select sum(rent + deduction) from bookings where owner_id = auth.uid() and status = 'returned' and method <> 'cash'), 0),
    'month', coalesce((select sum(rent) from bookings where owner_id = auth.uid() and status = 'returned' and date_trunc('month', updated_at) = date_trunc('month', now())), 0),
    'month_count', (select count(*) from bookings where owner_id = auth.uid() and status = 'returned' and date_trunc('month', updated_at) = date_trunc('month', now())),
    'paid_out', coalesce((select sum(amount) from payouts where user_id = auth.uid()), 0));
$$;

create or replace function public.request_payout()
returns public.payouts language plpgsql security definer set search_path = public as $$
declare e json; bal numeric; p payouts;
begin
  if not exists (select 1 from profiles where id = auth.uid() and bank_last4 is not null) then raise exception 'Add a bank account in Settings first'; end if;
  e := earnings();
  bal := (e ->> 'earned')::numeric - (e ->> 'paid_out')::numeric;
  if bal <= 0 then raise exception 'Nothing to withdraw yet'; end if;
  insert into payouts (user_id, amount) values (auth.uid(), bal) returning * into p;
  perform notify(auth.uid(), 'payment', 'Withdrawal sent', 'RM' || bal || ' to your bank.', 'Pendapatan.html');
  return p;
end $$;

create or replace function public.trust_score(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'rating', (select round(avg(rating)::numeric, 1) from reviews where subject_id = p_user),
    'reviews', (select count(*) from reviews where subject_id = p_user),
    'rentals', (select count(*) from bookings where (renter_id = p_user or owner_id = p_user) and status = 'returned'),
    'score', least(100, 60 + 4 * (select count(*) from bookings where (renter_id = p_user or owner_id = p_user) and status = 'returned')
              + coalesce((select round(avg(rating))::int from reviews where subject_id = p_user), 0) * 2));
$$;

-- functions are for logged-in users only
do $$ declare f text; begin
  foreach f in array array['create_community(text,text,text,boolean)', 'join_community(text)', 'decide_member(uuid,uuid,boolean)', 'regen_code(uuid)',
    'resolve_report(uuid,boolean)', 'request_booking(uuid,date,int,text)', 'booking_action(uuid,text,text)', 'extend_booking(uuid,int)',
    'return_check(uuid,text,numeric,text)', 'open_dispute(uuid,text,text)', 'post_review(uuid,int,text[],text)', 'earnings()', 'request_payout()', 'trust_score(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------- photo storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy item_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy item_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- live updates for chat and notifications
alter publication supabase_realtime add table public.messages, public.notifications;
