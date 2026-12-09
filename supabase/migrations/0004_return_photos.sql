-- Photos taken at return are kept with the booking.
alter table public.bookings add column return_photos text[] not null default '{}';

drop function public.return_check(uuid, text, numeric, text);
create function public.return_check(p_booking uuid, p_condition text, p_deduction numeric, p_note text, p_photos text[] default '{}')
returns public.bookings language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or b.owner_id <> auth.uid() or b.status <> 'picked_up' then raise exception 'Cannot check this return'; end if;
  if p_deduction < 0 or p_deduction > b.deposit then raise exception 'Deduction must be between 0 and the deposit'; end if;
  update bookings set status = 'returned', condition = p_condition, deduction = case when p_condition = 'damaged' then p_deduction else 0 end,
    return_note = p_note, return_photos = coalesce(p_photos, '{}'), updated_at = now() where id = b.id returning * into b;
  perform notify(b.renter_id, 'payment', 'Deposit returned', 'RM' || (b.deposit - b.deduction) || ' of your RM' || b.deposit || ' deposit comes back.', 'Pinjaman.html');
  return b;
end $$;
revoke execute on function public.return_check(uuid, text, numeric, text, text[]) from public, anon;
grant execute on function public.return_check(uuid, text, numeric, text, text[]) to authenticated;
