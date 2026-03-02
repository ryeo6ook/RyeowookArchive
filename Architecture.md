# RyeowookArchive 项目架构文档

本文档旨在梳理 `RyeowookArchive` 项目的整体架构、核心模块及其工作流，以便后续的维护与修改。

## 1. 项目概述

`RyeowookArchive` 是一个专为整理和展示偶像（厉旭）活动档案、媒体资源、音乐以及相关专题数据而构建的综合性 Web 系统。项目采取前后端分离的思想，但由于环境部署的需要，各模块内部采用 Python (Flask) 提供基础路由和 API 接口，并配合纯前端 HTML/JS/CSS 栈实现复杂的交互逻辑。

整个项目依赖 **Supabase** 作为核心数据库和后端服务（BaaS），以及 **Cloudflare R2** 进行媒体文件的对象存储。

## 2. 目录结构说明

```text
c:\Tools\RyeowookArchive\
├── archive/                   # 前台展示端 (面向公众访问)
│   ├── app.py                 # Flask 后端，负责暴露数据 API 和静态页面服务
│   ├── index.html             # 前台入口页面
│   ├── js/achive.js           # 前台核心业务逻辑 (日历、渲染、数据缓存、主题)
│   ├── css/achive.css         # 前台样式表
│   └── data.json              # 本地数据回退文件 (Fallback)
├── archiveMangement/          # 管理后台端 (面向管理员/受权粉丝)
│   ├── app.py                 # Flask 后端，负责登录校验、链接解析转存 (Cobalt -> R2)
│   ├── templates/             # Jinja2 模板 (login.html, admin.html, home.html)
│   ├── static/js/admin.js     # 后台数据管理和 Supabase 交互的业务逻辑
│   └── home_config.md         # 后台首页配置文件
├── supabase/                  # 数据库设计与配置层
│   ├── sqldatabase.sql        # 核心数据库表结构定义
│   ├── update_users_auth.sql  # 用户权限相关 SQL
│   ├── update_topics_table.sql # 专题表扩展脚本（增加is_hidden字段）
│   ├── add_user_records_count.sql # 用户表扩展脚本（增加records_count字段）
│   └── get_last_update_time   # (RPC) 获取数据库最新更新时间
├── srt-translator-web/        # 独立的辅助工具：视频字幕 (SRT) 翻译 Web 应用
├── weibo_downloader/          # 微博下载器工具链
│   └── unified_process.py     # 统一工作流脚本，整合预处理、数据生成与上传
└── 数据备份/ / 项目备份/       # 历史快照及数据备份存档
```

## 3. 核心模块解析

### 3.1 前台展示端 (`archive/`)
用于向普通访客展示数据，主要有：日历行程、记录流、随机歌词、背景音乐播放以及多样化的主题样式。
- **服务端 (`app.py`)**：
  - 作为静态文件服务器加载 `index.html`。
  - 通过 `/api/data`、`/api/month_data` 接口充当 Supabase 的查询代理。**支持基于 `since` 时间戳的全局增量拉取**：当请求中存在 `since` 参数时，接口会自动解除特定的年月限制，拉取自该时间点起整个数据库中所有发生变更的数据。
  - **服务器缓存机制**：使用内存级别的字典（如 `CACHE_BASE_DATA`, `CACHE_MONTH_DATA`）对 Supabase 的全量响应进行缓存。当请求包含 `since` 参数时，服务将直接查询数据库以返回最新的变更数据，不再使用部分缓存。
  - **更新机制**：提供 `/api/check_update` 接口。每次请求时检查数据库最新 `updated_at` 时间戳。若数据发生改变，更新缓存版本并返回新版本号给前端。
  - **数据分页机制**：针对大规模数据查询，实现了自动分页逻辑。使用 `limit` 和 `offset` 参数循环拉取所有数据，避免因 Supabase API 默认限制（1000条）导致的数据截断问题。
  - **缓存穿透机制**：移除了动态 API 的公共缓存头（`Cache-Control: public, max-age=60`），替换为严格防缓存策略（`no-store, no-cache, must-revalidate, max-age=0`），确保浏览器刷新时能获取最新数据。
  - **增量同步优化**：优化了增量数据拼装逻辑。当增量数据中存在 `topic_records` 但其所属的 `topic` 不在变动列表中时，程序会主动创建一个临时的专题容器（Stub Topic）将其包裹并返回，确保增量数据完整触达前端。
- **客户端 (`js/achive.js`)**：
  - 在前端实现 **Local Storage** 级别的多层数据缓存 (`ryeowook_archive_base_data`，`ryeowook_archive_events_data`) 以实现"秒开"。
  - **加载策略（全量底座 + 全局增量）**：为了提升性能与日历滑动体验，弃用了旧版的“按月懒加载”机制。前端在首次加载或缓存丢失时，会直接利用静态构建的 `data.json` 获取全量历史数据底座；随后在每次挂载时，通过 `/api/check_update` 对比最新数据库时间戳，如发现更新，则仅携带本地版本时间戳 (`since`) 发起一次轻量级的全局增量同步。
  - **本地数据合并 (Delta Merge)**：收到增量数据包后，根据 `id` 或 `date` 对本地缓存进行动态的新增、覆盖修改以及删除（响应中的 `is_deleted = true` 的数据）。算法会智能保护未发生变动的历史记录。
  - 支持复杂的多媒体播放控制（`initMusic`），富文本评论区渲染，及基于外部样式的动态歌词渲染（模板替换）。
  - **专题隐藏与内链跳转**：支持将特定专题设置为隐藏（不在首页横幅显示），并通过 Markdown 风格短代码 `[文本](topic:ID)` 或 `[文本](date:YYYY-MM-DD)` 在活动详情中实现专题间或日期跳转。点击按钮会调用 `handleInternalLink` 函数在浮层内直接刷新或跳转到目标专题/日期的数据。
  - **智能专题显示**：进入专题详情时，自动扫描内部记录。如果发现只有饭拍内容而没有官方内容，则自动将默认视图切换到"饭拍 (F)"模式，提升用户体验。
  - **缓存穿透**：在请求 URL 尾部追加时间戳参数 `t=${Date.now()}`，确保每次页面刷新都能穿透浏览器缓存，获取最新数据。

### 3.2 管理后台端 (`archiveMangement/`)
用于数据的增删改查以及多媒体资料的归档上传。
- **身份验证**：基于 Flask Session 结合 Supabase RPC (如 `login_user`, `register_fan`) 完成用户鉴权，分为 Admin 与 Fan 角色。
- **全自动媒体抓取 (`/api/parse-link`)**：
  - 后台支持输入社交媒体链接（如 Twitter, YouTube, Instagram, Bilibili）。
  - 后端利用第三方服务 [Cobalt API](https://cobalt.tools/) 自动提取媒体直链。
  - 提取后，在 Flask 服务端通过 Python Requests 以流式下载文件，并直接 POST 转发至自建的 **Cloudflare R2 Worker** 完成永久云端存储，最后向前端返回 R2 的永久访问 URL。
- **客户端交互 (`static/js/admin.js` 与 `static/js/data-adapter.js`)**：
  - 直接调用 Supabase API 完成数据（表：`days`, `records`, `topics`, `themes` 等）的 CRUD。
  - **专题属性扩展**：支持专题属性扩展（如"隐藏专题"开关），通过 `is_hidden` 字段控制前台可见性。
  - **活动记录复制功能**：支持单日记录和专题活动的跨专题复制，通过 `copyTopicRecordToTopic` 核心逻辑实现一键复制。
  - **用户贡献统计**：在用户管理列表中展示"提报活动记录数"，通过 `records_count` 字段统计用户贡献。
  - **语法帮助页面**：提供"📖 语法帮助"入口，展示内链跳转、成员评论语法、Tag使用等操作说明。
  - **数据分页机制**：前端实现自动分页拉取，使用 `_fetchAll` 辅助函数循环拉取所有数据，避免 Supabase API 默认限制导致的数据截断。
  - **软删除重构**：所有数据删除操作从物理删除改为逻辑删除（`UPDATE is_deleted=true`），支持增量同步。

### 3.3 数据库层 (`supabase/`)
项目采用 PostgreSQL 作为底层。表结构包括但不限于：
- **核心数据表**：`days` (日期主表), `records` (每日具体行程/记录), `topics` (专题), `themes` (主题样式)。
- **周边资源表**：`bgm` (背景音乐), `lyrics` (歌词), `lyric_styles` (歌词样式), `avatars` (动态头像库), `members` (成员库)。
- **增量同步机制**：所有核心表均具有 `updated_at` (最后更新时间) 和 `is_deleted` (软删除标记) 字段。任何记录被 `UPDATE` 时（包括管理员通过 `data-adapter.js` 将 `is_deleted` 设为 `true` 的软删除操作），`updated_at` 将由全局数据库触发器自动刷新。
- **专题扩展字段**：`topics` 表新增 `is_hidden BOOLEAN DEFAULT FALSE` 字段，用于控制专题在前台首页的可见性。
- **用户统计字段**：`users` 表新增 `records_count INTEGER DEFAULT 0` 字段，用于统计用户提报的活动记录数，通过触发器自动维护。
- **特殊机制 (RPC 函数)**：设计了 `get_last_update_time` 函数，用于获取全库最新的一条 `updated_at` 记录，供前台判断是否需要更新。

### 3.4 微博下载器工具链 (`weibo_downloader/`)
用于自动化处理微博等社交媒体数据的爬取、清洗、分类和上传。
- **统一工作流 (`unified_process.py`)**：整合了预处理、数据生成与上传的全流程，支持命令行参数控制处理步骤。
- **预处理阶段**：整合了关键词筛选清理、JSON 数据清洗精简、自动打标签、日期智能分类等功能。
- **数据生成与上传**：自动调用 `dataToJson.py` 核心逻辑，实现图片/截图上传至 Cloudflare R2，视频上传至 Bilibili，并生成标准记录 JSON。
- **Bilibili 详情 JSON 解析**：支持直接解析 `.info.json` 文件，提取封面、标题、描述等信息，自动归类上传。
- **智能分类与队友名单联动**：引入 `TEAMMATES` 队友名单自动判定机制，自动添加高亮标签并分类存储。
- **防重机制**：自动跳过已存在的视频链接和指定关键词项目，避免重复处理。

## 4. 关键数据流图

### 4.1 用户浏览数据流（前台缓存策略与增量更新）
```mermaid
Browser -> 判断 LocalStorage (是否有 events_data)
  |-- 无缓存：异步请求静态文件 data.json (获取全量历史底座) -> 存入内存
  |-- 有缓存：直接读取内存并渲染
  
Browser -> archive Flask (/api/check_update?t=123) -> Supabase (RPC: last_update)
  | 
  |-- 如果无变化：停止请求，保持当前 UI
  |
  |-- 如果有变化：返回新 Version 
      -> Browser 发起全局增量请求 (/api/data?since={本地缓存的时间戳}) 
      -> archive Flask 不限月份，直接查询 Supabase 获取所有近期更新后（含软删除标记）的数据包 
      -> Browser 收到增量数据并执行合并算法 (Delta Merge)
      -> 移除 `is_deleted=true` 的数据，覆盖/新增变更数据到原有的全量底座中 
      -> 更新 Browser LocalStorage 缓存，热重绘 UI。
```

### 4.2 管理员收录资源流
```mermaid
Admin Input URL -> /api/parse-link (archiveMangement) -> Cobalt API 获取真实媒体链接
   -> Flask 下载媒体流 -> 上传至 Cloudflare R2 Worker -> 获取云端 R2 URL
   -> 返回前台表单 -> Admin 点击保存 -> Supabase Insert/Update -> 触发全局 Update Time 更新。
```

### 4.3 微博下载器工作流
```mermaid
原始数据 -> 预处理 (关键词筛选、JSON清洗、打标签、日期分类)
   -> 数据生成 (图片上传R2、视频上传Bilibili、生成记录JSON)
   -> 防重检查 (跳过已存在链接和关键词项目)
   -> 智能分类 (队友识别、自动标签、分类存储)
   -> 输出标准JSON供网站使用。
```

## 5. 环境变量与部署依赖
该项目依赖于众多环境变量才能正常工作：
- **Supabase**：`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY`
- **文件存储 (Cloudflare R2)**：`R2_PASSWORD` (验证 R2 Worker 权限的密码)
- **Flask 服务**：`PORT`, `SECRET_KEY`
- **微博下载器**：`BILIBILI_COOKIES` (B站Cookie文件路径), `CLOUDFLARE_R2_ACCESS_KEY`, `CLOUDFLARE_R2_SECRET_KEY`

运行要求：
- `python >= 3.9`
- 依赖项请分别参考 `archive/requirements.txt` 和 `archiveMangement/requirements.txt` (`Flask`, `supabase`, `requests` 等)。
- 微博下载器额外依赖：`yt-dlp`, `gallery-dl`, `requests`, `bilibili-api-python` 等。
