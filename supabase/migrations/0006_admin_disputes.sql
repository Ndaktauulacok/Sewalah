-- Admins see open disputes in their community and settle the deposit.
create or replace function public.admin_disputes(p_community uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at), '[]'::json) from (
    select d.id, d.reason, d.note, d.created_at, b.ref, b.deposit, b.deduction, i.name as item_name, i.photos[1] as photo,
      (select name from profiles where id = b.renter_id) as renter, (select name from profiles where id = b.owner_id) as owner,
      (select name from profiles where id = d.opened_by) as opened_by
    from disputes d join bookings b on b.id = d.booking_id join items i on i.id = b.item_id
    where d.status = 'open' and i.community_id = p_community and is_admin(p_community)
  ) x;
$$;

create or replace function public.resolve_dispute(p_dispute uuid, p_deduction numeric)
returns void language plpgsql security definer set search_path = public as $$
declare d disputes; b bookings; i items;
begin
  select * into d from disputes where id = p_dispute for update;
  if not found or d.status <> 'open' then raise exception 'Dispute not found.'; end if;
  select * into b from bookings where id = d.booking_id for update;
  select * into i from items where id = b.item_id;
  if not is_admin(i.community_id) then raise exception 'Only the community admin can settle a dispute.'; end if;
  if p_deduction < 0 or p_deduction > b.deposit then raise exception 'Deduction must be between 0 and the deposit.'; end if;
  update disputes set status = 'resolved' where id = d.id;
  update bookings set status = 'returned', deduction = p_deduction, updated_at = now() where id = b.id;
  perform notify(b.renter_id, 'payment', 'Dispute settled', 'RM' || (b.deposit - p_deduction) || ' of your RM' || b.deposit || ' deposit comes back.', 'Pinjaman.html');
  perform notify(b.owner_id, 'payment', 'Dispute settled', 'RM' || p_deduction || ' of the deposit goes to you. Ref ' || b.ref || '.', 'Pendapatan.html');
end $$;

revoke execute on function public.admin_disputes(uuid), public.resolve_dispute(uuid, numeric) from public, anon;
grant execute on function public.admin_disputes(uuid), public.resolve_dispute(uuid, numeric) to authenticated;
