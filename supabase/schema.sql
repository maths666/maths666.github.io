-- Origin Community · Supabase 初始化脚本
-- 在 Supabase Dashboard → SQL Editor 中整段执行。

create extension if not exists pgcrypto;

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'admin'
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  legacy_author text,
  title text not null,
  excerpt text default '',
  content text not null default '',
  category text default '随笔',
  tags text[] not null default '{}',
  cover text default '',
  media jsonb not null default '[]'::jsonb,
  legacy boolean not null default false,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  author_role text not null default 'user',
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.favorites (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index if not exists idx_posts_published on public.posts(published_at desc);
create index if not exists idx_comments_post on public.comments(post_id, created_at);
create index if not exists idx_likes_post on public.post_likes(post_id);
create index if not exists idx_favorites_user on public.favorites(user_id);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.favorites enable row level security;

drop policy if exists "profiles are publicly readable" on public.profiles;
create policy "profiles are publicly readable" on public.profiles
  for select using (true);

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "posts are publicly readable" on public.posts;
create policy "posts are publicly readable" on public.posts
  for select using (true);

drop policy if exists "authenticated users create posts" on public.posts;
create policy "authenticated users create posts" on public.posts
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "owners or admins update posts" on public.posts;
create policy "owners or admins update posts" on public.posts
  for update using (auth.uid() = author_id or public.is_admin())
  with check (auth.uid() = author_id or public.is_admin());

drop policy if exists "owners or admins delete posts" on public.posts;
create policy "owners or admins delete posts" on public.posts
  for delete using (auth.uid() = author_id or public.is_admin());

drop policy if exists "comments are publicly readable" on public.comments;
create policy "comments are publicly readable" on public.comments
  for select using (true);

drop policy if exists "authenticated users create comments" on public.comments;
create policy "authenticated users create comments" on public.comments
  for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "owners or admins delete comments" on public.comments;
create policy "owners or admins delete comments" on public.comments
  for delete using (auth.uid() = author_id or public.is_admin());

drop policy if exists "likes are publicly readable" on public.post_likes;
create policy "likes are publicly readable" on public.post_likes
  for select using (true);

drop policy if exists "users manage own likes" on public.post_likes;
create policy "users manage own likes" on public.post_likes
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "favorites are readable by owner" on public.favorites;
create policy "favorites are readable by owner" on public.favorites
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "users manage own favorites" on public.favorites;
create policy "users manage own favorites" on public.favorites
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  desired_username text;
  desired_role text := 'user';
begin
  desired_username := coalesce(
    nullif(new.raw_user_meta_data ->> 'username', ''),
    split_part(new.email, '@', 1)
  );

  if lower(desired_username) = lower('Jiarui Zhu') then
    desired_role := 'admin';
  end if;

  insert into public.profiles (id, username, display_name, role)
  values (new.id, desired_username, desired_username, desired_role)
  on conflict (id) do update
    set display_name = excluded.display_name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can change roles.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media is publicly readable" on storage.objects;
create policy "media is publicly readable" on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists "users upload own media" on storage.objects;
create policy "users upload own media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owners or admins delete media" on storage.objects;
create policy "owners or admins delete media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );
