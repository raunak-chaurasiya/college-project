-- Phase 7: Faculty administration controls (registration toggle + admin audit log).

alter table public.contests
  add column if not exists registration_open boolean not null default true;

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created
  on public.admin_audit_logs (created_at desc);

create index if not exists idx_admin_audit_logs_entity
  on public.admin_audit_logs (entity_type, entity_id);

alter table public.admin_audit_logs enable row level security;

drop policy if exists "admins manage audit logs" on public.admin_audit_logs;
create policy "admins manage audit logs"
  on public.admin_audit_logs for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.admin_audit_logs from anon, authenticated;
grant select, insert on public.admin_audit_logs to authenticated;
grant all on public.admin_audit_logs to service_role;
