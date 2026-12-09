-- Renter switches an accepted booking to cash or DuitNow at pickup.
-- The booking stays 'accepted' until the owner confirms the pickup.
create or replace function public.choose_cash(p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_booking;
  if b.id is null or b.renter_id <> auth.uid() then raise exception 'Booking not found.'; end if;
  if b.status <> 'accepted' then raise exception 'This booking cannot be changed now.'; end if;
  update bookings set method = 'cash', updated_at = now() where id = b.id;
  perform notify(b.owner_id, 'payment', 'Cash at pickup', 'Ref ' || b.ref || ': the renter pays RM' || (b.rent + b.deposit) || ' when they collect.', 'Pinjaman.html?tab=owner');
end $$;
revoke execute on function public.choose_cash(uuid) from public, anon;
grant execute on function public.choose_cash(uuid) to authenticated;
