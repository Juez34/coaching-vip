revoke all on function public.get_notification_push_preferences(uuid, text, uuid) from public, anon;
grant execute on function public.get_notification_push_preferences(uuid, text, uuid) to authenticated;
