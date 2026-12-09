-- Owner removes a listing without wiping anyone's rental history.
-- Active rental: refused. Past rentals: the listing is hidden instead of deleted.
alter table public.items add column if not exists removed_at timestamptz;

create or replace function public.delete_item(p_item uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select owner_id into v_owner from items where id = p_item;
  if v_owner is null then raise exception 'Item not found.'; end if;
  if v_owner <> auth.uid() then raise exception 'Only the owner can remove this item.'; end if;
  if exists (select 1 from bookings where item_id = p_item
             and status in ('requested', 'accepted', 'paid', 'picked_up', 'disputed')) then
    raise exception 'This item has an active rental. Finish or cancel it first.';
  end if;
  if exists (select 1 from bookings where item_id = p_item) then
    update items set hidden = true, available = false, removed_at = now() where id = p_item;
    delete from favourites where item_id = p_item;
    return 'hidden';
  end if;
  delete from items where id = p_item;
  return 'deleted';
end;
$$;

revoke execute on function public.delete_item(uuid) from public, anon;
grant execute on function public.delete_item(uuid) to authenticated;
