-- Origin Community 6.0：邮箱绑定、主页装扮与收藏隐私
-- 在 Supabase SQL Editor 中执行。

create extension if not exists pgcrypto;

alter table public.profiles add column if not exists cover_url text not null default '';
alter table public.profiles add column if not exists contact_email text not null default '';
alter table public.profiles add column if not exists email_verified boolean not null default false;
alter table public.profiles add column if not exists favorites_public boolean not null default false;

-- 新邮箱注册用户可继续使用“用户名 + 密码”登录。
-- 该函数只在用户名和密码校验通过后返回对应 auth.users.email。
create or replace function public.login_by_username(
  p_username text,
  p_password text
)
returns text
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_email text;
begin
  select u.email
    into v_email
  from auth.users u
  join public.profiles p on p.id = u.id
  where lower(p.username) = lower(trim(p_username))
    and u.encrypted_password = crypt(p_password, u.encrypted_password)
  limit 1;

  if v_email is null then
    raise exception 'INVALID_CREDENTIALS';
  end if;

  return v_email;
end;
$$;

revoke all on function public.login_by_username(text, text) from public;
grant execute on function public.login_by_username(text, text) to anon, authenticated;

-- 收藏计数仍可公开，但收藏夹列表是否在 UI 中展示由 favorites_public 控制。
-- 若后续需要数据库级私有化，应将 favorites SELECT 改为仅本人，并新增公开计数视图。
