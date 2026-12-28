alter table public.user_workspaces
  add column if not exists revision bigint not null default 1;

create or replace function public.save_user_workspace(
  p_data jsonb,
  p_expected_revision bigint
)
returns table (
  data jsonb,
  updated_at timestamptz,
  revision bigint,
  saved boolean
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'An authenticated user is required to save a workspace.'
      using errcode = '42501';
  end if;

  if p_expected_revision is null then
    return query
      insert into public.user_workspaces as current_workspace (user_id, data)
      values (v_user_id, p_data)
      on conflict (user_id) do nothing
      returning current_workspace.data, current_workspace.updated_at, current_workspace.revision, true;
  else
    return query
      update public.user_workspaces as current_workspace
      set data = p_data,
          revision = current_workspace.revision + 1
      where current_workspace.user_id = v_user_id
        and current_workspace.revision = p_expected_revision
      returning current_workspace.data, current_workspace.updated_at, current_workspace.revision, true;
  end if;

  if not found then
    return query
      select current_workspace.data, current_workspace.updated_at, current_workspace.revision, false
      from public.user_workspaces as current_workspace
      where current_workspace.user_id = v_user_id;
  end if;
end;
$$;

revoke all on function public.save_user_workspace(jsonb, bigint) from public, anon;
grant execute on function public.save_user_workspace(jsonb, bigint) to authenticated;
