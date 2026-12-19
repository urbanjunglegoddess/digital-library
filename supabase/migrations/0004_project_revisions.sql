-- The owner and project together form a namespace. Existing revisions are immutable.
create table public.project_revisions (
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id text not null check (project_id ~ '^[a-zA-Z0-9-]{1,80}$' and project_id <> 'example'),
  version integer not null check (version > 0),
  created_at timestamptz not null default now(),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ? 'id' and snapshot->>'id' is not null and snapshot->>'id' = project_id
    and octet_length(snapshot::text) <= 1048576
  ),
  primary key (owner_id, project_id, version)
);
alter table public.project_revisions enable row level security;
revoke all on public.project_revisions from public, anon, authenticated;
grant select, delete on public.project_revisions to authenticated;
grant insert (project_id, version, snapshot) on public.project_revisions to authenticated;
create policy read_own_revisions on public.project_revisions for select to authenticated using ((select auth.uid()) = owner_id);
create policy save_own_revisions on public.project_revisions for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy remove_own_revisions on public.project_revisions for delete to authenticated using ((select auth.uid()) = owner_id);
