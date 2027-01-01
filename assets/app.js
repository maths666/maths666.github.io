(() => {
  'use strict';

  const CFG = window.ORIGIN_CONFIG || {};
  const DB_KEY = 'origin_community_db_v4';
  const SESSION_KEY = 'origin_community_session_v4';
  const THEME_KEY = 'origin_theme';
  const PENDING_REGISTER_KEY = 'origin_pending_register_v8';
  const ADMIN_NAME = 'Jiarui Zhu';
  const CLOUD_URL = CFG.cloudDriveUrl || 'https://silver.yukaidi.com/';
  const SUPABASE_URL = CFG.supabaseUrl || '';
  const SUPABASE_ANON_KEY = CFG.supabaseAnonKey || '';
  const CLOUD_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
  let sb = null;
  let cloudReady = false;
  let cloudBootError = '';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const uid = (prefix = 'id') => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  const escapeHtml = value => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const escapeAttr = value => encodeURI(String(value ?? ''));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
    explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4.5 14.5-4.5 16 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.2 4.5 4.5 0 0 0 7 18Z"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"/><path d="m9 12 2 2 4-4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5L5 20"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 2.6 14H2.5a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 2.6V2.5a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    arrowBack: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    heart: '<path d="M19.5 5.5a5 5 0 0 0-7.1 0L12 6l-.4-.5a5 5 0 1 0-7.1 7.1L12 20l7.5-7.4a5 5 0 0 0 0-7.1Z"/>',
    comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>',
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.53.85l10.2-6.5a1 1 0 0 0 0-1.7L9.53 4.65A1 1 0 0 0 8 5.5Z"/>',
    pause: '<path d="M8 5h3v14H8zM13 5h3v14h-3Z"/>',
    volume: '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z"/><path d="M16 9.5a3.8 3.8 0 0 1 0 5"/><path d="M18.4 7a7.2 7.2 0 0 1 0 10"/>',
    mute: '<path d="M4 9.5v5h3.5L13 19V5L7.5 9.5H4Z"/><path d="m16 9.5 5 5m0-5-5 5"/>',
    fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    pin: '<path d="M9 3h6l-1 7 3 3v2H7v-2l3-3-1-7Z"/><path d="M12 15v6"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1L3.2 9.4l6.1-.9Z"/>',
    location: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    rain: '<path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 6.2 4.5 4.5 0 0 0 7 15Z"/><path d="m8 18-1 3m5-3-1 3m5-3-1 3"/>',
    snow: '<path d="M7 14h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 5.2 4.5 4.5 0 0 0 7 14Z"/><path d="M8 18h.01M12 20h.01M16 18h.01"/>',
    storm: '<path d="M7 15h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 6.2 4.5 4.5 0 0 0 7 15Z"/><path d="m12 14-2 4h3l-2 4"/>',
    alert: '<path d="M12 3 2.5 20h19Z"/><path d="M12 10v4m0 3h.01"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  function icon(name, cls = 'icon-svg') {
    const body = ICON_PATHS[name] || ICON_PATHS.settings;
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  }

  function formatDate(input) {
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) return '未知时间';
    return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(d);
  }
  function timeAgo(input) {
    const d = new Date(input).getTime();
    if (!Number.isFinite(d)) return '';
    const diff = Date.now() - d;
    const min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return `${min} 分钟前`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h} 小时前`;
    const days = Math.floor(h / 24);
    if (days < 30) return `${days} 天前`;
    return formatDate(input);
  }
  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || '?').slice(0, 2).toUpperCase();
  }
  function coverUrl(cover) {
    if (!cover) return '';
    if (/^(https?:|data:|blob:|media:)/i.test(cover)) return cover;
    return encodeURI(cover.replace(/^\//, ''));
  }
  function categoryEmoji(cat = '') {
    const text = String(cat).toLowerCase();
    if (/生活|日常|holiday|summer|节日/.test(text)) return '🌿';
    if (/js|java|code|编程|技术|web|react/.test(text)) return '💻';
    if (/math|数学|算法|data|cs/.test(text)) return '📐';
    if (/music|音乐|歌/.test(text)) return '🎵';
    if (/video|视频|电影/.test(text)) return '🎬';
    if (/云盘|pan|文件/.test(text)) return '☁️';
    return '✨';
  }

  function weatherIconName(code) {
    if (code === 0 || code === 1) return 'sun';
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'rain';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
    if ([95, 96, 99].includes(code)) return 'storm';
    return 'cloud';
  }

  function renderPostContent(content) {
    const text = String(content || '');
    const markdownLike = /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>|```|\|)|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*/m.test(text);
    let html;
    if (markdownLike && window.marked) {
      if (window.marked.setOptions) window.marked.setOptions({ gfm: true, breaks: true });
      html = window.marked.parse(text);
    } else {
      html = escapeHtml(text)
        .replace(/(https?:\/\/[^\s<]+)/g, url => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`)
        .replace(/\n/g, '<br>');
    }
    if (window.DOMPurify) {
      return window.DOMPurify.sanitize(html, { ADD_ATTR: ['target', 'rel', 'controls', 'playsinline'] });
    }
    return html;
  }

  async function sha256(text) {
    const bytes = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function hashPassword(password, salt) {
    return sha256(`origin-community:${salt}:${password}`);
  }

  function seedPosts() {
    return (window.ORIGIN_SEED_POSTS || []).map(p => ({
      media: [],
      tags: [],
      ...p,
      authorId: p.authorId || null,
      authorName: p.authorName || ADMIN_NAME,
      authorRole: (p.authorName || ADMIN_NAME).trim().toLowerCase() === ADMIN_NAME.toLowerCase() ? 'admin' : 'legacy',
      legacy: true
    }));
  }

  function loadDB() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch { db = null; }
    if (!db || typeof db !== 'object') db = {};
    db.users = Array.isArray(db.users) ? db.users : [];
    db.posts = Array.isArray(db.posts) ? db.posts : [];
    db.comments = Array.isArray(db.comments) ? db.comments : [];
    db.likes = Array.isArray(db.likes) ? db.likes : [];
    db.favorites = Array.isArray(db.favorites) ? db.favorites : [];
    db.follows = Array.isArray(db.follows) ? db.follows : [];
    db.messages = Array.isArray(db.messages) ? db.messages : [];
    db.settings = db.settings || {};

    const seeds = seedPosts();
    const existing = new Set(db.posts.map(p => p.id));
    let changed = false;
    for (const p of seeds) {
      if (!existing.has(p.id)) {
        db.posts.push(p);
        changed = true;
      }
    }
    if (changed || !localStorage.getItem(DB_KEY)) saveDB(db);
    return db;
  }
  function saveDB(next = db) {
    if (cloudReady) return;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(next));
    } catch (err) {
      console.error(err);
      toast('浏览器存储空间不足，图片/视频建议控制大小或接入云端存储。', 'error');
    }
  }

  let db = loadDB();
  let currentUser = null;
  try {
    const sid = localStorage.getItem(SESSION_KEY);
    currentUser = sid ? db.users.find(u => u.id === sid) || null : null;
  } catch { currentUser = null; }

  function isAdmin(user = currentUser) {
    return !!user && (user.role === 'admin' || user.username?.trim().toLowerCase() === ADMIN_NAME.toLowerCase());
  }
  function ensureAdminRole(user) {
    if (user && user.username?.trim().toLowerCase() === ADMIN_NAME.toLowerCase() && user.role !== 'admin') {
      user.role = 'admin';
      saveDB();
    }
    return user;
  }
  if (currentUser) ensureAdminRole(currentUser);

  function usernameToEmail(username) {
    const normalized = String(username || '').trim().toLowerCase();
    return sha256(`origin-supabase-auth:v1:${normalized}`)
      .then(hash => `u_${hash.slice(0, 40)}@users.origin.local`);
  }

  function isSyntheticEmail(email) {
    const value = String(email || '').toLowerCase();
    return !value || value.endsWith('@users.origin.local') || value.endsWith('@example.com');
  }

  function mapProfile(row) {
    if (!row) return null;
    return {
      id: row.id,
      username: row.username || row.display_name || '社区成员',
      displayName: row.display_name || row.username || '社区成员',
      avatarUrl: row.avatar_url || '',
      coverUrl: row.cover_url || '',
      age: row.age ?? null,
      gender: row.gender || '',
      bio: row.bio || '',
      favoritesPublic: row.favorites_public === true,
      contactEmail: row.contact_email || '',
      emailVerified: row.email_verified === true,
      role: row.role || 'user',
      createdAt: row.created_at
    };
  }

  function mapFollow(row) {
    return {
      id: row.id,
      followerId: row.follower_id,
      followingId: row.following_id,
      createdAt: row.created_at
    };
  }

  function mapMessage(row) {
    return {
      id: row.id,
      senderId: row.sender_id,
      recipientId: row.recipient_id,
      content: row.content || '',
      createdAt: row.created_at
    };
  }

  function mapPost(row) {
    return {
      id: row.id,
      authorId: row.author_id || null,
      authorName: row.author_name || row.legacy_author || '匿名',
      authorRole: row.author_role || (row.legacy ? 'legacy' : 'user'),
      legacyAuthor: row.legacy_author || '',
      legacyKey: row.legacy_key || '',
      title: row.title || '',
      excerpt: row.excerpt || '',
      content: row.content || '',
      category: row.category || '随笔',
      tags: Array.isArray(row.tags) ? row.tags : [],
      cover: row.cover || '',
      media: Array.isArray(row.media) ? row.media : [],
      legacy: !!row.legacy,
      isPinned: row.is_pinned === true,
      pinnedAt: row.pinned_at || null,
      publishedAt: row.published_at || row.created_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at || row.created_at
    };
  }

  function mapComment(row) {
    return {
      id: row.id,
      postId: row.post_id,
      userId: row.author_id || null,
      authorName: row.author_name || '匿名',
      authorRole: row.author_role || 'user',
      content: row.content || '',
      createdAt: row.created_at
    };
  }

  function ensureCloudClient() {
    if (!CLOUD_ENABLED) return null;
    if (!sb) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
    }
    return sb;
  }

  async function syncCloud() {
    const client = ensureCloudClient();
    if (!client) return false;

    const sessionResult = await client.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    const authUser = sessionResult.data.session?.user || null;

    let profile = null;
    if (authUser) {
      const profileResult = await client
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();
      if (profileResult.error) throw profileResult.error;
      profile = mapProfile(profileResult.data);
    }

    const [profilesResult, postsResult, commentsResult, likesResult, favoritesResult, followsResult, messagesResult] = await Promise.all([
      client.from('profiles').select('*').order('created_at', { ascending: true }).limit(5000),
      client.from('posts').select('*').order('published_at', { ascending: false }).limit(1000),
      client.from('comments').select('*').order('created_at', { ascending: true }).limit(5000),
      client.from('post_likes').select('post_id,user_id,created_at').limit(20000),
      client.from('favorites').select('post_id,user_id,created_at').limit(20000),
      client.from('follows').select('*').limit(50000),
      authUser
        ? client.from('direct_messages').select('*').or(`sender_id.eq.${authUser.id},recipient_id.eq.${authUser.id}`).order('created_at', { ascending: true }).limit(20000)
        : Promise.resolve({ data: [], error: null })
    ]);

    if (profilesResult.error) throw profilesResult.error;
    if (postsResult.error) throw postsResult.error;
    if (commentsResult.error) throw commentsResult.error;
    if (likesResult.error) throw likesResult.error;
    if (favoritesResult.error) throw favoritesResult.error;
    if (followsResult.error) throw followsResult.error;
    if (messagesResult.error) throw messagesResult.error;

    db.users = (profilesResult.data || []).map(mapProfile);
    db.posts = (postsResult.data || []).map(mapPost);
    db.comments = (commentsResult.data || []).map(mapComment);
    db.likes = (likesResult.data || []).map(row => ({
      postId: row.post_id,
      userId: row.user_id,
      createdAt: row.created_at
    }));
    db.favorites = (favoritesResult.data || []).map(row => ({
      postId: row.post_id,
      userId: row.user_id,
      createdAt: row.created_at
    }));
    db.follows = (followsResult.data || []).map(mapFollow);
    db.messages = (messagesResult.data || []).map(mapMessage);

    currentUser = authUser ? {
      id: authUser.id,
      username: profile?.username || authUser.user_metadata?.username || authUser.email?.split('@')[0] || '社区成员',
      displayName: profile?.displayName || profile?.username || authUser.user_metadata?.display_name || '社区成员',
      avatarUrl: profile?.avatarUrl || '',
      coverUrl: profile?.coverUrl || authUser.user_metadata?.cover_url || '',
      age: profile?.age ?? null,
      gender: profile?.gender || '',
      bio: profile?.bio || '',
      favoritesPublic: profile?.favoritesPublic ?? (authUser.user_metadata?.favorites_public === true),
      email: authUser.email || '',
      contactEmail: profile?.contactEmail || authUser.user_metadata?.contact_email || authUser.email || '',
      emailVerified: (profile?.emailVerified === true)
        || (authUser.user_metadata?.email_verified === true)
        || (!isSyntheticEmail(authUser.email) && !!authUser.email_confirmed_at),
      role: profile?.role || 'user',
      createdAt: profile?.createdAt || authUser.created_at
    } : null;

    if (currentUser && isAdmin(currentUser) && currentUser.role !== 'admin') {
      currentUser.role = 'admin';
    }

    cloudReady = true;
    cloudBootError = '';
    return true;
  }

  const mediaDB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((resolve, reject) => {
        const req = indexedDB.open('origin_media_db', 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
        };
        req.onsuccess = () => { this.db = req.result; resolve(this.db); };
        req.onerror = () => reject(req.error);
      });
    },
    async put(blob) {
      const d = await this.open();
      const id = uid('media');
      return new Promise((resolve, reject) => {
        const tx = d.transaction('blobs', 'readwrite');
        tx.objectStore('blobs').put(blob, id);
        tx.oncomplete = () => resolve(id);
        tx.onerror = () => reject(tx.error);
      });
    },
    async get(id) {
      const d = await this.open();
      return new Promise((resolve, reject) => {
        const tx = d.transaction('blobs', 'readonly');
        const req = tx.objectStore('blobs').get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    }
  };

  let searchQuery = '';
  let activeTag = '';
  let pendingFiles = [];
  let pendingPostCoverFile = null;
  let pendingPostCoverUrl = '';
  let captchaPassed = false;
  let profileAvatarFile = null;
  let profileCoverFile = null;
  let profileTab = 'works';
  let emailCodeSending = false;
  let emailVerifying = false;
  let registerLinkSending = false;
  let registerStage = 'email';
  let aiBusy = false;
  let weatherCache = null;

  function toast(message, type = 'success') {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-8px)';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function parseRoute() {
    const hash = location.hash.replace(/^#/, '') || '/';
    const [path, query] = hash.split('?');
    const parts = path.split('/').filter(Boolean);
    return { path, parts, query: new URLSearchParams(query || '') };
  }
  function go(hash) { location.hash = hash; }

  function postById(id) { return db.posts.find(p => p.id === id); }
  function commentsFor(postId) {
    return db.comments.filter(c => c.postId === postId).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }
  function likeCount(postId) { return db.likes.filter(x => x.postId === postId).length; }
  function favCount(postId) { return db.favorites.filter(x => x.postId === postId).length; }
  function commentCount(postId) { return db.comments.filter(x => x.postId === postId).length; }
  function hasLiked(postId) { return currentUser && db.likes.some(x => x.postId === postId && x.userId === currentUser.id); }
  function hasFaved(postId) { return currentUser && db.favorites.some(x => x.postId === postId && x.userId === currentUser.id); }
  function userById(id) { return db.users.find(u => u.id === id) || null; }
  function profileName(id, fallback = '社区成员') { return userById(id)?.displayName || userById(id)?.username || fallback; }
  function sameAuthorName(left, right) {
    return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
  }
  function postBelongsToUser(post, user) {
    if (!post || !user) return false;
    if (post.authorId && user.id && post.authorId === user.id) return true;
    return [user.username, user.displayName].some(name =>
      sameAuthorName(post.authorName, name) || sameAuthorName(post.legacyAuthor, name)
    );
  }
  function authorUserId(post) {
    if (!post) return '';
    if (post.authorId) return post.authorId;
    const matched = db.users.find(u => [u.username, u.displayName].some(name =>
      sameAuthorName(post.authorName, name) || sameAuthorName(post.legacyAuthor, name)
    ));
    return matched?.id || '';
  }
  function isFollowing(targetId) {
    return !!currentUser && !!targetId && db.follows.some(f => f.followerId === currentUser.id && f.followingId === targetId);
  }
  function isMutualFollow(targetId) {
    return !!currentUser && isFollowing(targetId) && db.follows.some(f => f.followerId === targetId && f.followingId === currentUser.id);
  }
  function followerCount(userId) { return db.follows.filter(f => f.followingId === userId).length; }
  function followingCount(userId) { return db.follows.filter(f => f.followerId === userId).length; }
  function conversationWith(userId) {
    if (!currentUser || !userId) return [];
    return db.messages
      .filter(m => (m.senderId === currentUser.id && m.recipientId === userId) || (m.senderId === userId && m.recipientId === currentUser.id))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }
  function conversationPartners() {
    if (!currentUser) return [];
    const ids = new Set();
    db.messages.forEach(m => {
      if (m.senderId === currentUser.id) ids.add(m.recipientId);
      if (m.recipientId === currentUser.id) ids.add(m.senderId);
    });
    return [...ids].map(id => {
      const messages = conversationWith(id);
      return { user: userById(id), last: messages[messages.length - 1] };
    }).filter(x => x.user).sort((a, b) => new Date(b.last?.createdAt || 0) - new Date(a.last?.createdAt || 0));
  }

  function visiblePosts() {
    const q = searchQuery.trim().toLowerCase();
    let list = [...db.posts].sort((a, b) => {
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1;
      if (a.isPinned && b.isPinned) {
        const pinnedDiff = new Date(b.pinnedAt || b.updatedAt || 0) - new Date(a.pinnedAt || a.updatedAt || 0);
        if (pinnedDiff) return pinnedDiff;
      }
      return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt);
    });
    if (activeTag) list = list.filter(p => (p.tags || []).some(t => t.toLowerCase() === activeTag.toLowerCase()) || p.category === activeTag);
    if (q) {
      list = list.filter(p => [p.title, p.excerpt, p.content, p.authorName, p.category, ...(p.tags || [])]
        .join(' ').toLowerCase().includes(q));
    }
    return list;
  }
  function allTags() {
    const map = new Map();
    db.posts.forEach(p => {
      [p.category, ...(p.tags || [])].filter(Boolean).forEach(t => map.set(t, (map.get(t) || 0) + 1));
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18);
  }

  function avatarHtml(name, cls = 'avatar', avatarUrl = '') {
    const url = String(avatarUrl || '').trim();
    if (url) {
      return `<div class="${cls}" aria-hidden="true"><img src="${escapeAttr(url)}" alt="${escapeHtml(name || '用户头像')}" loading="lazy"></div>`;
    }
    return `<div class="${cls}" aria-hidden="true">${escapeHtml(initials(name))}</div>`;
  }
  function avatarForUser(userOrId, cls = 'avatar') {
    const user = typeof userOrId === 'object' ? userOrId : userById(userOrId);
    const name = user?.displayName || user?.username || (typeof userOrId === 'string' ? '社区成员' : userOrId);
    return avatarHtml(name, cls, user?.avatarUrl);
  }
  function fallbackCoverInner(post = {}) {
    const category = post.category || '文章';
    const character = String(post.title || category || '文').trim().slice(0, 1).toUpperCase();
    return `<span class="cover-cat">${escapeHtml(category)}</span><span class="cover-index">${escapeHtml(character)}</span>`;
  }
  function coverHtml(post, large = false) {
    const media = (post.media || []).find(m => m.type?.startsWith('image/'));
    const src = coverUrl(post.cover);
    const sizeClass = large ? 'detail-cover' : 'post-cover';
    if (src) {
      return `<div class="${sizeClass}"><img src="${escapeAttr(src)}" alt="${escapeHtml(post.title)}" loading="lazy" onerror="window.App && App.coverImageError(this, ${JSON.stringify(post.category || '文章')}, ${JSON.stringify(post.title || '')})"></div>`;
    }
    if (media?.url) {
      return `<div class="${sizeClass}"><img src="${escapeAttr(media.url)}" alt="${escapeHtml(post.title)}" loading="lazy"></div>`;
    }
    if (media?.id) {
      return `<div class="${sizeClass}"><img data-media="${escapeHtml(media.id)}" alt="${escapeHtml(post.title)}" loading="lazy"></div>`;
    }
    return `<div class="${sizeClass} cover-fallback">${fallbackCoverInner(post)}</div>`;
  }

  function postCard(p) {
    const liked = hasLiked(p.id);
    const faved = hasFaved(p.id);
    const authorId = authorUserId(p);
    return `
      <article class="post-card" onclick="App.openPost('${p.id}')">
        ${coverHtml(p)}
        <div class="post-body">
          <div class="post-meta">
            ${p.isPinned ? `<span class="pin-badge">${icon('pin')}置顶</span>` : ''}
            ${authorId ? avatarForUser(authorId, 'avatar') : avatarHtml(p.authorName, 'avatar')}
            ${authorId
              ? `<button class="user-link" onclick="event.stopPropagation();App.openUser('${authorId}')">${escapeHtml(profileName(authorId, p.authorName || '匿名'))}</button>`
              : `<span class="author">${escapeHtml(p.authorName || '匿名')}</span>`}
            ${p.authorRole === 'admin' || p.authorName === ADMIN_NAME ? '<span class="tag">管理员</span>' : ''}
            <span class="dot"></span><time>${formatDate(p.publishedAt || p.createdAt)}</time>
            <span class="dot"></span><span>${escapeHtml(p.category || '随笔')}</span>
          </div>
          <h2 class="post-title">${escapeHtml(p.title)}</h2>
          <p class="post-excerpt">${escapeHtml(p.excerpt || '')}</p>
          <div class="tag-list">${(p.tags || []).slice(0, 5).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join('')}</div>
          <div class="post-actions" onclick="event.stopPropagation()">
            <button class="action-btn ${liked ? 'active like' : ''}" onclick="App.toggleLike('${p.id}')">${icon('heart', `icon-svg${liked ? ' is-filled' : ''}`)} ${likeCount(p.id)}</button>
            <button class="action-btn" onclick="App.openPost('${p.id}')">${icon('comment')} ${commentCount(p.id)}</button>
            <button class="action-btn ${faved ? 'active fav' : ''}" onclick="App.toggleFavorite('${p.id}')">${icon('star', `icon-svg${faved ? ' is-filled' : ''}`)} ${favCount(p.id)}</button>
            <span class="action-spacer"></span>
            <button class="action-btn" onclick="App.openPost('${p.id}')">阅读 →</button>
          </div>
        </div>
      </article>`;
  }

  function renderFeed(containerId = 'feed-container') {
    const el = document.getElementById(containerId);
    if (!el) return;
    const posts = visiblePosts();
    if (!posts.length) {
      el.innerHTML = `<div class="empty"><div class="big line-empty-icon">${icon('search')}</div><h3>没有找到匹配内容</h3><p>换个关键词，或者成为第一位发布新动态的人。</p><button class="btn btn-primary" onclick="App.goCompose()">写新帖</button></div>`;
      return;
    }
    el.innerHTML = `<div class="feed">${posts.map(postCard).join('')}</div>`;
    hydrateMedia(el);
  }

  function renderHome() {
    const tags = allTags();
    return `
      <section class="hero hero-compact">
        <h1 class="home-hero-title">Origin Personal Community</h1>
        <div class="hero-actions">
          <button class="btn btn-primary" onclick="App.goCompose()">${icon('edit')}<span>发布新帖</span></button>
          <button class="btn" onclick="window.open('${CLOUD_URL}', '_blank', 'noopener')">${icon('cloud')}<span>打开云盘</span></button>
        </div>
        <div class="hero-stats">
          <div class="hero-stat"><b>${db.posts.length}</b><small>篇内容</small></div>
          <div class="hero-stat"><b>${db.comments.length}</b><small>条评论</small></div>
          <div class="hero-stat"><b>${db.likes.length}</b><small>次点赞</small></div>
          <div class="hero-stat"><b>${db.users.length}</b><small>位成员</small></div>
        </div>
      </section>
      <div class="filter-row">
        <button class="chip ${!activeTag ? 'active' : ''}" onclick="App.setTag('')">全部</button>
        ${tags.map(([t, n]) => `<button class="chip ${activeTag === t ? 'active' : ''}" onclick="App.setTag('${escapeAttr(t)}')">${escapeHtml(t)} ${n}</button>`).join('')}
      </div>
      <div id="feed-container"></div>`;
  }

  function renderExplore() {
    return `
      <div class="page-head"><h1>探索</h1><p>按标签、标题和正文搜索全部历史文章与新动态。</p></div>
      <div class="filter-row">
        <button class="chip ${!activeTag ? 'active' : ''}" onclick="App.setTag('')">全部标签</button>
        ${allTags().map(([t, n]) => `<button class="chip ${activeTag === t ? 'active' : ''}" onclick="App.setTag('${escapeAttr(t)}')">${escapeHtml(t)} · ${n}</button>`).join('')}
      </div>
      <div id="feed-container"></div>`;
  }

  function renderCompose() {
    if (!currentUser) return requireAuthView('登录后才能发布帖子');
    pendingPostCoverFile = null;
    if (pendingPostCoverUrl) URL.revokeObjectURL(pendingPostCoverUrl);
    pendingPostCoverUrl = '';
    return `
      <div class="page-head"><h1>发布新帖</h1><p>直接输入正文即可，也兼容 Markdown；可自定义首页封面、图片和视频。</p></div>
      <form class="compose-card" onsubmit="App.submitPost(event)">
        <div class="form-grid">
          <div class="field"><label>标题</label><input id="post-title" maxlength="120" required placeholder="给帖子起一个吸引人的标题" /></div>
          <div class="form-row-2">
            <div class="field"><label>分类</label><input id="post-category" maxlength="30" placeholder="例如：生活、技术、音乐" list="category-list" /></div>
            <div class="field"><label>标签</label><input id="post-tags" maxlength="160" placeholder="用逗号分隔，例如：日常, JS" /></div>
            <datalist id="category-list">${allTags().map(([t]) => `<option value="${escapeAttr(t)}"></option>`).join('')}</datalist>
          </div>
          <div class="field"><label>摘要（可选）</label><textarea id="post-excerpt" style="min-height:80px" maxlength="300" placeholder="列表页展示的简短介绍；留空时自动截取正文"></textarea></div>
          <div class="field">
            <label>首页封面（可选）</label>
            <label class="post-cover-picker" id="post-cover-picker">
              <div class="post-cover-empty" id="post-cover-empty">
                <span class="cover-upload-icon">${icon('image')}</span>
                <strong>上传自定义封面</strong>
                <small>建议使用横版图片；不上传时会自动使用帖子中的第一张图片。</small>
              </div>
              <img id="post-cover-preview" alt="封面预览" hidden>
              <button type="button" class="cover-remove-btn" id="post-cover-remove" hidden onclick="event.preventDefault();event.stopPropagation();App.removePostCover()">移除</button>
              <input type="file" accept="image/*" hidden onchange="App.handlePostCoverSelect(this.files[0])">
            </label>
          </div>
          <div class="field"><label>正文</label><textarea id="post-content" required placeholder="直接写下你想分享的内容，换行即可分段；也支持 Markdown 语法。"></textarea></div>
          <div class="field">
            <label>图片 / 视频</label>
            <div class="upload-zone" id="upload-zone" onclick="document.getElementById('post-files').click()">
              <div class="upload-line-icon">${icon('image')}${icon('video')}</div>
              <strong>点击选择或拖入文件</strong>
              <div style="font-size:12px;margin-top:5px">支持 JPG、PNG、GIF、MP4、WebM，单个建议小于 100MB</div>
              <input id="post-files" type="file" accept="image/*,video/*" multiple hidden onchange="App.handleFiles(this.files)" />
            </div>
            <div class="upload-previews" id="upload-previews"></div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn" onclick="history.back()">取消</button>
            <button type="submit" class="btn btn-primary">发布</button>
          </div>
        </div>
      </form>`;
  }

  function requireAuthView(text) {
    return `<div class="empty"><div class="big line-empty-icon">${icon('lock')}</div><h3>${escapeHtml(text)}</h3><p>登录后即可发帖、评论、点赞和收藏。</p><button class="btn btn-primary" onclick="App.openAuth('login')">登录 / 注册</button></div>`;
  }

  function renderFavorites() {
    if (!currentUser) return requireAuthView('登录后查看收藏');
    const ids = db.favorites.filter(f => f.userId === currentUser.id).map(f => f.postId);
    const posts = ids.map(postById).filter(Boolean);
    return `<div class="page-head"><h1>我的收藏</h1><p>共收藏 ${posts.length} 篇内容。</p></div>
      <div class="feed">${posts.length ? posts.map(postCard).join('') : `<div class="empty"><div class="big line-empty-icon">${icon('bookmark')}</div><h3>还没有收藏</h3><p>看到喜欢的帖子，点收藏保存到这里。</p><button class="btn btn-primary" onclick="App.go('#/explore')">去探索</button></div>`}</div>`;
  }

  function profileStatsHtml(user, postCount) {
    const followers = followerCount(user.id);
    const following = followingCount(user.id);
    return `
      <div class="social-stats">
        <span><b>${postCount}</b>帖子</span>
        <span><b>${followers}</b>粉丝</span>
        <span><b>${following}</b>关注</span>
      </div>`;
  }

  function profileMetaHtml(user) {
    const items = [];
    if (user.gender) items.push(`性别：${escapeHtml(user.gender)}`);
    if (user.age) items.push(`年龄：${Number(user.age)}`);
    items.push(`加入于 ${formatDate(user.createdAt)}`);
    return `<div class="profile-meta">${items.map(x => `<span>${x}</span>`).join('')}</div>`;
  }

  function favoritePostsFor(userId) {
    return db.favorites
      .filter(f => f.userId === userId)
      .map(f => postById(f.postId))
      .filter(Boolean);
  }

  function profileTabsHtml(active, favoritesVisible, baseHash) {
    const tabs = [['works', '作品']];
    if (favoritesVisible) tabs.push(['favorites', '收藏夹']);
    return `<div class="profile-tabs">${tabs.map(([key, label]) =>
      `<button class="profile-tab ${active === key ? 'active' : ''}" onclick="App.go('${baseHash}/${key}')">${label}</button>`
    ).join('')}</div>`;
  }

  function profileHeroHtml(user, options = {}) {
    const {
      own = false,
      following = false,
      mutual = false,
      postCount = 0,
      followerCountValue = 0,
      followingCountValue = 0,
      actions = ''
    } = options;
    const cover = coverUrl(user.coverUrl);
    return `
      <section class="profile-hero">
        ${cover
          ? `<img class="profile-cover-img" src="${escapeAttr(cover)}" alt="">`
          : `<div class="profile-cover-fallback"></div>`}
        <div class="profile-banner-mask"></div>
        <div class="profile-hero-content">
          ${user.avatarUrl
            ? `<img class="profile-avatar-xl" src="${escapeAttr(user.avatarUrl)}" alt="${escapeHtml(user.username)}">`
            : `<div class="profile-avatar-fallback">${escapeHtml(initials(user.displayName || user.username))}</div>`}
          <div class="profile-hero-main">
            <div class="profile-name-line">
              <h1>${escapeHtml(user.displayName || user.username)}</h1>
              ${user.role === 'admin' ? '<span class="tag">管理员</span>' : ''}
              ${mutual ? '<span class="mutual-pill">互相关注</span>' : ''}
              ${own && user.emailVerified ? `<span class="mutual-pill">${icon('check')} 邮箱已验证</span>` : ''}
            </div>
            ${user.bio ? `<p class="profile-bio">${escapeHtml(user.bio)}</p>` : `<p class="profile-bio" style="color:var(--muted)">${own ? '还没有填写个人简介。' : '这个人还没有填写简介。'}</p>`}
            ${profileMetaHtml(user)}
            ${profileStatsHtml(user, postCount)}
          </div>
          <div class="profile-hero-actions">${actions}</div>
        </div>
      </section>`;
  }

  function renderProfile(tab = 'works') {
    if (!currentUser) return requireAuthView('登录后查看个人主页');
    profileTab = tab === 'favorites' ? 'favorites' : 'works';
    const mine = db.posts.filter(p => postBelongsToUser(p, currentUser));
    const favPosts = favoritePostsFor(currentUser.id);
    const likes = db.likes.filter(l => l.userId === currentUser.id).length;
    const comments = db.comments.filter(c => c.userId === currentUser.id).length;
    const actions = `
      <button class="btn btn-primary" onclick="App.openProfileEditor()">编辑主页</button>
      <button class="btn" onclick="App.go('#/messages')">私信</button>
      <button class="btn btn-danger" onclick="App.logout()">退出</button>`;
    const list = profileTab === 'favorites' ? favPosts : mine;
    return `
      ${profileHeroHtml(currentUser, {
        own: true,
        postCount: mine.length,
        followerCountValue: followerCount(currentUser.id),
        followingCountValue: followingCount(currentUser.id),
        actions
      })}
      <div class="profile-stats">
        <div class="stat-box"><b>${comments}</b><small>评论</small></div>
        <div class="stat-box"><b>${likes}</b><small>点赞</small></div>
        <div class="stat-box"><b>${favPosts.length}</b><small>收藏</small></div>
        <div class="stat-box"><b>${followerCount(currentUser.id)}</b><small>粉丝</small></div>
      </div>
      ${profileTabsHtml(profileTab, true, '#/profile')}
      <div class="page-head" style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
        <h1 style="margin:0">${profileTab === 'favorites' ? '我的收藏夹' : '我的作品'}</h1>
        ${profileTab === 'works' && cloudReady && isAdmin() ? `<button class="btn" onclick="App.importLegacyPosts()">同步旧博客文章到云端</button>` : ''}
      </div>
      <div class="feed">${list.length ? list.map(postCard).join('') : `<div class="empty"><div class="big">${icon(profileTab === 'favorites' ? 'bookmark' : 'edit')}</div><h3>${profileTab === 'favorites' ? '还没有收藏' : '还没有作品'}</h3><button class="btn btn-primary" onclick="App.goCompose()">写第一篇</button></div>`}</div>`;
  }

  function renderUser(userId, tab = 'works') {
    const user = userById(userId);
    if (!user) {
      return `<div class="empty"><h3>用户不存在</h3><p>该用户可能已注销，或资料尚未同步。</p><button class="btn btn-primary" onclick="App.go('#/')">返回首页</button></div>`;
    }
    const posts = db.posts.filter(p => postBelongsToUser(p, user));
    const favPosts = favoritePostsFor(user.id);
    const own = currentUser?.id === userId;
    const following = isFollowing(userId);
    const mutual = isMutualFollow(userId);
    const showFavorites = own || user.favoritesPublic === true;
    const activeTab = tab === 'favorites' && showFavorites ? 'favorites' : 'works';
    const actions = own
      ? `<button class="btn btn-primary" onclick="App.go('#/profile')">管理我的主页</button>`
      : currentUser ? `
        <button class="btn ${following ? 'follow-btn following' : 'btn-primary'}" onclick="App.toggleFollow('${userId}')">${following ? (mutual ? '互相关注' : '已关注') : '关注'}</button>
        <button class="btn" onclick="App.openThread('${userId}')">发私信</button>`
      : `<button class="btn btn-primary" onclick="App.openAuth('login')">登录后互动</button>`;
    return `
      ${profileHeroHtml(user, {
        own,
        following,
        mutual,
        postCount: posts.length,
        followerCountValue: followerCount(userId),
        followingCountValue: followingCount(userId),
        actions
      })}
      ${profileTabsHtml(activeTab, showFavorites, `#/user/${encodeURIComponent(userId)}`)}
      <div class="page-head"><h1>${activeTab === 'favorites' ? `${escapeHtml(user.displayName || user.username)} 的收藏夹` : '作品'}</h1></div>
      ${activeTab === 'favorites' && !showFavorites ? `
        <div class="empty"><div class="big">${icon('lock')}</div><h3>收藏夹未公开</h3><p>${escapeHtml(user.displayName || user.username)} 暂时没有对外展示收藏内容。</p></div>
      ` : `<div class="feed">${(activeTab === 'favorites' ? favPosts : posts).length
        ? (activeTab === 'favorites' ? favPosts : posts).map(postCard).join('')
        : `<div class="empty"><h3>${activeTab === 'favorites' ? '收藏夹还是空的' : '还没有公开发帖'}</h3></div>`}</div>`}
    `;
  }

  function renderMessages(activeUserId = '') {
    if (!currentUser) return requireAuthView('登录后查看私信');
    const partners = conversationPartners();
    const activeUser = activeUserId ? userById(activeUserId) : null;
    if (activeUserId && !activeUser) {
      return `<div class="empty"><h3>会话用户不存在</h3><button class="btn btn-primary" onclick="App.go('#/messages')">返回私信列表</button></div>`;
    }
    const messages = activeUser ? conversationWith(activeUser.id) : [];
    return `
      <div class="page-head"><h1>私信</h1><p>仅登录用户可发送私信，消息保存在当前云端项目中。</p></div>
      <section class="message-layout">
        <div class="conversation-list">
          ${partners.length ? partners.map(({ user, last }) => `
            <button class="conversation-item ${activeUserId === user.id ? 'active' : ''}" onclick="App.openThread('${user.id}')">
              ${avatarForUser(user, 'avatar')}
              <span><strong>${escapeHtml(user.displayName || user.username)}</strong><small>${escapeHtml(last?.content || '')}</small></span>
            </button>`).join('') : '<div class="thread-empty">还没有会话。可从用户主页点击“发私信”。</div>'}
        </div>
        <div class="thread">
          ${activeUser ? `
            <div class="thread-head">
              <button class="user-link" onclick="App.openUser('${activeUser.id}')">${escapeHtml(activeUser.displayName || activeUser.username)}</button>
              ${isMutualFollow(activeUser.id) ? '<span class="mutual-pill" style="margin-left:8px">互相关注</span>' : ''}
            </div>
            <div class="thread-messages" id="thread-messages">
              ${messages.length ? messages.map(m => `<div class="dm-bubble ${m.senderId === currentUser.id ? 'mine' : ''}">${escapeHtml(m.content)}<span class="dm-time">${timeAgo(m.createdAt)}</span></div>`).join('') : '<div class="thread-empty">开始你们的第一次对话。</div>'}
            </div>
            <form class="thread-composer" onsubmit="App.sendMessage(event,'${activeUser.id}')">
              <input id="dm-input" maxlength="2000" required placeholder="输入私信内容，Enter 发送">
              <button class="btn btn-primary" type="submit">发送</button>
            </form>` : '<div class="thread-empty">选择左侧会话，或进入用户主页发起私信。</div>'}
        </div>
      </section>`;
  }

  function renderPost(id) {
    const p = postById(id);
    if (!p) return `<div class="empty"><div class="big">🧭</div><h3>帖子不存在</h3><button class="btn btn-primary" onclick="App.go('#/')">返回首页</button></div>`;
    const liked = hasLiked(id);
    const faved = hasFaved(id);
    const authorId = authorUserId(p);
    const canManage = isAdmin() || (currentUser && postBelongsToUser(p, currentUser));
    const rendered = renderPostContent(p.content || '');
    const media = (p.media || []).filter(m => m.id);
    return `
      <article class="detail-card">
        ${coverHtml(p, true)}
        <div class="post-meta">
          ${authorId ? avatarForUser(authorId) : avatarHtml(p.authorName)}
          ${authorId
            ? `<button class="user-link" onclick="App.openUser('${authorId}')">${escapeHtml(profileName(authorId, p.authorName || '匿名'))}</button>`
            : `<span class="author">${escapeHtml(p.authorName || '匿名')}</span>`}
          ${p.authorRole === 'admin' || p.authorName === ADMIN_NAME ? '<span class="tag">管理员</span>' : ''}
          <span class="dot"></span><time>${formatDate(p.publishedAt || p.createdAt)}</time>
          <span class="dot"></span><span>${escapeHtml(p.category || '随笔')}</span>
          <span class="manage-actions">
            ${isAdmin() ? `<button class="btn btn-sm ${p.isPinned ? 'btn-primary' : ''}" onclick="App.togglePin('${p.id}')">${icon('pin')}${p.isPinned ? '取消置顶' : '置顶帖子'}</button>` : ''}
            ${canManage ? `<button class="btn btn-sm btn-danger" onclick="App.deletePost('${p.id}')">删除</button>` : ''}
          </span>
        </div>
        <h1 class="detail-title">${p.isPinned ? `<span class="pin-badge title-pin">${icon('pin')} 已置顶</span>` : ''}${escapeHtml(p.title)}</h1>
        <div class="tag-list">${(p.tags || []).map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join('')}</div>
        <div class="markdown" style="margin-top:22px">${rendered}</div>
        ${media.length ? `<div class="media-grid">${media.map(m => {
          const src = m.url ? `src="${escapeAttr(m.url)}"` : `data-media="${escapeHtml(m.id)}"`;
          return m.type?.startsWith('video/')
            ? `<video ${src} controls playsinline></video>`
            : `<img ${src} alt="${escapeHtml(m.name || '')}">`;
        }).join('')}</div>` : ''}
        <div class="post-actions" style="margin-top:24px">
          <button class="action-btn ${liked ? 'active like' : ''}" onclick="App.toggleLike('${p.id}')">${icon('heart', `icon-svg${liked ? ' is-filled' : ''}`)} ${likeCount(id)}</button>
          <button class="action-btn ${faved ? 'active fav' : ''}" onclick="App.toggleFavorite('${p.id}')">${icon('star', `icon-svg${faved ? ' is-filled' : ''}`)} ${faved ? '已收藏' : '收藏'} ${favCount(id)}</button>
          <span class="action-spacer"></span>
          <button class="action-btn" onclick="App.go('#/')">← 返回列表</button>
        </div>
        <section class="comment-section">
          <h3>评论 ${commentCount(id)}</h3>
          ${currentUser ? `<form class="comment-form" onsubmit="App.submitComment(event,'${id}')">
            <textarea id="comment-input" maxlength="1000" placeholder="写下你的评论…" required></textarea>
            <div><button class="btn btn-primary btn-sm" type="submit">发布评论</button></div>
          </form>` : `<div class="empty" style="padding:24px"><p>登录后参与评论</p><button class="btn btn-primary btn-sm" onclick="App.openAuth('login')">登录</button></div>`}
          <div>${commentsFor(id).map(c => `
            <div class="comment">
              ${c.userId ? avatarForUser(c.userId) : avatarHtml(c.authorName)}
              <div class="comment-bubble" style="flex:1">
                <div class="comment-head">
                  ${c.userId
                    ? `<button class="user-link" onclick="App.openUser('${c.userId}')">${escapeHtml(profileName(c.userId, c.authorName))}</button>`
                    : `<strong>${escapeHtml(c.authorName)}</strong>`}
                  ${c.authorRole === 'admin' || c.authorName === ADMIN_NAME ? '<span class="tag">管理员</span>' : ''}
                  <time>${timeAgo(c.createdAt)}</time>
                  ${(isAdmin() || (currentUser && c.userId === currentUser.id)) ? `<button class="btn btn-sm btn-danger" style="margin-left:auto" onclick="App.deleteComment('${c.id}','${id}')">删除</button>` : ''}
                </div>
                <p>${escapeHtml(c.content)}</p>
              </div>
            </div>`).join('') || '<p style="color:var(--muted)">还没有评论，来抢沙发。</p>'}
        </section>
      </article>`;
  }

  function weatherRail() {
    const w = weatherCache;
    if (!w) return `<div class="rail-card"><h3>本地天气</h3><div style="color:var(--muted)">正在获取南通天气…</div></div>`;
    return `
      <div class="rail-card">
        <h3>本地天气 <button class="icon-btn" style="width:30px;height:30px" title="使用当前位置" onclick="App.locateWeather()">${icon('location')}</button></h3>
        <div class="weather-hero">
          <div class="weather-icon">${icon(w.icon || 'cloud')}</div>
          <div><div class="weather-temp">${w.temp}°</div><div class="weather-desc">${escapeHtml(w.city)} · ${w.text}</div></div>
        </div>
        <div class="weather-grid">
          <div><small>湿度</small><b>${w.humidity}%</b></div>
          <div><small>风速</small><b>${w.wind} km/h</b></div>
        </div>
      </div>`;
  }

  function rightRail() {
    const hot = [...db.posts].sort((a, b) => (likeCount(b.id) + commentCount(b.id) * 2) - (likeCount(a.id) + commentCount(a.id) * 2)).slice(0, 5);
    return `<aside class="right-rail">
      <div id="weather-slot">${weatherRail()}</div>
      <div class="rail-card">
        <h3>热门讨论</h3>
        <div class="mini-list">${hot.map(p => `<div class="mini-post" onclick="App.openPost('${p.id}')">${p.cover ? `<img class="mini-thumb" src="${escapeAttr(coverUrl(p.cover))}" alt="">` : `<div class="mini-thumb" style="display:grid;place-items:center;font-weight:700">${escapeHtml((p.title || p.category || '文').slice(0, 1))}</div>`}<div><strong>${escapeHtml(p.title)}</strong><small>${commentCount(p.id)} 评论 · ${likeCount(p.id)} 赞</small></div></div>`).join('')}</div>
      </div>
      <div class="cloud-card">
        <strong class="cloud-title">${icon('cloud')} Origin 云盘</strong>
        <p>图片、视频、安装包和历史分享文件可在银盘地址中查看。</p>
        <a class="btn btn-primary" href="${CLOUD_URL}" target="_blank" rel="noopener">打开云盘</a>
      </div>
    </aside>`;
  }

  function navItem(hash, icon, label, route, badge = '') {
    const active = location.hash.startsWith(hash);
    return `<button class="nav-item ${active ? 'active' : ''}" onclick="App.go('${hash}')"><span class="ico">${icon}</span><span>${label}</span>${badge}</button>`;
  }

  function renderShell(mainHtml) {
    const userBlock = currentUser ? `
      <div class="user-chip">
        ${avatarHtml(currentUser.username, 'avatar', currentUser.avatarUrl)}
        <div class="meta"><strong>${escapeHtml(currentUser.displayName || currentUser.username)}</strong><small>${isAdmin() ? '管理员' : '社区成员'}</small></div>
        <button class="icon-btn" title="个人主页" onclick="App.go('#/profile')">›</button>
      </div>` : `
      <button class="btn btn-primary btn-block" onclick="App.openAuth('login')">登录 / 注册</button>`;

    $('#app').innerHTML = `
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-mark"><img src="./origin-icon.svg?v=20270101-v804" alt="Origin"></div>
          <div class="brand-text"><strong>Origin</strong><small>Personal Community</small></div>
        </div>
        <nav class="nav-list">
          ${navItem('#/', icon('home'), '首页')}
          ${navItem('#/explore', icon('explore'), '探索')}
          ${navItem('#/compose', icon('edit'), '发帖')}
          ${navItem('#/favorites', icon('bookmark'), '收藏', currentUser ? `<span class="nav-badge">${db.favorites.filter(f => f.userId === currentUser.id).length}</span>` : '')}
          ${navItem('#/messages', icon('mail'), '私信')}
          ${navItem('#/profile', icon('user'), '我的')}
        </nav>
        <div class="sidebar-bottom">
          <div class="cloud-card">
            <strong>${icon('cloud')} 我的云盘</strong>
            <p>前往 yukaidi 银盘管理分享文件。</p>
            <a class="btn btn-sm" href="${CLOUD_URL}" target="_blank" rel="noopener">立即打开</a>
          </div>
          ${userBlock}
        </div>
      </aside>
      <main class="main">
        <header class="topbar">
          <label class="search-box">${icon('search')}<input id="global-search" value="${escapeHtml(searchQuery)}" placeholder="搜索文章、标签、内容…" oninput="App.setSearch(this.value)"></label>
          <div class="top-actions">
            <div class="weather-chip" id="top-weather"><b>${CFG.weather?.city || '本地'}</b></div>
            <button class="icon-btn" title="切换主题" onclick="App.toggleTheme()">${icon('theme')}</button>
            <button class="btn btn-primary btn-sm" onclick="App.goCompose()">${icon('plus')} 发帖</button>
          </div>
        </header>
        ${emailPromptHtml()}
        <section id="main-view">${mainHtml}</section>
      </main>
      ${rightRail()}
      <nav class="mobile-nav">
        <button onclick="App.go('#/')"><span class="ico">${icon('home')}</span>首页</button>
        <button onclick="App.go('#/explore')"><span class="ico">${icon('explore')}</span>探索</button>
        <button onclick="App.go('#/compose')"><span class="ico">${icon('edit')}</span>发帖</button>
        <button onclick="App.go('#/favorites')"><span class="ico">${icon('bookmark')}</span>收藏</button>
        <button onclick="App.go('#/messages')"><span class="ico">${icon('mail')}</span>私信</button>
        <button onclick="App.go('#/profile')"><span class="ico">${icon('user')}</span>我的</button>
      </nav>`;

    hydrateMedia($('#app'));
    enhanceVideos($('#app'));
    loadWeather();
  }

  function cloudLoadingHtml(message = '正在连接云端社区…') {
    return `<div class="empty" style="min-height:50vh;display:grid;place-content:center">
      <div class="big line-empty-icon">${icon('cloud')}</div><h3>${escapeHtml(message)}</h3>
      <p>正在同步账号、帖子、评论和互动数据。</p>
    </div>`;
  }

  function cloudErrorHtml(message) {
    return `<div class="empty" style="min-height:50vh;display:grid;place-content:center;max-width:720px;margin:auto">
      <div class="big line-empty-icon">${icon('alert')}</div><h3>云端后端尚未就绪</h3>
      <p>${escapeHtml(message || '无法连接 Supabase。')}</p>
      <p style="font-size:13px">请确认：1）已执行最新 <code>supabase/schema.sql</code>；2）关闭邮箱确认；3）<code>assets/config.js</code> 中的 URL 和 anon key 正确；4）Storage 的 <code>media</code> bucket 已创建。</p>
      <button class="btn btn-primary" onclick="location.reload()">重新连接</button>
    </div>`;
  }

  function renderRoute() {
    if (CLOUD_ENABLED && !cloudReady) {
      $('#app').innerHTML = cloudBootError ? cloudErrorHtml(cloudBootError) : cloudLoadingHtml();
      return;
    }
    const { parts } = parseRoute();
    let html = '';
    if (!parts.length) html = renderHome();
    else if (parts[0] === 'explore') html = renderExplore();
    else if (parts[0] === 'compose') html = renderCompose();
    else if (parts[0] === 'favorites') html = renderFavorites();
    else if (parts[0] === 'messages') html = renderMessages(parts[1] ? decodeURIComponent(parts[1]) : '');
    else if (parts[0] === 'profile') html = renderProfile(parts[1] || 'works');
    else if (parts[0] === 'user' && parts[1]) html = renderUser(decodeURIComponent(parts[1]), parts[2] || 'works');
    else if (parts[0] === 'post' && parts[1]) html = renderPost(decodeURIComponent(parts[1]));
    else html = renderHome();

    renderShell(html);
    if (!parts.length || parts[0] === 'explore') renderFeed();
    const thread = $('#thread-messages');
    if (thread) thread.scrollTop = thread.scrollHeight;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function formatPlayerTime(value) {
    if (!Number.isFinite(value)) return '0:00';
    const total = Math.max(0, Math.floor(value));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = n => String(n).padStart(2, '0');
    return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
  }

  const VIDEO_RATES = [1, 1.25, 1.5, 2, 0.75];

  function setupVideoPlayer(video) {
    if (!video || video.closest('.ov-player')) return;
    video.controls = false;
    video.removeAttribute('controls');
    video.setAttribute('playsinline', '');
    video.preload = 'metadata';

    const player = document.createElement('div');
    player.className = 'ov-player ov-show-controls';
    video.parentNode.insertBefore(player, video);
    player.appendChild(video);

    player.insertAdjacentHTML('beforeend', `
      <button class="ov-center" type="button" aria-label="播放或暂停">
        <span class="ov-filled">${icon('play')}</span>
      </button>
      <div class="ov-bar">
        <div class="ov-seek">
          <input class="ov-range ov-progress" type="range" min="0" max="1000" value="0" step="1" aria-label="播放进度">
        </div>
        <div class="ov-row">
          <button class="ov-icon-btn ov-play" type="button" aria-label="播放">
            <span class="ov-filled">${icon('play')}</span>
          </button>
          <div class="ov-volume">
            <button class="ov-icon-btn ov-mute" type="button" aria-label="静音">${icon('volume')}</button>
            <input class="ov-range ov-volume-range" type="range" min="0" max="1" step="0.01" value="1" aria-label="音量">
          </div>
          <span class="ov-time">0:00 / 0:00</span>
          <span class="ov-spacer"></span>
          <button class="ov-rate" type="button" aria-label="切换倍速">1.0×</button>
          <button class="ov-icon-btn ov-fullscreen" type="button" aria-label="全屏">${icon('fullscreen')}</button>
        </div>
      </div>
    `);

    const $p = sel => player.querySelector(sel);
    const centerBtn = $p('.ov-center');
    const playBtn = $p('.ov-play');
    const muteBtn = $p('.ov-mute');
    const volumeRange = $p('.ov-volume-range');
    const progress = $p('.ov-progress');
    const timeLabel = $p('.ov-time');
    const rateBtn = $p('.ov-rate');
    const fullscreenBtn = $p('.ov-fullscreen');
    let hideTimer = null;
    let rateIndex = 0;

    const playIcon = `<span class="ov-filled">${icon('play')}</span>`;
    const pauseIcon = `<span class="ov-filled">${icon('pause')}</span>`;

    function updatePlayState() {
      const paused = video.paused || video.ended;
      player.classList.toggle('is-playing', !paused);
      centerBtn.innerHTML = video.ended ? playIcon : paused ? playIcon : pauseIcon;
      playBtn.innerHTML = paused ? playIcon : pauseIcon;
      playBtn.setAttribute('aria-label', paused ? '播放' : '暂停');
      centerBtn.setAttribute('aria-label', paused ? '播放' : '暂停');
      revealControls();
    }

    function updateTime() {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      timeLabel.textContent = `${formatPlayerTime(video.currentTime)} / ${formatPlayerTime(duration)}`;
      if (document.activeElement !== progress && duration > 0) {
        progress.value = String(Math.round((video.currentTime / duration) * 1000));
      }
      progress.style.setProperty('--ov-fill', `${Number(progress.value) / 10}%`);
    }

    function updateVolume() {
      const muted = video.muted || video.volume === 0;
      muteBtn.innerHTML = muted ? icon('mute') : icon('volume');
      volumeRange.value = String(video.muted ? 0 : video.volume);
      volumeRange.style.setProperty('--ov-fill', `${Number(volumeRange.value) * 100}%`);
      muteBtn.setAttribute('aria-label', muted ? '取消静音' : '静音');
    }

    function revealControls() {
      player.classList.remove('ov-idle');
      clearTimeout(hideTimer);
      if (!video.paused && !video.ended) {
        hideTimer = setTimeout(() => {
          if (!video.paused) player.classList.add('ov-idle');
        }, 2400);
      }
    }

    async function togglePlay() {
      try {
        if (video.paused) await video.play();
        else video.pause();
      } catch (err) {
        console.warn('video playback failed', err);
      }
    }

    async function toggleFullscreen() {
      try {
        if (document.fullscreenElement === player) {
          await document.exitFullscreen();
        } else if (player.requestFullscreen) {
          await player.requestFullscreen();
        } else if (video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();
        }
      } catch (err) {
        console.warn('fullscreen failed', err);
      }
    }

    centerBtn.addEventListener('click', togglePlay);
    playBtn.addEventListener('click', togglePlay);
    video.addEventListener('click', togglePlay);
    video.addEventListener('play', () => {
      document.querySelectorAll('video').forEach(other => {
        if (other !== video && !other.paused) other.pause();
      });
      updatePlayState();
    });
    video.addEventListener('pause', updatePlayState);
    video.addEventListener('ended', updatePlayState);
    video.addEventListener('timeupdate', updateTime);
    video.addEventListener('loadedmetadata', updateTime);
    video.addEventListener('durationchange', updateTime);
    video.addEventListener('volumechange', updateVolume);

    progress.addEventListener('input', () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = (Number(progress.value) / 1000) * video.duration;
        updateTime();
      }
    });

    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.volume === 0) video.volume = 0.8;
      updateVolume();
    });

    volumeRange.addEventListener('input', () => {
      video.volume = Number(volumeRange.value);
      video.muted = video.volume === 0;
      updateVolume();
    });

    rateBtn.addEventListener('click', () => {
      rateIndex = (rateIndex + 1) % VIDEO_RATES.length;
      video.playbackRate = VIDEO_RATES[rateIndex];
      rateBtn.textContent = `${VIDEO_RATES[rateIndex].toFixed(VIDEO_RATES[rateIndex] % 1 ? 2 : 1).replace(/0$/, '')}×`;
    });

    fullscreenBtn.addEventListener('click', toggleFullscreen);
    player.addEventListener('pointermove', revealControls);
    player.addEventListener('pointerleave', () => {
      if (!video.paused) player.classList.add('ov-idle');
    });

    updatePlayState();
    updateTime();
    updateVolume();
  }

  function enhanceVideos(root = document) {
    const videos = $$('video', root).filter(video => {
      if (video.closest('.ov-player') || video.closest('.upload-preview')) return false;
      return video.hasAttribute('controls') || !!video.closest('.media-grid,.markdown,.detail-cover');
    });
    videos.forEach(setupVideoPlayer);
  }

  async function hydrateMedia(root = document) {
    const nodes = $$('[data-media]', root);
    for (const node of nodes) {
      if (node.dataset.hydrated) continue;
      node.dataset.hydrated = '1';
      try {
        const blob = await mediaDB.get(node.dataset.media);
        if (blob) {
          const url = URL.createObjectURL(blob);
          node.src = url;
        }
      } catch (e) { console.warn('media load failed', e); }
    }
  }

  function readPendingRegister() {
    try { return JSON.parse(localStorage.getItem(PENDING_REGISTER_KEY) || 'null'); } catch { return null; }
  }

  function savePendingRegister(data) {
    localStorage.setItem(PENDING_REGISTER_KEY, JSON.stringify({ ...data, createdAt: Date.now() }));
  }

  function clearPendingRegister() {
    try { localStorage.removeItem(PENDING_REGISTER_KEY); } catch {}
  }

  function emailRedirectUrl() {
    return `${window.location.origin}${window.location.pathname}`;
  }

  function openAuth(mode = 'login') {
    if (mode === 'register') registerStage = 'email';
    const complete = mode === 'complete';
    const pending = readPendingRegister();
    const title = complete ? '完成账号设置' : mode === 'register' ? '创建账号' : '欢迎回来';
    const usernameValue = escapeAttr(complete ? (pending?.username || currentUser?.username || '') : '');
    const emailValue = escapeAttr(complete ? (pending?.email || currentUser?.contactEmail || currentUser?.email || '') : '');
    $('#modal-root').innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this)App.closeModal()">
        <div class="modal">
          <div class="modal-head"><h2 id="auth-title">${title}</h2><button class="icon-btn" onclick="App.closeModal()">×</button></div>
          ${complete ? '' : `
          <div class="auth-tabs">
            <button class="${mode === 'login' ? 'active' : ''}" onclick="App.openAuth('login')">登录</button>
            <button class="${mode === 'register' ? 'active' : ''}" onclick="App.openAuth('register')">注册</button>
          </div>`}
          <form onsubmit="${mode === 'register'
            ? 'event.preventDefault();App.sendRegisterLink()'
            : `App.submitAuth(event,'${mode}')`}">
            <div class="field"><label>用户名</label><input id="auth-username" autocomplete="username" maxlength="30" required value="${usernameValue}" placeholder="例如：Jiarui Zhu" ${complete ? '' : ''}></div>
            ${mode === 'register' ? '' : `
              <div class="field"><label>密码</label><input id="auth-password" type="password" autocomplete="${complete ? 'new-password' : 'current-password'}" minlength="6" required placeholder="至少 6 位"></div>`}
            ${complete ? `
              <div class="field"><label>确认密码</label><input id="auth-password-confirm" type="password" autocomplete="new-password" minlength="6" required placeholder="再次输入密码"></div>
              <div class="field"><label>已验证邮箱</label><input id="auth-email" type="email" value="${emailValue}" readonly></div>
            ` : ''}
            ${mode === 'register' ? `
              <div class="field">
                <label>邮箱</label>
                <input id="auth-email" type="email" autocomplete="email" required placeholder="用于接收注册验证链接">
              </div>
              <div class="captcha" id="register-captcha">
                <div class="captcha-title"><span id="captcha-label">拖动滑块完成人机验证</span><span>基础验证</span></div>
                <div class="captcha-track" id="captcha-track">
                  <div class="captcha-fill" id="captcha-fill"></div>
                  <div class="captcha-handle" id="captcha-handle" role="slider" aria-label="拖动完成验证" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">→</div>
                </div>
              </div>` : ''}
            <div id="auth-message"></div>
            <button class="btn btn-primary btn-block" type="submit" id="auth-submit-button">
              ${complete ? '保存密码并进入社区' : mode === 'register' ? '发送验证邮件' : '登录'}
            </button>
          </form>
          <p class="modal-note">${complete
            ? '邮箱已通过验证。设置密码后，以后可使用用户名或邮箱登录。'
            : mode === 'register'
              ? '完成滑块验证后，我们会发送注册链接；点击邮件中的链接返回本站，再设置密码。'
              : '账号由 Supabase Auth 安全管理。'}</p>
        </div>
      </div>`;
    captchaPassed = false;
    setTimeout(() => {
      if (mode === 'register') {
        $('#auth-email')?.focus();
        initCaptcha();
      } else {
        $('#auth-username')?.focus();
      }
    }, 50);
  }

  function initCaptcha() {
    const box = $('#register-captcha');
    const track = $('#captcha-track');
    const handle = $('#captcha-handle');
    const fill = $('#captcha-fill');
    const label = $('#captcha-label');
    if (!box || !track || !handle || !fill) return;
    let dragging = false;
    let startX = 0;
    let startLeft = 0;
    const maxLeft = () => Math.max(0, track.clientWidth - handle.offsetWidth - 2);
    const setLeft = x => {
      const left = clamp(x, 0, maxLeft());
      handle.style.left = `${left}px`;
      fill.style.width = `${left + handle.offsetWidth}px`;
      handle.setAttribute('aria-valuenow', String(Math.round(left / Math.max(1, maxLeft()) * 100)));
      return left;
    };
    handle.addEventListener('pointerdown', e => {
      if (captchaPassed) return;
      dragging = true;
      startX = e.clientX;
      startLeft = parseFloat(handle.style.left || '0');
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', e => {
      if (!dragging || captchaPassed) return;
      const left = setLeft(startLeft + e.clientX - startX);
      if (left >= maxLeft() - 3) {
        dragging = false;
        captchaPassed = true;
        box.classList.add('verified');
        handle.textContent = '✓';
        label.textContent = '验证通过';
      }
    });
    const stop = () => {
      if (!dragging || captchaPassed) return;
      dragging = false;
      setLeft(0);
    };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  function authErrorMessage(err, fallback = '操作失败，请稍后重试') {
    const message = String(err?.message || err?.error_description || err?.msg || '');
    if (/over_email_send_rate_limit|email rate limit|too many requests|rate limit/i.test(message)) {
      return '验证码发送过于频繁。Supabase 免费邮件服务每小时有发送限额，请稍后再试，或在后台配置自有 SMTP。';
    }
    if (/email_address_invalid|invalid email|unable to validate email/i.test(message)) {
      return '邮箱地址无效，请检查后重试。';
    }
    if (/otp_expired|token expired|expired/i.test(message)) {
      return '验证码已过期，请重新发送。';
    }
    if (/otp_disabled|signups not allowed|email signups are disabled/i.test(message)) {
      return '邮箱验证码登录未在后端开启，请检查 Supabase 的 Email Provider 设置。';
    }
    if (/invalid.*(otp|token|code)|token is invalid|验证码/i.test(message)) {
      return '验证码不正确，请确认输入的是邮件中的 6 位数字验证码。';
    }
    if (/email not confirmed/i.test(message)) {
      return '邮箱尚未完成验证，请先使用验证码完成验证。';
    }
    return message || fallback;
  }

  async function sendRegisterLink() {
    const username = $('#auth-username')?.value.trim() || '';
    const email = $('#auth-email')?.value.trim().toLowerCase() || '';
    const button = $('#auth-submit-button');
    const msg = $('#auth-message');
    if (username.length < 2) {
      msg.innerHTML = '<div class="form-error">用户名至少需要 2 个字符。</div>';
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      msg.innerHTML = '<div class="form-error">请输入有效邮箱地址。</div>';
      return;
    }
    if (!captchaPassed) {
      msg.innerHTML = '<div class="form-error">请先完成滑块人机验证。</div>';
      return;
    }
    if (!CLOUD_ENABLED) {
      msg.innerHTML = '<div class="form-error">注册服务未连接，请稍后再试。</div>';
      return;
    }
    if (registerLinkSending) return;
    registerLinkSending = true;
    if (button) { button.disabled = true; button.textContent = '发送中…'; }
    try {
      const client = ensureCloudClient();
      const duplicate = await client
        .from('profiles')
        .select('id')
        .ilike('username', username)
        .maybeSingle();
      if (duplicate.error && !/column|schema|network|fetch/i.test(duplicate.error.message)) throw duplicate.error;
      if (duplicate.data) throw new Error('该用户名已被占用，请换一个用户名。');

      const { error } = await client.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: emailRedirectUrl(),
          data: {
            username,
            display_name: username,
            contact_email: email,
            registration_pending: true
          }
        }
      });
      if (error) throw error;
      savePendingRegister({ username, email });
      msg.innerHTML = '<div class="form-success">验证邮件已发送。请打开邮件并点击登录链接，返回本站后设置密码。</div>';
      toast('注册链接已发送，请查收邮件');
      let seconds = 60;
      if (button) button.textContent = `${seconds}s 后可重发`;
      const timer = setInterval(() => {
        seconds -= 1;
        if (seconds <= 0) {
          clearInterval(timer);
          if (button) { button.disabled = false; button.textContent = '重新发送验证邮件'; }
        } else if (button) {
          button.textContent = `${seconds}s 后可重发`;
        }
      }, 1000);
    } catch (err) {
      if (button) { button.disabled = false; button.textContent = '发送验证邮件'; }
      msg.innerHTML = `<div class="form-error">${escapeHtml(authErrorMessage(err, '验证邮件发送失败，请稍后重试。'))}</div>`;
    } finally {
      registerLinkSending = false;
    }
  }

  async function submitCompleteRegistration() {
    const username = $('#auth-username').value.trim();
    const password = $('#auth-password').value;
    const confirm = $('#auth-password-confirm')?.value || '';
    const msg = $('#auth-message');
    if (username.length < 2) throw new Error('用户名至少 2 个字符。');
    if (password.length < 6) throw new Error('密码至少 6 位。');
    if (password !== confirm) throw new Error('两次输入的密码不一致。');

    const client = ensureCloudClient();
    const userResult = await client.auth.getUser();
    if (userResult.error || !userResult.data.user) throw new Error('邮箱验证会话已失效，请重新发送注册邮件。');
    const authUser = userResult.data.user;
    const email = authUser.email || readPendingRegister()?.email || '';

    const updateAuth = await client.auth.updateUser({
      password,
      data: {
        username,
        display_name: username,
        contact_email: email,
        email_verified: true,
        registration_pending: false
      }
    });
    if (updateAuth.error) throw updateAuth.error;

    const profileUpdate = await client.from('profiles').update({
      username,
      display_name: username,
      contact_email: email,
      email_verified: true
    }).eq('id', authUser.id);
    if (profileUpdate.error) {
      if (/duplicate|unique|username/i.test(profileUpdate.error.message)) {
        throw new Error('用户名已被占用，请换一个用户名后重试。');
      }
      if (!/contact_email|email_verified|column/i.test(profileUpdate.error.message)) throw profileUpdate.error;
    }

    clearPendingRegister();
    await syncCloud();
    toast('账号设置完成，欢迎加入 Origin Community');
    closeModal();
    renderRoute();
  }

  async function submitAuth(event, mode) {
    event.preventDefault();
    const username = $('#auth-username').value.trim();
    const password = $('#auth-password').value;
    const msg = $('#auth-message');
    const submitButton = event.target.querySelector('button[type="submit"]');
    msg.innerHTML = '';
    if (submitButton) submitButton.disabled = true;
    try {
      if (mode === 'complete') {
        await submitCompleteRegistration();
        return;
      }
      if (mode !== 'login') throw new Error('请使用注册表单发送验证邮件。');
      if (CLOUD_ENABLED) {
        const client = ensureCloudClient();
        let email = '';
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) {
          email = username.toLowerCase();
        } else {
          email = await usernameToEmail(username);
        }
        const isEmailLogin = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username);
        let signInResult = await client.auth.signInWithPassword({ email, password });
        if (signInResult.error && !isEmailLogin) {
          const rpcResult = await client.rpc('login_by_username', {
            p_username: username,
            p_password: password
          });
          if (!rpcResult.error && rpcResult.data) {
            signInResult = await client.auth.signInWithPassword({ email: rpcResult.data, password });
          }
        }
        if (signInResult.error) throw new Error('用户名/邮箱或密码不正确，或账号尚未注册。');
        await syncCloud();
        toast(`欢迎回来，${currentUser?.username || username}`);
      } else {
        const user = db.users.find(u => u.username.toLowerCase() === username.toLowerCase());
        if (!user) throw new Error('账号不存在，请先注册');
        const hash = await hashPassword(password, user.salt);
        if (hash !== user.passwordHash) throw new Error('密码不正确');
        ensureAdminRole(user);
        currentUser = user;
        localStorage.setItem(SESSION_KEY, user.id);
        toast(`欢迎回来，${user.username}`);
      }
      closeModal();
      renderRoute();
    } catch (err) {
      msg.innerHTML = `<div class="form-error">${escapeHtml(authErrorMessage(err, '登录或注册失败，请稍后重试'))}</div>`;
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }

  async function logout() {
    if (cloudReady && sb) {
      try { await sb.auth.signOut(); } catch (e) { console.warn(e); }
    }
    currentUser = null;
    cloudReady = CLOUD_ENABLED ? false : cloudReady;
    localStorage.removeItem(SESSION_KEY);
    toast('已退出登录');
    go('#/');
    if (CLOUD_ENABLED) {
      try { await syncCloud(); } catch (e) { console.warn(e); }
    }
    renderRoute();
  }

  function requireLogin(action = '继续操作') {
    if (currentUser) return true;
    toast(`请先登录后再${action}`, 'error');
    openAuth('login');
    return false;
  }

  async function toggleLike(postId) {
    if (!requireLogin('点赞')) return;
    const existing = db.likes.find(x => x.postId === postId && x.userId === currentUser.id);
    try {
      if (cloudReady) {
        let query = sb.from('post_likes').delete().eq('post_id', postId).eq('user_id', currentUser.id);
        if (!existing) {
          query = sb.from('post_likes').insert({ post_id: postId, user_id: currentUser.id });
        }
        const { error } = await query;
        if (error) throw error;
        await syncCloud();
      } else if (existing) {
        db.likes = db.likes.filter(x => x !== existing);
        saveDB();
      } else {
        db.likes.push({ id: uid('like'), postId, userId: currentUser.id, createdAt: new Date().toISOString() });
        saveDB();
      }
      renderRoute();
    } catch (err) {
      toast(err.message || '点赞失败', 'error');
    }
  }

  async function toggleFavorite(postId) {
    if (!requireLogin('收藏')) return;
    const existing = db.favorites.find(x => x.postId === postId && x.userId === currentUser.id);
    try {
      if (cloudReady) {
        let query = sb.from('favorites').delete().eq('post_id', postId).eq('user_id', currentUser.id);
        if (!existing) {
          query = sb.from('favorites').insert({ post_id: postId, user_id: currentUser.id });
        }
        const { error } = await query;
        if (error) throw error;
        await syncCloud();
      } else if (existing) {
        db.favorites = db.favorites.filter(x => x !== existing);
        saveDB();
      } else {
        db.favorites.push({ id: uid('fav'), postId, userId: currentUser.id, createdAt: new Date().toISOString() });
        saveDB();
      }
      toast(existing ? '已取消收藏' : '已加入收藏');
      renderRoute();
    } catch (err) {
      toast(err.message || '收藏失败', 'error');
    }
  }

  async function submitComment(event, postId) {
    event.preventDefault();
    if (!requireLogin('评论')) return;
    const input = $('#comment-input');
    const content = input.value.trim();
    if (!content) return;
    try {
      if (cloudReady) {
        const { error } = await sb.from('comments').insert({
          post_id: postId,
          author_id: currentUser.id,
          author_name: currentUser.username,
          author_role: currentUser.role,
          content
        });
        if (error) throw error;
        await syncCloud();
      } else {
        db.comments.push({
          id: uid('comment'), postId, userId: currentUser.id, authorName: currentUser.username,
          authorRole: currentUser.role, content, createdAt: new Date().toISOString()
        });
        saveDB();
      }
      toast('评论已发布');
      renderRoute();
    } catch (err) {
      toast(err.message || '评论发布失败', 'error');
    }
  }

  async function deleteComment(commentId, postId) {
    if (!requireLogin('删除评论')) return;
    const c = db.comments.find(x => x.id === commentId);
    if (!c) return;
    if (!isAdmin() && c.userId !== currentUser.id) return toast('没有删除权限', 'error');
    if (!confirm('确定删除这条评论吗？')) return;
    try {
      if (cloudReady) {
        const { error } = await sb.from('comments').delete().eq('id', commentId);
        if (error) throw error;
        await syncCloud();
      } else {
        db.comments = db.comments.filter(x => x.id !== commentId);
        saveDB();
      }
      toast('评论已删除');
      renderRoute();
    } catch (err) {
      toast(err.message || '删除失败', 'error');
    }
  }

  async function deletePost(postId) {
    if (!requireLogin('删除帖子')) return;
    const p = postById(postId);
    if (!p) return;
    if (!isAdmin() && p.authorId !== currentUser.id) return toast('没有删除权限', 'error');
    if (!confirm(`确定删除《${p.title}》吗？相关评论、点赞和收藏也会移除。`)) return;
    try {
      if (cloudReady) {
        const { error } = await sb.from('posts').delete().eq('id', postId);
        if (error) throw error;
        await syncCloud();
      } else {
        db.posts = db.posts.filter(x => x.id !== postId);
        db.comments = db.comments.filter(x => x.postId !== postId);
        db.likes = db.likes.filter(x => x.postId !== postId);
        db.favorites = db.favorites.filter(x => x.postId !== postId);
        saveDB();
      }
      toast('帖子已删除');
      go('#/');
    } catch (err) {
      toast(err.message || '删除失败', 'error');
    }
  }

  async function togglePin(postId) {
    if (!requireLogin('置顶管理')) return;
    if (!isAdmin()) return toast('仅管理员可以置顶帖子', 'error');
    const post = postById(postId);
    if (!post) return;
    const nextPinned = !post.isPinned;
    try {
      if (cloudReady) {
        const rpcResult = await sb.rpc('set_post_pinned', {
          p_post_id: postId,
          p_pinned: nextPinned
        });
        if (rpcResult.error) {
          const fallback = await sb.from('posts').update({
            is_pinned: nextPinned,
            pinned_at: nextPinned ? new Date().toISOString() : null
          }).eq('id', postId);
          if (fallback.error) throw rpcResult.error;
        }
        await syncCloud();
      } else {
        post.isPinned = nextPinned;
        post.pinnedAt = nextPinned ? new Date().toISOString() : null;
        saveDB();
      }
      toast(nextPinned ? '帖子已置顶' : '已取消置顶');
      renderRoute();
    } catch (err) {
      console.error(err);
      toast(err.message || '置顶操作失败，请确认数据库已更新到 v804', 'error');
    }
  }

  function handleFiles(files) {
    pendingFiles = [...pendingFiles, ...Array.from(files || [])].slice(0, 9);
    const box = $('#upload-previews');
    if (!box) return;
    box.innerHTML = pendingFiles.map((f, i) => {
      const url = URL.createObjectURL(f);
      return `<div class="upload-preview">${f.type.startsWith('video/') ? `<video src="${url}" muted></video>` : `<img src="${url}" alt="">`}<button type="button" onclick="App.removeFile(${i})">×</button></div>`;
    }).join('');
  }
  function removeFile(i) {
    pendingFiles.splice(i, 1);
    handleFiles([]);
    const input = $('#post-files');
    if (input) input.value = '';
  }

  async function handlePostCoverSelect(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('封面请选择图片文件', 'error');
    try {
      pendingPostCoverFile = await resizeImage(file, 1600, 0.86);
      if (pendingPostCoverUrl) URL.revokeObjectURL(pendingPostCoverUrl);
      pendingPostCoverUrl = URL.createObjectURL(pendingPostCoverFile);
      const img = $('#post-cover-preview');
      const empty = $('#post-cover-empty');
      const remove = $('#post-cover-remove');
      if (img) {
        img.src = pendingPostCoverUrl;
        img.hidden = false;
      }
      if (empty) empty.hidden = true;
      if (remove) remove.hidden = false;
    } catch (err) {
      pendingPostCoverFile = null;
      toast(err.message || '封面读取失败', 'error');
    }
  }

  function removePostCover() {
    pendingPostCoverFile = null;
    if (pendingPostCoverUrl) URL.revokeObjectURL(pendingPostCoverUrl);
    pendingPostCoverUrl = '';
    const input = $('#post-cover-picker input[type="file"]');
    if (input) input.value = '';
    const img = $('#post-cover-preview');
    const empty = $('#post-cover-empty');
    const remove = $('#post-cover-remove');
    if (img) { img.removeAttribute('src'); img.hidden = true; }
    if (empty) empty.hidden = false;
    if (remove) remove.hidden = true;
  }

  async function uploadPostCover() {
    if (!pendingPostCoverFile) return '';
    if (cloudReady) {
      const ext = pendingPostCoverFile.type.includes('png') ? 'png' : 'jpg';
      const path = `${currentUser.id}/post-cover-${Date.now()}.${ext}`;
      const upload = await sb.storage.from('media').upload(path, pendingPostCoverFile, {
        contentType: pendingPostCoverFile.type || 'image/jpeg',
        upsert: false
      });
      if (upload.error) throw upload.error;
      return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(pendingPostCoverFile);
    });
  }

  async function submitPost(event) {
    event.preventDefault();
    if (!requireLogin('发帖')) return;
    const submitButton = event.target.querySelector('button[type="submit"]');
    const title = $('#post-title').value.trim();
    const content = $('#post-content').value.trim();
    if (!title || !content) return toast('标题和正文不能为空', 'error');
    if (submitButton) submitButton.disabled = true;
    const media = [];
    let cover = '';
    try {
      cover = await uploadPostCover();
      if (cloudReady) {
        for (const file of pendingFiles) {
          const safeName = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'media';
          const path = `${currentUser.id}/${Date.now()}-${safeName}`;
          const upload = await sb.storage.from('media').upload(path, file, {
            contentType: file.type || 'application/octet-stream',
            upsert: false
          });
          if (upload.error) throw upload.error;
          const urlResult = sb.storage.from('media').getPublicUrl(path);
          media.push({
            id: path,
            path,
            url: urlResult.data.publicUrl,
            name: file.name,
            type: file.type,
            size: file.size
          });
        }
      } else {
        for (const file of pendingFiles) {
          const id = await mediaDB.put(file);
          media.push({ id, name: file.name, type: file.type, size: file.size });
        }
      }

      if (!cover && cloudReady) {
        cover = media.find(m => m.type?.startsWith('image/') && m.url)?.url || '';
      }

      const tags = $('#post-tags').value.split(/[,，]/).map(t => t.trim()).filter(Boolean);
      const now = new Date().toISOString();
      const plainExcerpt = content
        .replace(/!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)/g, ' ')
        .replace(/[#>*`_~|:-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      const payload = {
        title, content, media, tags, cover,
        category: $('#post-category').value.trim() || tags[0] || '随笔',
        excerpt: $('#post-excerpt').value.trim() || plainExcerpt,
        published_at: now,
        created_at: now,
        updated_at: now
      };

      let postId;
      if (cloudReady) {
        const { data, error } = await sb.from('posts').insert({
          ...payload,
          author_id: currentUser.id,
          author_name: currentUser.username,
          author_role: currentUser.role,
          legacy: false
        }).select('id').single();
        if (error) throw error;
        postId = data.id;
        await syncCloud();
      } else {
        const post = {
          ...payload,
          id: uid('post'),
          authorId: currentUser.id,
          authorName: currentUser.username,
          authorRole: currentUser.role,
          publishedAt: now,
          createdAt: now,
          updatedAt: now
        };
        db.posts.push(post);
        saveDB();
        postId = post.id;
      }

      pendingFiles = [];
      pendingPostCoverFile = null;
      if (pendingPostCoverUrl) URL.revokeObjectURL(pendingPostCoverUrl);
      pendingPostCoverUrl = '';
      toast('帖子发布成功');
      go(`#/post/${postId}`);
    } catch (err) {
      console.error(err);
      toast(err.message || '发布失败，请检查网络、存储权限或文件大小', 'error');
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  }

  async function importLegacyPosts() {
    if (!cloudReady || !isAdmin()) return toast('仅云端管理员可以导入旧文', 'error');
    const seeds = seedPosts();
    if (!seeds.length) return toast('没有找到旧文种子数据', 'error');
    if (!confirm(`将把 ${seeds.length} 篇旧文章同步到云端，已导入的文章会按原 ID 更新。继续吗？`)) return;

    const button = document.querySelector('[onclick="App.importLegacyPosts()"]');
    if (button) { button.disabled = true; button.textContent = '正在导入…'; }
    try {
      const rows = seeds.map(p => ({
        legacy_key: String(p.id),
        author_id: null,
        author_name: p.authorName || ADMIN_NAME,
        author_role: p.authorRole === 'admin' ? 'admin' : 'legacy',
        legacy_author: p.authorName || ADMIN_NAME,
        title: p.title || '未命名文章',
        excerpt: p.excerpt || '',
        content: p.content || '',
        category: p.category || '随笔',
        tags: Array.isArray(p.tags) ? p.tags : [],
        cover: p.cover || '',
        media: Array.isArray(p.media) ? p.media : [],
        legacy: true,
        published_at: p.publishedAt || p.createdAt || new Date().toISOString(),
        created_at: p.createdAt || p.publishedAt || new Date().toISOString(),
        updated_at: p.updatedAt || p.createdAt || new Date().toISOString()
      }));

      const batchSize = 10;
      for (let i = 0; i < rows.length; i += batchSize) {
        const { error } = await sb.from('posts')
          .upsert(rows.slice(i, i + batchSize), { onConflict: 'legacy_key' });
        if (error) throw error;
        if (button) button.textContent = `正在导入 ${Math.min(i + batchSize, rows.length)}/${rows.length}`;
      }
      await syncCloud();
      toast(`已同步 ${rows.length} 篇旧文章`);
      renderRoute();
    } catch (err) {
      console.error(err);
      toast(err.message || '旧文导入失败，请确认已执行最新 schema.sql', 'error');
      if (button) { button.disabled = false; button.textContent = '📥 同步旧博客文章到云端'; }
    }
  }

  function openUser(userId) {
    if (!userId) return;
    go(`#/user/${encodeURIComponent(userId)}`);
  }

  function openThread(userId) {
    if (!requireLogin('发送私信')) return;
    go(`#/messages/${encodeURIComponent(userId)}`);
  }

  async function toggleFollow(targetId) {
    if (!requireLogin('关注用户')) return;
    if (!targetId || targetId === currentUser.id) return;
    const existing = db.follows.find(f => f.followerId === currentUser.id && f.followingId === targetId);
    try {
      if (cloudReady) {
        let query = sb.from('follows').delete()
          .eq('follower_id', currentUser.id)
          .eq('following_id', targetId);
        if (!existing) {
          query = sb.from('follows').insert({ follower_id: currentUser.id, following_id: targetId });
        }
        const { error } = await query;
        if (error) throw error;
        await syncCloud();
      } else if (existing) {
        db.follows = db.follows.filter(f => f !== existing);
        saveDB();
      } else {
        db.follows.push({ id: uid('follow'), followerId: currentUser.id, followingId: targetId, createdAt: new Date().toISOString() });
        saveDB();
      }
      renderRoute();
    } catch (err) {
      toast(err.message || '关注操作失败', 'error');
    }
  }

  async function sendMessage(event, recipientId) {
    event.preventDefault();
    if (!requireLogin('发送私信')) return;
    const input = $('#dm-input');
    const content = input.value.trim();
    if (!content) return;
    input.disabled = true;
    try {
      const now = new Date().toISOString();
      if (cloudReady) {
        const { error } = await sb.from('direct_messages').insert({
          sender_id: currentUser.id,
          recipient_id: recipientId,
          content
        });
        if (error) throw error;
        await syncCloud();
      } else {
        db.messages.push({ id: uid('dm'), senderId: currentUser.id, recipientId, content, createdAt: now });
        saveDB();
      }
      renderRoute();
      setTimeout(() => $('#dm-input')?.focus(), 30);
    } catch (err) {
      input.disabled = false;
      toast(err.message || '私信发送失败', 'error');
    }
  }

  function resizeImage(file, size = 320) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('请选择图片文件'));
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('图片处理失败')), 'image/jpeg', .86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  function openProfileEditor(focusTarget = '') {
    if (!currentUser) return openAuth('login');
    profileAvatarFile = null;
    profileCoverFile = null;
    $('#modal-root').innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this)App.closeModal()">
        <div class="modal">
          <div class="modal-head"><h2>装扮我的主页</h2><button class="icon-btn" onclick="App.closeModal()">×</button></div>
          <form class="form-grid" onsubmit="App.saveProfile(event)">
            <div class="field">
              <label>主页背景</label>
              <label class="cover-uploader" id="cover-uploader">
                ${currentUser.coverUrl ? `<img id="cover-preview" src="${escapeAttr(currentUser.coverUrl)}" alt="">` : '<div class="profile-cover-fallback"></div>'}
                <span id="cover-hint">更换主页背景</span>
                <input type="file" accept="image/*" hidden onchange="App.handleCoverSelect(this.files[0])">
              </label>
            </div>
            <div class="field">
              <label>头像</label>
              <div class="avatar-uploader">
                <img id="avatar-preview" class="avatar-preview" src="${escapeAttr(currentUser.avatarUrl || '')}" alt="" ${currentUser.avatarUrl ? '' : 'style="display:none"'}>
                <div id="avatar-fallback" class="avatar-preview" style="display:grid;place-items:center;font-weight:700">${escapeHtml(initials(currentUser.displayName || currentUser.username))}</div>
                <input type="file" accept="image/*" onchange="App.handleAvatarSelect(this.files[0])">
              </div>
            </div>
            <div class="form-row-2">
              <div class="field"><label>年龄（可选）</label><input id="profile-age" type="number" min="1" max="120" value="${currentUser.age ?? ''}" placeholder="例如 20"></div>
              <div class="field"><label>性别（可选）</label>
                <select id="profile-gender">
                  <option value="">不填写</option>
                  ${['男', '女', '其他'].map(g => `<option value="${g}" ${currentUser.gender === g ? 'selected' : ''}>${g}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="field" id="profile-email-field">
              <label>绑定邮箱${currentUser.emailVerified ? '（已验证）' : '（可选）'}</label>
              ${currentUser.emailVerified ? `
                <input value="${escapeAttr(currentUser.contactEmail || currentUser.email || '')}" disabled>
              ` : `
                <div class="email-bind-row">
                  <input id="profile-email" type="email" autocomplete="email" value="${escapeAttr(isSyntheticEmail(currentUser.contactEmail) ? '' : (currentUser.contactEmail || currentUser.email || ''))}" placeholder="输入常用邮箱，用于找回账号">
                  <button type="button" class="btn btn-primary" id="send-bind-email" onclick="App.sendBindEmail()">发送验证邮件</button>
                </div>
                <small class="field-hint">不绑定也可以继续使用；验证邮件可能进入垃圾邮件。</small>
                <div id="email-bind-message"></div>
              `}
            </div>
            <div class="field"><label>个人简介</label><textarea id="profile-bio" maxlength="500" style="min-height:120px" placeholder="介绍一下自己…">${escapeHtml(currentUser.bio || '')}</textarea></div>
            <div class="privacy-row">
              <div><strong>公开收藏夹</strong><br><small>关闭后，其他用户访问你的主页时看不到收藏内容。</small></div>
              <input id="profile-favorites-public" type="checkbox" ${currentUser.favoritesPublic ? 'checked' : ''}>
            </div>
            <div id="profile-message"></div>
            <div class="form-actions">
              <button type="button" class="btn" onclick="App.closeModal()">取消</button>
              <button type="submit" class="btn btn-primary">保存</button>
            </div>
          </form>
        </div>
      </div>`;
    if (focusTarget === 'email') {
      setTimeout(() => {
        $('#profile-email-field')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#profile-email')?.focus();
      }, 80);
    }
  }

  async function handleAvatarSelect(file) {
    if (!file) return;
    try {
      profileAvatarFile = await resizeImage(file);
      const url = URL.createObjectURL(profileAvatarFile);
      const img = $('#avatar-preview');
      const fallback = $('#avatar-fallback');
      if (img) { img.src = url; img.style.display = 'block'; }
      if (fallback) fallback.style.display = 'none';
    } catch (err) {
      profileAvatarFile = null;
      toast(err.message || '头像读取失败', 'error');
    }
  }

  async function handleCoverSelect(file) {
    if (!file) return;
    try {
      profileCoverFile = await resizeImage(file, 1600, 0.86);
      const url = URL.createObjectURL(profileCoverFile);
      const box = $('#cover-uploader');
      let img = $('#cover-preview');
      if (!img && box) {
        box.querySelector('.profile-cover-fallback')?.remove();
        img = document.createElement('img');
        img.id = 'cover-preview';
        box.prepend(img);
      }
      if (img) img.src = url;
      const hint = $('#cover-hint');
      if (hint) hint.textContent = '点击可重新选择';
    } catch (err) {
      profileCoverFile = null;
      toast(err.message || '背景读取失败', 'error');
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!currentUser) return;
    const button = event.target.querySelector('button[type="submit"]');
    const message = $('#profile-message');
    const ageValue = $('#profile-age').value.trim();
    const age = ageValue ? Number(ageValue) : null;
    const gender = $('#profile-gender').value;
    const bio = $('#profile-bio').value.trim();
    const favoritesPublic = $('#profile-favorites-public')?.checked === true;
    if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
      message.innerHTML = '<div class="form-error">年龄需为 1–120 的整数。</div>';
      return;
    }
    if (button) button.disabled = true;
    try {
      let avatarUrl = currentUser.avatarUrl || '';
      let coverUrl = currentUser.coverUrl || '';
      const fileToDataUrl = file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      if (cloudReady && profileAvatarFile) {
        const path = `${currentUser.id}/avatar-${Date.now()}.jpg`;
        const upload = await sb.storage.from('media').upload(path, profileAvatarFile, {
          contentType: 'image/jpeg',
          upsert: true
        });
        if (upload.error) throw upload.error;
        avatarUrl = sb.storage.from('media').getPublicUrl(path).data.publicUrl;
      } else if (profileAvatarFile) {
        avatarUrl = await fileToDataUrl(profileAvatarFile);
      }
      if (cloudReady && profileCoverFile) {
        const path = `${currentUser.id}/cover-${Date.now()}.jpg`;
        const upload = await sb.storage.from('media').upload(path, profileCoverFile, {
          contentType: 'image/jpeg',
          upsert: true
        });
        if (upload.error) throw upload.error;
        coverUrl = sb.storage.from('media').getPublicUrl(path).data.publicUrl;
      } else if (profileCoverFile) {
        coverUrl = await fileToDataUrl(profileCoverFile);
      }

      if (cloudReady) {
        const baseProfile = {
          display_name: currentUser.displayName || currentUser.username,
          avatar_url: avatarUrl,
          age,
          gender,
          bio
        };
        const baseResult = await sb.from('profiles').update(baseProfile).eq('id', currentUser.id);
        if (baseResult.error) throw baseResult.error;

        // 兼容尚未执行 v6 迁移的数据库：新字段失败时写入 Auth metadata，不阻断基础资料保存。
        const extraResult = await sb.from('profiles').update({
          cover_url: coverUrl,
          favorites_public: favoritesPublic
        }).eq('id', currentUser.id);
        if (extraResult.error) {
          await sb.auth.updateUser({
            data: { cover_url: coverUrl, favorites_public: favoritesPublic }
          });
        }
        Object.assign(currentUser, { coverUrl, favoritesPublic });
        await syncCloud();
      } else {
        const user = db.users.find(u => u.id === currentUser.id);
        const patch = { avatarUrl, coverUrl, favoritesPublic, age, gender, bio };
        if (user) Object.assign(user, patch);
        Object.assign(currentUser, patch);
        saveDB();
      }
      profileAvatarFile = null;
      profileCoverFile = null;
      closeModal();
      toast('个人资料已保存');
      renderRoute();
    } catch (err) {
      message.innerHTML = `<div class="form-error">${escapeHtml(err.message || '保存失败')}</div>`;
    } finally {
      if (button) button.disabled = false;
    }
  }

  function coverImageError(img, category, title) {
    const parent = img.parentElement;
    if (!parent) return;
    parent.classList.add('cover-fallback');
    parent.innerHTML = fallbackCoverInner({ category, title });
  }

  function emailPromptDismissKey() {
    return `origin_email_prompt_dismissed_v804_${currentUser?.id || 'anonymous'}`;
  }

  function isEmailPromptDismissed() {
    if (!currentUser) return true;
    try {
      const dismissedAt = Number(localStorage.getItem(emailPromptDismissKey()) || 0);
      return dismissedAt > 0 && Date.now() - dismissedAt < 14 * 24 * 60 * 60 * 1000;
    } catch {
      return false;
    }
  }

  function dismissEmailPrompt() {
    if (!currentUser) return;
    try { localStorage.setItem(emailPromptDismissKey(), String(Date.now())); } catch {}
    $('#email-bind-banner')?.remove();
  }

  function emailPromptHtml() {
    if (!currentUser || currentUser.emailVerified || isEmailPromptDismissed()) return '';
    return `
      <div class="email-bind-banner" id="email-bind-banner">
        <span class="email-bind-icon">${icon('mail')}</span>
        <div class="email-bind-copy">
          <strong>绑定邮箱，方便找回账号</strong>
          <p>当前账号还未绑定有效邮箱。你也可以稍后在“我的 → 编辑资料”中设置，不会强制退出或限制发帖。</p>
        </div>
        <button class="btn btn-primary btn-sm" type="button" onclick="App.openProfileEditor('email')">立即绑定</button>
        <button class="email-bind-close" type="button" aria-label="暂时关闭" onclick="App.dismissEmailPrompt()">${icon('close')}</button>
      </div>`;
  }

  async function sendBindEmail() {
    if (!requireLogin('绑定邮箱')) return;
    const input = $('#profile-email');
    const message = $('#email-bind-message');
    const button = $('#send-bind-email');
    const email = input?.value.trim().toLowerCase() || '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (message) message.innerHTML = '<div class="form-error">请输入有效邮箱地址。</div>';
      return;
    }
    if (button) button.disabled = true;
    try {
      if (cloudReady) {
        const authResult = await sb.auth.updateUser({
          email,
          data: { contact_email: email, email_verified: false }
        });
        if (authResult.error) throw authResult.error;
        const profileResult = await sb.from('profiles').update({
          contact_email: email,
          email_verified: false
        }).eq('id', currentUser.id);
        if (profileResult.error && !/contact_email|email_verified|column/i.test(profileResult.error.message)) {
          throw profileResult.error;
        }
        Object.assign(currentUser, { contactEmail: email, emailVerified: false });
        if (message) message.innerHTML = '<div class="form-success">验证邮件已发送。请打开邮件中的确认链接完成绑定；如果没有收到，请检查垃圾邮件。</div>';
        toast('绑定验证邮件已发送');
      } else {
        const user = db.users.find(u => u.id === currentUser.id);
        if (user) {
          user.contactEmail = email;
          user.emailVerified = true;
        }
        Object.assign(currentUser, { contactEmail: email, emailVerified: true });
        saveDB();
        if (message) message.innerHTML = '<div class="form-success">邮箱已保存在当前浏览器。</div>';
        toast('邮箱已保存');
      }
    } catch (err) {
      const text = /already|exists|duplicate/i.test(err.message || '')
        ? '该邮箱可能已被其他账号使用。'
        : (err.message || '验证邮件发送失败，请稍后重试。');
      if (message) message.innerHTML = `<div class="form-error">${escapeHtml(text)}</div>`;
    } finally {
      if (button) button.disabled = false;
    }
  }

  function setSearch(value) {
    searchQuery = value;
    if (!['/', '/explore'].includes(parseRoute().path)) {
      go('#/explore');
      return;
    }
    renderFeed();
  }
  function setTag(tag) {
    activeTag = tag;
    renderRoute();
  }
  function goCompose() {
    if (!requireLogin('发帖')) return;
    go('#/compose');
  }
  function openPost(id) { go(`#/post/${encodeURIComponent(id)}`); }

  async function fetchWeather(lat, lon, city) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('weather failed');
      const json = await res.json();
      const code = json.current.weather_code;
      const map = {
        0: ['晴', '☀️'], 1: ['大致晴朗', '🌤️'], 2: ['局部多云', '⛅'], 3: ['阴', '☁️'],
        45: ['有雾', '🌫️'], 48: ['雾凇', '🌫️'], 51: ['小毛毛雨', '🌦️'], 53: ['毛毛雨', '🌦️'],
        55: ['强毛毛雨', '🌧️'], 61: ['小雨', '🌦️'], 63: ['中雨', '🌧️'], 65: ['大雨', '🌧️'],
        71: ['小雪', '🌨️'], 73: ['中雪', '🌨️'], 75: ['大雪', '❄️'], 80: ['阵雨', '🌦️'],
        81: ['强阵雨', '🌧️'], 82: ['暴雨', '⛈️'], 95: ['雷暴', '⛈️'], 96: ['雷暴冰雹', '⛈️'], 99: ['强雷暴', '⛈️']
      };
      const [text] = map[code] || ['未知'];
      weatherCache = {
        city: city || CFG.weather?.city || '当前位置',
        temp: Math.round(json.current.temperature_2m),
        humidity: Math.round(json.current.relative_humidity_2m),
        wind: Math.round(json.current.wind_speed_10m), text,
        icon: weatherIconName(code)
      };
      const slot = $('#weather-slot');
      if (slot) slot.innerHTML = weatherRail();
      const top = $('#top-weather');
      if (top) top.innerHTML = `${icon('cloud')} <b>${weatherCache.temp}°</b>`;
    } catch {
      const slot = $('#weather-slot');
      if (slot) slot.innerHTML = `<div class="rail-card"><h3>本地天气</h3><p style="color:var(--muted);font-size:13px;margin:0">天气暂时获取失败，请检查网络或定位权限。</p></div>`;
    }
  }
  function loadWeather() {
    const w = CFG.weather || {};
    fetchWeather(w.latitude || 31.98, w.longitude || 120.89, w.city || '南通');
  }
  function locateWeather() {
    if (!navigator.geolocation) return toast('当前浏览器不支持定位', 'error');
    toast('正在获取定位…');
    navigator.geolocation.getCurrentPosition(pos => {
      fetchWeather(pos.coords.latitude, pos.coords.longitude, '当前位置');
    }, () => toast('定位失败，已显示默认城市南通', 'error'), { timeout: 9000 });
  }

  function syncThemeColor() {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#050b16' : '#edf4ff');
  }

  function toggleTheme() {
    const root = document.documentElement;
    const light = root.dataset.theme !== 'light';
    root.dataset.theme = light ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, light ? 'light' : 'dark'); } catch {}
    syncThemeColor();
  }
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.dataset.theme = savedTheme;
    syncThemeColor();
  } catch {}

  function addAiMessage(role, text) {
    const box = $('#ai-messages');
    if (!box) return;
    const el = document.createElement('div');
    el.className = `ai-msg ${role}`;
    el.textContent = text;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
  }
  function localAiAnswer(q) {
    const query = q.toLowerCase();
    if (/天气|气温|下雨/.test(q)) return weatherCache ? `当前${weatherCache.city}${weatherCache.text}，气温 ${weatherCache.temp}°C，湿度 ${weatherCache.humidity}%，风速 ${weatherCache.wind} km/h。` : '天气数据正在加载，请稍后再试。';
    if (/云盘|网盘|文件|下载/.test(q)) return `云盘地址是 ${CLOUD_URL}，点击右侧“打开云盘”即可访问。`;
    if (/发帖|发布|上传|图片|视频|封面/.test(q)) return '登录后点击“发帖”，直接输入正文即可（也兼容 Markdown），还可以上传自定义首页封面、多张图片或视频。发布后可在帖子详情中评论、点赞和收藏。';
    if (/登录|注册|账号|管理员/.test(q)) return `点击右上角“登录 / 注册”创建账号。用户名为“${ADMIN_NAME}”的账号会自动成为管理员，可删除任意帖子和评论。`;
    const hits = visiblePosts().slice(0, 5);
    if (hits.length && /文章|帖子|搜索|有没有|关于/.test(q)) return `我找到这些可能相关的内容：\n${hits.map((p, i) => `${i + 1}. 《${p.title}》`).join('\n')}\n点击首页对应卡片即可阅读。`;
    return '我可以帮你检索博客、说明发帖/评论/收藏/上传方法、查询天气或打开云盘。你也可以把想写的主题告诉我，我帮你列一个文章大纲。';
  }
  async function submitAi(event) {
    event.preventDefault();
    if (aiBusy) return;
    const input = $('#ai-input');
    const q = input.value.trim();
    if (!q) return;
    input.value = '';
    addAiMessage('user', q);
    aiBusy = true;
    addAiMessage('bot', '思考中…');
    const thinking = $$('#ai-messages .ai-msg.bot').pop();
    try {
      const contextPosts = db.posts.slice(0, 12).map(p => `《${p.title}》：${p.excerpt}`).join('\n');
      const res = await fetch(CFG.ai?.endpoint || 'https://text.pollinations.ai/openai/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: CFG.ai?.model || 'openai',
          messages: [
            { role: 'system', content: `你是 Origin Community 内置助手。网站有 ${db.posts.length} 篇迁移文章，支持账号、发帖、评论、点赞、收藏、图片视频上传、天气和云盘。回答简洁中文。文章摘要：\n${contextPosts}` },
            { role: 'user', content: q }
          ]
        })
      });
      if (!res.ok) throw new Error('ai failed');
      const data = await res.json();
      const answer = data.choices?.[0]?.message?.content || data.choices?.[0]?.text || '';
      thinking.textContent = answer || localAiAnswer(q);
    } catch {
      thinking.textContent = localAiAnswer(q);
    } finally {
      aiBusy = false;
    }
  }

  function initAi() {
    const panel = $('#ai-panel');
    $('#ai-fab').addEventListener('click', () => {
      panel.classList.add('open');
      panel.setAttribute('aria-hidden', 'false');
      if (!$('#ai-messages').children.length) addAiMessage('bot', '你好，我是 Origin AI。可以帮你找文章、写大纲、查询天气或说明网站功能。');
      setTimeout(() => $('#ai-input')?.focus(), 80);
    });
    $('#ai-close').addEventListener('click', () => {
      panel.classList.remove('open');
      panel.setAttribute('aria-hidden', 'true');
    });
    $('#ai-form').addEventListener('submit', submitAi);

    const zoneEvents = () => {
      const zone = $('#upload-zone');
      if (!zone) return;
      ['dragover', 'dragenter'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('drag'); }));
      ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('drag'); }));
      zone.addEventListener('drop', e => App.handleFiles(e.dataTransfer.files));
    };
    document.addEventListener('change', e => { if (e.target.id === 'post-files') zoneEvents(); });
    window.addEventListener('hashchange', renderRoute);
  }

  window.App = {
    go, openPost, openUser, openThread, goCompose, setSearch, setTag, openAuth, closeModal, submitAuth, sendRegisterLink, logout,
    toggleLike, toggleFavorite, toggleFollow, sendMessage, submitComment, deleteComment, deletePost, togglePin,
    handleFiles, removeFile, handlePostCoverSelect, removePostCover, submitPost, importLegacyPosts, locateWeather, toggleTheme,
    openProfileEditor, handleAvatarSelect, handleCoverSelect, saveProfile, sendBindEmail, dismissEmailPrompt, coverImageError
  };

  async function maybePromptCompleteRegistration() {
    if (!CLOUD_ENABLED || !cloudReady || !sb) return;
    try {
      const pending = readPendingRegister();
      const userResult = await sb.auth.getUser();
      const user = userResult.data?.user;
      if (!user) return;
      const flagged = user.user_metadata?.registration_pending === true;
      const pendingEmail = pending?.email && user.email?.toLowerCase() === pending.email.toLowerCase();
      if (!flagged && !pendingEmail) return;
      if (!flagged && pending?.createdAt && Date.now() - pending.createdAt > 24 * 60 * 60 * 1000) {
        clearPendingRegister();
        return;
      }
      openAuth('complete');
    } catch (err) {
      console.warn('registration completion check failed', err);
    }
  }

  async function bootstrap() {
    if (!location.hash) location.hash = '#/';
    if (CLOUD_ENABLED) {
      $('#app').innerHTML = cloudLoadingHtml();
      try {
        await syncCloud();
      } catch (err) {
        console.error('Supabase bootstrap failed', err);
        cloudBootError = err?.message || '云端初始化失败';
        $('#app').innerHTML = cloudErrorHtml(cloudBootError);
        return;
      }
    }
    renderRoute();
    await maybePromptCompleteRegistration();
  }

  initAi();
  bootstrap();
})();
