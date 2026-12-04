-- PCの持ち主が「自分のPCの出品」から変えた価格・在庫の履歴
-- (商品やユーザーが消えても残すため、商品名・ユーザー名もその時点のものを入れる)
CREATE TABLE shop_item_edits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER,
  item_name TEXT NOT NULL,
  user_id INTEGER,
  user_name TEXT NOT NULL,
  old_price INTEGER NOT NULL,
  new_price INTEGER NOT NULL,
  old_stock INTEGER, -- NULL=無制限
  new_stock INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_shop_item_edits_item ON shop_item_edits (item_id, created_at);
