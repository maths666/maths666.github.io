-- v804：管理员置顶帖子
-- 在 Supabase SQL Editor 中执行一次。

alter table public.posts
  add column if not exists is_pinned boolean not null default false,
  add column if not exists pinned_at timestamptz;

create index if not exists idx_posts_pinned
  on public.posts (is_pinned desc, pinned_at desc nulls last, published_at desc);

-- 仅允许管理员通过 RPC 设置置顶，避免普通用户直接改写置顶字段。
create or replace function public.set_post_pinned(
  p_post_id uuid,
  p_pinned boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can pin posts'
      using errcode = '42501';
  end if;

  update public.posts
  set
    is_pinned = p_pinned,
    pinned_at = case when p_pinned then now() else null end,
    updated_at = now()
  where id = p_post_id;
end;
$$;

revoke all on function public.set_post_pinned(uuid, boolean) from public;
grant execute on function public.set_post_pinned(uuid, boolean) to authenticated;

-- 数据库层保护：非管理员不能通过普通 update 修改置顶状态。
create or replace function public.guard_post_pin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.is_pinned is distinct from old.is_pinned
    or new.pinned_at is distinct from old.pinned_at
  ) and not public.is_admin() then
    raise exception 'Only administrators can change pin fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_post_pin_fields on public.posts;
create trigger trg_guard_post_pin_fields
  before update on public.posts
  for each row
  execute function public.guard_post_pin_fields();
