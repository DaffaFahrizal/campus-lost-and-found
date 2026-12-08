-- =============================================================================
-- Safe Upgrade Migration: Clean up any legacy approval-queue columns/statuses
-- Safe to run on fresh installs as well as existing pre-instant-publish DBs.
-- =============================================================================

do $$
declare
  c record;
begin
  -- 1. Map any legacy lost_reports statuses before enforcing instant-publishing statuses
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'lost_reports'
  ) then
    -- Drop old check constraints on lost_reports.status so status remapping never violates them
    for c in
      select conname
      from pg_constraint con
      join pg_class rel on rel.oid = con.conrelid
      join pg_namespace nsp on nsp.oid = rel.relnamespace
      where nsp.nspname = 'public'
        and rel.relname = 'lost_reports'
        and con.contype = 'c'
        and pg_get_constraintdef(con.oid) ilike '%status%'
    loop
      execute format('alter table public.lost_reports drop constraint if exists %I', c.conname);
    end loop;

    update public.lost_reports
    set status = case
      when status in ('pending', 'pending_review', 'approved', 'published') then 'active'
      when status in ('rejected', 'removed') then 'archived'
      when status in ('active', 'resolved', 'archived') then status
      else 'active'
    end;

    update public.lost_reports
    set published_at = coalesce(published_at, created_at, now())
    where published_at is null;

    update public.lost_reports
    set is_hidden = false
    where is_hidden is null;

    alter table public.lost_reports
      drop column if exists approval_status,
      drop column if exists moderation_status,
      drop column if exists approved_at,
      drop column if exists approved_by,
      drop column if exists rejected_at,
      drop column if exists rejection_reason;

    alter table public.lost_reports
      alter column status set default 'active',
      add constraint lost_reports_status_check
        check (status in ('active', 'resolved', 'archived'));
  end if;

  -- 2. Map any legacy found_items statuses before enforcing instant-publishing statuses
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'found_items'
  ) then
    for c in
      select conname
      from pg_constraint con
      join pg_class rel on rel.oid = con.conrelid
      join pg_namespace nsp on nsp.oid = rel.relnamespace
      where nsp.nspname = 'public'
        and rel.relname = 'found_items'
        and con.contype = 'c'
        and pg_get_constraintdef(con.oid) ilike '%status%'
    loop
      execute format('alter table public.found_items drop constraint if exists %I', c.conname);
    end loop;

    update public.found_items
    set status = case
      when status in ('pending', 'pending_review', 'approved', 'published') then 'available'
      when status in ('rejected', 'removed') then 'archived'
      when status in ('available', 'claimed', 'returned', 'archived') then status
      else 'available'
    end;

    update public.found_items
    set published_at = coalesce(published_at, created_at, now())
    where published_at is null;

    update public.found_items
    set is_hidden = false
    where is_hidden is null;

    alter table public.found_items
      drop column if exists approval_status,
      drop column if exists moderation_status,
      drop column if exists approved_at,
      drop column if exists approved_by,
      drop column if exists rejected_at,
      drop column if exists rejection_reason;

    alter table public.found_items
      alter column status set default 'available',
      add constraint found_items_status_check
        check (status in ('available', 'claimed', 'returned', 'archived'));
  end if;
end $$;
