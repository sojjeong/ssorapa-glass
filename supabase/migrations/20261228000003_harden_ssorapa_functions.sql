ALTER FUNCTION public.ssorapa_set_updated_at() SET search_path = public;
ALTER FUNCTION public.ssorapa_prevent_login_id_change() SET search_path = public;
REVOKE ALL ON FUNCTION public.handle_ssorapa_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_room_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_room_member(uuid) TO authenticated;
