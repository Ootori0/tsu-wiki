CREATE TABLE spells (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK (category IN ('magic', 'tool', 'other')),
  name TEXT NOT NULL,
  cost TEXT,
  condition TEXT,
  damage TEXT,
  effect TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_spells_category ON spells(category);

CREATE TABLE setting_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE faq_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  permissions TEXT NOT NULL DEFAULT '[]', -- JSON配列文字列
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY, -- ランダムトークン
  user_id INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);


CREATE TABLE magics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('魔法', '魔道具', 'AF', '魔術・その他')),
  visible_permissions TEXT NOT NULL DEFAULT '[]', -- JSON配列(閲覧可能権限)
  created_by INTEGER NOT NULL,
  name TEXT NOT NULL,
  owner TEXT, -- 所持者(自由記述)
  owner_pc_id INTEGER, -- 所持者を自分のPCにしたとき、そのPC(NULL なら owner の自由記述)
  tags TEXT NOT NULL DEFAULT '[]', -- JSON配列
  cost TEXT,
  condition TEXT,
  effect TEXT,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE INDEX idx_magics_type ON magics(type);

CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE affiliations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE pcs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_by INTEGER NOT NULL,
  name TEXT NOT NULL,
  image_url TEXT, -- R2 の画像(/api/images/...)
  image_bg TEXT NOT NULL DEFAULT '', -- 画像の背景色(#rrggbb。空なら標準の黄色)
  is_lost INTEGER NOT NULL DEFAULT 0, -- 0/1 ロスト(死亡・引退など)
  affiliation TEXT, -- affiliations.name
  office TEXT NOT NULL DEFAULT '', -- 事務所(自由記述)
  grade INTEGER NOT NULL DEFAULT 10 CHECK (grade BETWEEN 1 AND 10),
  no_grade INTEGER NOT NULL DEFAULT 0, -- 1: 級を空欄にした(このとき grade は使わない)
  memo TEXT,
  items TEXT NOT NULL DEFAULT '', -- 持ち物(自由記述)
  stats TEXT NOT NULL DEFAULT '{}', -- ステータス(CoC6版。JSON)
  show_stats INTEGER NOT NULL DEFAULT 0, -- 0/1 ステータスをPCタブに公開するか
  is_representative INTEGER NOT NULL DEFAULT 0, -- 0/1 協会の代表
  is_office_representative INTEGER NOT NULL DEFAULT 0, -- 0/1 事務所の代表
  show_title INTEGER NOT NULL DEFAULT 1, -- 0/1 名前と一緒に肩書きを表示するか
  show_office INTEGER NOT NULL DEFAULT 1, -- 0/1 肩書きに事務所を表示するか
  money INTEGER NOT NULL DEFAULT 0, -- 所持金(万円単位。カジノの負けでマイナスになり得る)
  money_mode TEXT NOT NULL DEFAULT 'money' CHECK (money_mode IN ('money', 'ledger')), -- money: 所持金 / ledger: 出納帳(money は未清算の合計)
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE INDEX idx_pcs_created_by ON pcs(created_by);


CREATE TABLE shop_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop TEXT NOT NULL CHECK (shop IN ('魔法店', '武器屋')),
  shop_category TEXT NOT NULL DEFAULT '', -- 魔法店の分類(魔法・装飾品・医薬品・その他)。武器屋は空
  name TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  stock INTEGER CHECK (stock IS NULL OR stock >= 0), -- NULL=無制限
  description TEXT NOT NULL DEFAULT '',
  discount_price INTEGER CHECK (discount_price IS NULL OR discount_price >= 0), -- 割引価格(NULL=割引なし)
  discount_stock INTEGER NOT NULL DEFAULT 0 CHECK (discount_stock >= 0), -- 割引の在庫(残っている間は通常販売より優先)
  item_size TEXT NOT NULL DEFAULT 'none' CHECK (item_size IN ('large', 'medium', 'small', 'none')), -- 買ったとき所持品に入れる大きさ
  item_per_slot INTEGER NOT NULL DEFAULT 1 CHECK (item_per_slot >= 1), -- 何個で1つ分の大きさか
  set_size INTEGER NOT NULL DEFAULT 1 CHECK (set_size >= 1), -- N個セット販売(価格・在庫はセット単位)
  item_category TEXT NOT NULL DEFAULT 'storage' CHECK (item_category IN ('cargo', 'equipment', 'storage')), -- 買ったとき所持品のどこに入れるか
  item_modifiers TEXT NOT NULL DEFAULT '{}', -- ステータスへの補正 JSON
  listed_by INTEGER, -- 魔陵が自作で出品した商品の出品者(ユーザー)。KP が登録した商品は NULL
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL,
  item_id INTEGER, -- 商品削除後も履歴は残す
  shop TEXT NOT NULL,
  item_name TEXT NOT NULL, -- 購入時点の商品名
  price INTEGER NOT NULL, -- 購入時点の単価
  quantity INTEGER NOT NULL,
  total INTEGER NOT NULL,
  purchased_by INTEGER NOT NULL, -- 操作したユーザー
  discount INTEGER NOT NULL DEFAULT 0, -- 割引販売で買ったか(0/1)
  set_size INTEGER NOT NULL DEFAULT 1, -- 買ったときの1セットの個数(quantity はセット数)
  carry_in INTEGER NOT NULL DEFAULT 0, -- 持ち込み(過去や別のルートで手に入れた分を追加した記録。代金0・在庫は減らさない)
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_purchases_pc_time ON purchases(pc_id, created_at);
CREATE INDEX idx_purchases_time ON purchases(created_at);

CREATE TABLE shop_item_sellers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  pc_id INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0), -- 1個売れるごとに販売者へ入る金額
  UNIQUE (item_id, pc_id),
  FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE,
  FOREIGN KEY (pc_id) REFERENCES pcs(id) ON DELETE CASCADE
);

-- 割引販売の販売者(通常販売の販売者とは別に設定する)
CREATE TABLE shop_item_discount_sellers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  pc_id INTEGER NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0), -- 割引で1個売れるごとに販売者へ入る金額
  UNIQUE (item_id, pc_id),
  FOREIGN KEY (item_id) REFERENCES shop_items(id) ON DELETE CASCADE,
  FOREIGN KEY (pc_id) REFERENCES pcs(id) ON DELETE CASCADE
);

CREATE TABLE purchase_payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL,
  pc_id INTEGER NOT NULL, -- 販売者
  amount INTEGER NOT NULL, -- 実際に入った金額(1個あたり×個数)
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_purchase_payouts_pc_time ON purchase_payouts(pc_id, created_at);
CREATE INDEX idx_purchase_payouts_time ON purchase_payouts(created_at);
CREATE INDEX idx_purchase_payouts_purchase ON purchase_payouts(purchase_id);

-- 店の購入時に所持金がマイナスにならないことを確かめるための一時テーブル(常に空)
CREATE TABLE balance_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  money INTEGER NOT NULL CHECK (money >= 0)
);

-- チンチロの払い戻し倍率(掛金に対する増減の倍率。マイナスは負け)
CREATE TABLE chinchiro_payouts (
  hand TEXT PRIMARY KEY,
  multiplier REAL NOT NULL
);

CREATE TABLE chinchiro_games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL,
  bet INTEGER NOT NULL,
  rolls TEXT NOT NULL, -- JSON配列 [[1,2,3], ...]
  hand TEXT NOT NULL,
  multiplier REAL NOT NULL,
  net INTEGER NOT NULL, -- 所持金の増減
  dealer_pc_id INTEGER, -- このゲームのディーラー(いなければNULL)
  dealer_delta INTEGER NOT NULL DEFAULT 0, -- ディーラーの所持金の増減
  played_by INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_chinchiro_games_pc_time ON chinchiro_games(pc_id, created_at);
CREATE INDEX idx_chinchiro_games_dealer_time ON chinchiro_games(dealer_pc_id, created_at);
CREATE INDEX idx_chinchiro_games_time ON chinchiro_games(created_at);

-- チンチロの古い勝負記録を、PC・ディーラー・月(日本時間)ごとにまとめた月計
-- 管理者画面の「履歴の圧縮」で、7日より前の勝負を chinchiro_games からここへ移す
CREATE TABLE chinchiro_monthly (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL, -- プレイヤー
  dealer_pc_id INTEGER NOT NULL DEFAULT 0, -- ディーラー(0=なし)
  month TEXT NOT NULL, -- 'YYYY-MM'(日本時間)
  plays INTEGER NOT NULL, -- 勝負の回数
  bet_total INTEGER NOT NULL, -- 掛金の合計
  net_total INTEGER NOT NULL, -- プレイヤーの所持金の増減の合計
  dealer_delta_total INTEGER NOT NULL, -- ディーラーの所持金の増減の合計
  created_at TEXT NOT NULL, -- まとめた勝負のうち最後の日時(履歴の並び順に使う)
  UNIQUE (pc_id, dealer_pc_id, month)
);

CREATE INDEX idx_chinchiro_monthly_pc ON chinchiro_monthly(pc_id);
CREATE INDEX idx_chinchiro_monthly_dealer ON chinchiro_monthly(dealer_pc_id);

-- カジノの設定(dealer_pc_id: ディーラーPC / dealer_share: ディーラーの負担・受取割合(%))
CREATE TABLE casino_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

-- 所持金の手動での増減履歴(店・カジノの増減はそれぞれの履歴テーブルに残る)
CREATE TABLE money_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL,
  amount INTEGER NOT NULL, -- 増減額
  balance_after INTEGER NOT NULL, -- 反映後の所持金
  reason TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'manual', -- manual: 手動の増減 / settle: 出納帳の清算 / mode: 所持金・出納帳の切替
  created_by INTEGER NOT NULL, -- 操作したユーザー
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_money_logs_pc_time ON money_logs(pc_id, created_at);
CREATE INDEX idx_money_logs_time ON money_logs(created_at);

-- ログイン失敗の記録(総当たり対策。古い記録はログイン時に削除する)
CREATE TABLE login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  ip TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_login_attempts_name ON login_attempts(name, created_at);
CREATE INDEX idx_login_attempts_ip ON login_attempts(ip, created_at);

-- PCの所持品
CREATE TABLE pc_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  size TEXT NOT NULL DEFAULT 'none' CHECK (size IN ('large', 'medium', 'small', 'none')), -- 荷物の大きさ(大5・中3・小1・なし0)
  per_slot INTEGER NOT NULL DEFAULT 1 CHECK (per_slot >= 1), -- 何個で1つ分の大きさになるか(御札は10枚で小)
  category TEXT NOT NULL DEFAULT 'cargo' CHECK (category IN ('cargo', 'equipment', 'storage')), -- cargo: 荷物(コストに数える) / equipment: 装備品(コスト免除・補正あり) / storage: 倉庫
  effect TEXT NOT NULL DEFAULT '',
  modifiers TEXT NOT NULL DEFAULT '{}', -- ステータスへの補正 JSON {"STR":1}
  shop_item_id INTEGER, -- 魔法店/武器屋で買ったものは元の商品
  magic_id INTEGER, -- 魔道具・AFとして作った魔法(所持者のPCの倉庫に入れる)
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (pc_id) REFERENCES pcs(id) ON DELETE CASCADE
);

CREATE INDEX idx_pc_items_pc ON pc_items(pc_id);

-- カジノの「Showdown」(魔術《Showdown》を元にした、ディーラーとのカード勝負)
-- 設定(配当・嘘の確率・Raise の料金と回数・1日の回数・プレイヤーのダイス・ディーラー)は casino_settings に showdown_ で始まるキーで置く
CREATE TABLE showdown_games (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pc_id INTEGER NOT NULL,
  bet INTEGER NOT NULL,
  raises INTEGER NOT NULL DEFAULT 0, -- 公開札を破った回数
  raise_fee_total INTEGER NOT NULL DEFAULT 0, -- Raise で払った合計
  cards TEXT NOT NULL, -- JSON 7枠(左4枠が公開札、右3枠が手札。破れた枠は null)
  declared TEXT NOT NULL, -- ディーラーが宣言している役
  status TEXT NOT NULL DEFAULT 'playing' CHECK (status IN ('playing', 'win', 'lose', 'push', 'fold')),
  hand TEXT, -- 勝負したときの実際の役
  result TEXT, -- JSON 勝負の詳細(最終の札・役に使った札・ダメージ・ダイス・嘘だったか)
  payout INTEGER NOT NULL DEFAULT 0, -- 戻った金額(掛金込み)
  net INTEGER NOT NULL DEFAULT 0, -- 所持金の増減(勝負中は 掛金とRaiseの料金の分のマイナス)
  dealer_pc_id INTEGER, -- 終わったときのディーラー
  dealer_delta INTEGER NOT NULL DEFAULT 0, -- ディーラーの所持金の増減
  played_by INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  finished_at TEXT,
  player_mp INTEGER, -- MP とターンで戦う形にしてからの勝負: プレイヤーの MP
  dealer_mp INTEGER, -- ディーラーの MP
  log TEXT -- JSON 起きたことの記録
);
CREATE INDEX idx_showdown_games_pc_time ON showdown_games(pc_id, created_at);
CREATE INDEX idx_showdown_games_dealer_time ON showdown_games(dealer_pc_id, created_at);
CREATE INDEX idx_showdown_games_time ON showdown_games(created_at);
-- 1つのPCが同時に進められる勝負は1つだけ
CREATE UNIQUE INDEX idx_showdown_games_playing ON showdown_games(pc_id) WHERE status = 'playing';

-- 期限付きのアカウント作成リンク(1リンクで1アカウントだけ作れる。トークンは SHA-256 だけ保存)
CREATE TABLE invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  created_by INTEGER,
  expires_at TEXT NOT NULL, -- UTC 'YYYY-MM-DD HH:MM:SS'
  used_at TEXT,
  used_by INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_invites_created_at ON invites (created_at);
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
  note TEXT NOT NULL DEFAULT '', -- 出品・割引・取り下げなどの操作の内容
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_shop_item_edits_item ON shop_item_edits (item_id, created_at);
