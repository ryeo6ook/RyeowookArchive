-- 添加 is_hidden 字段到 topics 表，用于控制专题是否在首页显示
-- 默认值为 FALSE (显示)
ALTER TABLE topics ADD COLUMN is_hidden BOOLEAN DEFAULT FALSE;

-- 可选：更新现有数据（如果需要）
-- UPDATE topics SET is_hidden = FALSE;
