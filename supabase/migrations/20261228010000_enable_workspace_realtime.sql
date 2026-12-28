create or replace function public.set_user_workspace_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

drop trigger if exists set_user_workspace_updated_at on public.user_workspaces;

create trigger set_user_workspace_updated_at
  before update on public.user_workspaces
  for each row
  execute function public.set_user_workspace_updated_at();

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_workspaces'
  ) then
    alter publication supabase_realtime add table public.user_workspaces;
  end if;
end;
$$;
