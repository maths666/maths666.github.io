# Origin Community

现代化个人博客 / 社区单页应用，已迁移原 Jekyll 博客的 104 篇文章与图片资源。

## 功能

- 响应式现代 UI，支持桌面和移动端
- 用户名 + 密码注册、登录、退出
- `Jiarui Zhu` 自动识别为管理员，可删除任意帖子和评论
- 发帖、Markdown 正文、分类标签、搜索
- 评论、点赞、收藏、个人主页
- 图片 / 视频上传（云端模式使用 Supabase Storage；未配置时使用 IndexedDB）
- 本地天气（Open-Meteo，无需密钥，支持定位）
- 内置 AI 助手入口（可使用兼容 OpenAI 的接口）
- yukaidi 云盘快捷入口
- 原网站 favicon 与 `img/` 资源

## 本地预览

```bash
python -m http.server 8123
# 打开 http://127.0.0.1:8123
```

## 数据模式

未配置 Supabase 时，站点运行在浏览器演示模式：账号、帖子、评论、点赞和收藏保存在当前浏览器，上传的媒体保存在 IndexedDB。该模式不需要后端，但不同访客和设备之间不共享数据。

要让所有用户共享账号、帖子、评论、点赞、收藏和媒体，请执行：

1. 在 Supabase 创建项目。
2. 打开 SQL Editor，整段执行最新的 `supabase/schema.sql`。
3. 在 Authentication → Providers → Email 中关闭 “Confirm email”（本站使用用户名映射的合成邮箱登录）。
4. 将 Project URL 和 anon public key 填入 `assets/config.js` 的 `supabaseUrl`、`supabaseAnonKey`。
5. 发布站点后，用精确用户名 `Jiarui Zhu` 注册并登录；进入“我的”页面，点击“同步旧博客文章到云端”导入 104 篇旧文。

管理员用户名必须精确为 `Jiarui Zhu`。演示模式下首次注册该用户名即获得管理员角色；云端模式由数据库触发器写入 `admin` 角色，前端只负责展示，真正的删除和导入权限由 RLS 与数据库函数校验。

> 不要把 `service_role` key 放入前端或 GitHub。浏览器端只能使用 `anon public` key。

## 旧文迁移

`tools/generate-seed.mjs` 会读取原仓库 `_posts/`，生成：

- `assets/seed-posts.js`
- `supabase/legacy-posts.json`

重新生成：

```bash
node tools/generate-seed.mjs ../maths666.github.io-master
```

## GitHub Pages

仓库为 `maths666/maths666.github.io`，默认分支 `master`。根目录包含 `.nojekyll`，推送后 GitHub Pages 会直接发布静态文件。

部署脚本通过 GitHub Git Data API 创建一个全新文件树提交，不会在工作区保留旧 Jekyll 文件；旧提交仍存在于 Git 历史中，可随时回滚。

```powershell
$env:GITHUB_TOKEN="你的 Token"
node tools/deploy-github.mjs
```

Token 需要仓库 Contents 读写权限。不要把 Token 写入文件或提交到仓库。
