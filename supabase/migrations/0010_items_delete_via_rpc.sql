-- Owners remove items through delete_item() only, so a direct delete
-- can no longer wipe a renter's bookings through the cascade.
drop policy if exists items_delete on public.items;
