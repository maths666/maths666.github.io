-- Origin Community · Supabase 初始化脚本
-- 在 Supabase Dashboard → SQL Editor 中整段执行。

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text not null default '',
  gender text not null default '',
  age integer,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- 用户名大小写不敏感唯一，避免 Jiarui Zhu / jiarui zhu 重复注册。
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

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

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  author_name text,
  author_role text not null default 'user',
  legacy_author text,
  legacy_key text unique,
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

alter table public.posts add column if not exists author_name text;
alter table public.posts add column if not exists author_role text not null default 'user';
alter table public.posts add column if not exists legacy_key text;
create unique index if not exists posts_legacy_key_key on public.posts(legacy_key) where legacy_key is not null;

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
create index if not exists idx_favorites_post on public.favorites(post_id);
create index if not exists idx_favorites_user on public.favorites(user_id);

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.post_likes enable row level security;
alter table public.favorites enable row level security;

-- Supabase 新项目仍需显式授予表级权限；实际行级访问由下面的 RLS 策略控制。
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.posts, public.comments, public.post_likes, public.favorites to anon, authenticated;
grant insert, update, delete on public.profiles, public.posts, public.comments, public.post_likes, public.favorites to authenticated;

drop policy if exists "profiles are publicly readable" on public.profiles;
create policy "profiles are publicly readable" on public.profiles
  for select using (true);

drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id and role = 'user');

drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "posts are publicly readable" on public.posts;
create policy "posts are publicly readable" on public.posts
  for select using (true);

drop policy if exists "authenticated users create posts" on public.posts;
drop policy if exists "users create own posts and admins import legacy" on public.posts;
create policy "users create own posts and admins import legacy" on public.posts
  for insert to authenticated
  with check (
    auth.uid() = author_id
    or (public.is_admin() and legacy = true and author_id is null)
  );

drop policy if exists "owners or admins update posts" on public.posts;
create policy "owners or admins update posts" on public.posts
  for update to authenticated
  using (auth.uid() = author_id or public.is_admin())
  with check (auth.uid() = author_id or public.is_admin());

drop policy if exists "owners or admins delete posts" on public.posts;
create policy "owners or admins delete posts" on public.posts
  for delete to authenticated
  using (auth.uid() = author_id or public.is_admin());

drop policy if exists "comments are publicly readable" on public.comments;
create policy "comments are publicly readable" on public.comments
  for select using (true);

drop policy if exists "authenticated users create comments" on public.comments;
create policy "authenticated users create comments" on public.comments
  for insert to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "owners or admins delete comments" on public.comments;
create policy "owners or admins delete comments" on public.comments
  for delete to authenticated
  using (auth.uid() = author_id or public.is_admin());

drop policy if exists "likes are publicly readable" on public.post_likes;
create policy "likes are publicly readable" on public.post_likes
  for select using (true);

drop policy if exists "users manage own likes" on public.post_likes;
create policy "users manage own likes" on public.post_likes
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 收藏数在帖子卡片公开展示；仅本人可新增/删除自己的收藏关系。
drop policy if exists "favorites are readable by owner" on public.favorites;
drop policy if exists "favorites are publicly readable" on public.favorites;
create policy "favorites are publicly readable" on public.favorites
  for select using (true);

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
  desired_username := trim(coalesce(
    nullif(new.raw_user_meta_data ->> 'username', ''),
    split_part(new.email, '@', 1)
  ));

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

-- 重要：本站使用“用户名 + 密码”登录，前端会把用户名映射为合成邮箱。
-- 请在 Supabase Dashboard → Authentication → Providers → Email 中关闭
-- “Confirm email”，否则新注册用户需要邮箱验证后才能登录。

-- 2026-12-30：个人资料扩展、互相关注和私信。
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists gender text not null default '';
alter table public.profiles add column if not exists age integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_age_range'
  ) then
    alter table public.profiles
      add constraint profiles_age_range check (age is null or (age between 1 and 120));
  end if;
end $$;

create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_follows_follower on public.follows(follower_id, created_at desc);
create index if not exists idx_follows_following on public.follows(following_id, created_at desc);
create index if not exists idx_dm_sender on public.direct_messages(sender_id, created_at);
create index if not exists idx_dm_recipient on public.direct_messages(recipient_id, created_at);
create index if not exists idx_dm_pair on public.direct_messages(least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at);

alter table public.follows enable row level security;
alter table public.direct_messages enable row level security;

grant select on public.follows, public.direct_messages to anon, authenticated;
grant insert, delete on public.follows to authenticated;
grant insert on public.direct_messages to authenticated;

drop policy if exists "follows are publicly readable" on public.follows;
create policy "follows are publicly readable" on public.follows
  for select using (true);

drop policy if exists "users create own follows" on public.follows;
create policy "users create own follows" on public.follows
  for insert to authenticated
  with check (auth.uid() = follower_id and follower_id <> following_id);

drop policy if exists "users delete own follows" on public.follows;
create policy "users delete own follows" on public.follows
  for delete to authenticated
  using (auth.uid() = follower_id);

drop policy if exists "participants read own messages" on public.direct_messages;
create policy "participants read own messages" on public.direct_messages
  for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

drop policy if exists "senders create messages" on public.direct_messages;
create policy "senders create messages" on public.direct_messages
  for insert to authenticated
  with check (auth.uid() = sender_id and sender_id <> recipient_id);
