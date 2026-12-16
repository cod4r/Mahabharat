create table if not exists public.site_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id integer primary key check (id between 1 and 18),
  roman text not null,
  label text not null,
  yoga text not null default '',
  heading text not null,
  description text not null default '',
  shloka text not null default '',
  translation text not null default '',
  image text not null default '',
  audio text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.site_admins enable row level security;
alter table public.chapters enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_admin() from public, anon;
grant execute on function public.is_site_admin() to authenticated;

revoke all on public.site_admins from anon, authenticated;
revoke all on public.chapters from anon, authenticated;
grant select on public.chapters to anon, authenticated;
grant insert, update, delete on public.chapters to authenticated;

drop policy if exists "Public can read chapters" on public.chapters;
create policy "Public can read chapters"
  on public.chapters for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage chapters" on public.chapters;
create policy "Admins can manage chapters"
  on public.chapters for all
  to authenticated
  using ((select public.is_site_admin()))
  with check ((select public.is_site_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'gita-media',
  'gita-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read Gita media" on storage.objects;
create policy "Public can read Gita media"
  on storage.objects for select
  to public
  using (bucket_id = 'gita-media');

drop policy if exists "Admins can upload Gita media" on storage.objects;
create policy "Admins can upload Gita media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'gita-media' and (select public.is_site_admin()));

drop policy if exists "Admins can update Gita media" on storage.objects;
create policy "Admins can update Gita media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'gita-media' and (select public.is_site_admin()))
  with check (bucket_id = 'gita-media' and (select public.is_site_admin()));

drop policy if exists "Admins can delete Gita media" on storage.objects;
create policy "Admins can delete Gita media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'gita-media' and (select public.is_site_admin()));

create or replace function public.set_chapter_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists chapters_set_updated_at on public.chapters;
create trigger chapters_set_updated_at
  before update on public.chapters
  for each row execute function public.set_chapter_updated_at();
