-- ==========================================
-- RyeowookArchive Supabase 初始化脚本
-- 整合了所有表结构、权限、增量同步及缓存逻辑
-- 运行此脚本以初始化一个全新的数据库实例
-- ==========================================

-- ==========================================
-- 1. 扩展与基础设置
-- ==========================================
CREATE EXTENSION IF NOT EXISTS pgcrypto;


-- ==========================================
-- 2. 用户与权限模块
-- ==========================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('admin', 'fan')),
    records_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login TIMESTAMPTZ
);

CREATE INDEX idx_users_username ON users(username);

CREATE TABLE operation_logs (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT NOT NULL, -- 'INSERT', 'UPDATE', 'DELETE'
    target_table TEXT NOT NULL,
    target_id TEXT,
    details JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ==========================================
-- 3. 核心业务表
-- ==========================================
CREATE TABLE days (
    date DATE PRIMARY KEY,
    badges JSONB DEFAULT '{"bubble": false, "instagram": false, "youtube": false, "x": false}',
    cover TEXT,
    "order" INT DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE records (
    id TEXT PRIMARY KEY,
    day_date DATE REFERENCES days(date) ON DELETE CASCADE,
    "time" TEXT,
    "order" INT DEFAULT 0,
    title JSONB, -- {"zh": "...", "ko": "..."}
    media JSONB, -- [{"type": "image", "url": "..."}, ...]
    content_html TEXT,
    is_fan BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE topics (
    id TEXT PRIMARY KEY,
    title TEXT,
    color TEXT,
    banner TEXT,
    "order" INT DEFAULT 0,
    is_fan BOOLEAN DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE topic_records (
    id TEXT PRIMARY KEY,
    topic_id TEXT REFERENCES topics(id) ON DELETE CASCADE,
    date DATE,
    "time" TEXT,
    "order" INT DEFAULT 0,
    title JSONB,
    description TEXT,
    media JSONB,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE themes (
    id SERIAL PRIMARY KEY,
    name TEXT,
    data JSONB,
    "order" INT DEFAULT 0,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE bgm (
    id TEXT PRIMARY KEY,
    name TEXT,
    artist TEXT,
    url TEXT,
    cover TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE lyrics (
    id SERIAL PRIMARY KEY,
    song TEXT,
    song_ko TEXT,
    lines JSONB,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE lyric_styles (
    id TEXT PRIMARY KEY,
    style_data JSONB,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE members (
    id SERIAL PRIMARY KEY,
    name TEXT,
    display_name TEXT,
    avatar TEXT,
    nicknames JSONB DEFAULT '[]',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);

CREATE TABLE avatars (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT,
    url TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    is_deleted BOOLEAN DEFAULT FALSE
);


-- ==========================================
-- 4. 增量同步与缓存支持机制
-- ==========================================
CREATE TABLE IF NOT EXISTS public.last_updates (
    table_name TEXT PRIMARY KEY,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.last_updates (table_name, updated_at)
VALUES 
    ('days', now()), ('topics', now()), ('themes', now()), ('members', now()), 
    ('bgm', now()), ('lyrics', now()), ('lyric_styles', now()), ('avatars', now()), 
    ('records', now()), ('topic_records', now())
ON CONFLICT (table_name) DO NOTHING;


-- ==========================================
-- 5. 触发器函数定义
-- ==========================================

-- 5.1 自动维护用户的 records_count
CREATE OR REPLACE FUNCTION maintain_user_records_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.created_by IS NOT NULL THEN
            UPDATE users SET records_count = records_count + 1 WHERE id = NEW.created_by;
        END IF;
        RETURN NEW;
    END IF;
    IF TG_OP = 'DELETE' THEN
        IF OLD.created_by IS NOT NULL THEN
            UPDATE users SET records_count = records_count - 1 WHERE id = OLD.created_by;
        END IF;
        RETURN OLD;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        IF OLD.created_by IS DISTINCT FROM NEW.created_by THEN
            IF OLD.created_by IS NOT NULL THEN
                UPDATE users SET records_count = records_count - 1 WHERE id = OLD.created_by;
            END IF;
            IF NEW.created_by IS NOT NULL THEN
                UPDATE users SET records_count = records_count + 1 WHERE id = NEW.created_by;
            END IF;
        END IF;
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 5.2 自动更新行的 updated_at 字段 (供客户端增量同步)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 5.3 自动更新表级 last_updates (供检测是否有全局更新)
CREATE OR REPLACE FUNCTION public.update_last_modified()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.last_updates (table_name, updated_at)
    VALUES (TG_TABLE_NAME, timezone('utc'::text, now()))
    ON CONFLICT (table_name) 
    DO UPDATE SET updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ==========================================
-- 6. 绑定触发器
-- ==========================================

-- 绑定 records_count 维护触发器
CREATE TRIGGER trigger_maintain_records_count AFTER INSERT OR UPDATE OR DELETE ON records FOR EACH ROW EXECUTE FUNCTION maintain_user_records_count();
CREATE TRIGGER trigger_maintain_topic_records_count AFTER INSERT OR UPDATE OR DELETE ON topic_records FOR EACH ROW EXECUTE FUNCTION maintain_user_records_count();

-- 绑定行级 updated_at 及表级 last_updates 触发器
DO $$
DECLARE
    t text;
BEGIN
    FOR t IN 
        SELECT unnest(ARRAY['days', 'topics', 'themes', 'members', 'bgm', 'lyrics', 'lyric_styles', 'avatars', 'records', 'topic_records'])
    LOOP
        -- 行级触发器 (BEFORE UPDATE)
        EXECUTE format('CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', t, t);
        -- 表级触发器 (AFTER INSERT OR UPDATE OR DELETE)
        EXECUTE format('CREATE TRIGGER update_last_modified_trigger AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH STATEMENT EXECUTE FUNCTION public.update_last_modified()', t);
    END LOOP;
END;
$$;


-- ==========================================
-- 7. 存储过程 (RPC API)
-- ==========================================

-- 7.1 获取全局最后更新时间 (供客户端查询)
CREATE OR REPLACE FUNCTION public.get_last_update_time()
RETURNS TEXT AS $$
DECLARE
    max_time TIMESTAMP WITH TIME ZONE;
BEGIN
    SELECT MAX(updated_at) INTO max_time FROM public.last_updates;
    RETURN to_char(max_time, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
END;
$$ LANGUAGE plpgsql;

-- 7.2 后台登录鉴权
CREATE OR REPLACE FUNCTION login_user(p_username TEXT, p_password TEXT)
RETURNS JSON AS $$
DECLARE
    v_user RECORD;
BEGIN
    SELECT id, username, role INTO v_user
    FROM users
    WHERE username = p_username AND password_hash = crypt(p_password, password_hash);

    IF FOUND THEN
        UPDATE users SET last_login = NOW() WHERE id = v_user.id;
        RETURN row_to_json(v_user);
    ELSE
        RETURN NULL;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 7.3 后台粉丝账号注册
CREATE OR REPLACE FUNCTION register_fan(p_username TEXT, p_password TEXT, p_email TEXT)
RETURNS JSON AS $$
DECLARE
    v_user RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM users WHERE username = p_username) THEN
        RAISE EXCEPTION 'Username already exists';
    END IF;

    INSERT INTO users (username, email, password_hash, role)
    VALUES (p_username, p_email, crypt(p_password, gen_salt('bf')), 'fan')
    RETURNING id, username, role INTO v_user;

    RETURN row_to_json(v_user);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


-- ==========================================
-- 8. 权限分配与默认数据注入
-- ==========================================

-- 赋权给匿名端访问最后更新时间 RPC
GRANT SELECT ON public.last_updates TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_last_update_time() TO anon, authenticated, service_role;

-- 插入默认管理员账号
INSERT INTO users (username, email, password_hash, role)
VALUES (
    'ryiuki', 
    'ryeo6ook@gmail.com', 
    crypt('Ryeo6ook', gen_salt('bf')),
    'admin'
) ON CONFLICT (username) DO NOTHING;
