-- 権限「魔陵」: 既存商品の割引出品と、自作の商品の出品ができる(専用ページ /maryo)
-- listed_by: 魔陵が自作で出品した商品の出品者(ユーザー)。KP が登録した商品は NULL
ALTER TABLE shop_items ADD COLUMN listed_by INTEGER;
-- 出品・割引・取り下げなど、価格と在庫の変更以外の操作の内容
ALTER TABLE shop_item_edits ADD COLUMN note TEXT NOT NULL DEFAULT '';
INSERT INTO permissions (name) SELECT '魔陵' WHERE NOT EXISTS (SELECT 1 FROM permissions WHERE name = '魔陵');
