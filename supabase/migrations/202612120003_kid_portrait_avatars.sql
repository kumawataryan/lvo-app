-- Kid avatars are now child portraits ("boys-01-sunny", "girls-02-luna") instead of the twelve animal ids.
-- The app checks the exact list; the database only checks the shape, so new portraits need no migration.
alter table public.kids drop constraint if exists kids_avatar_check;
alter table public.kids add constraint kids_avatar_check check (avatar ~ '^[a-z0-9-]{1,40}$');

-- The save function carries its own copy of the old list. Swap just that check, leaving the rest as deployed.
do $$
declare
  old_check constant text := $c$(kid->>'avatar') not in ('fox', 'bear', 'bunny', 'lion', 'panda', 'frog', 'koala', 'cat', 'dog', 'owl', 'unicorn', 'dino')$c$;
  new_check constant text := $c$coalesce(kid->>'avatar', '') !~ '^[a-z0-9-]{1,40}$'$c$;
  definition text;
begin
  select pg_get_functiondef(p.oid) into definition
  from pg_proc p
  where p.oid = 'public.complete_family_onboarding(text, jsonb)'::regprocedure;

  if position(old_check in definition) = 0 then
    raise exception 'complete_family_onboarding no longer has the expected avatar check';
  end if;
  execute replace(definition, old_check, new_check);
end $$;
