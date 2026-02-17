-- Run this in your Supabase project's SQL editor.

create extension if not exists pgcrypto;

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  url text not null,
  title text not null,
  created_at timestamptz not null default now()
);

alter table public.bookmarks enable row level security;

-- Read your own bookmarks
create policy "bookmarks_select_own"
on public.bookmarks
for select
to authenticated
using (user_id = auth.uid());

-- Insert your own bookmarks
create policy "bookmarks_insert_own"
on public.bookmarks
for insert
to authenticated
with check (user_id = auth.uid());

-- Delete your own bookmarks
create policy "bookmarks_delete_own"
on public.bookmarks
for delete
to authenticated
using (user_id = auth.uid());

-- Enable realtime for this table (required for postgres_changes)
do $$
begin
  alter publication supabase_realtime add table public.bookmarks;
exception
  when duplicate_object then
    null;
end $$;

