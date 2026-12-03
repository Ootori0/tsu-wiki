import { cached } from './cache'

// チンチロ(賭博黙示録カイジの地下チンチロのルールを1人用に簡略化)
// サイコロ3つを最大3回振り、役が出た時点で終了。3回とも役なしなら「目なし」
// 倍率は掛金に対する所持金の増減(マイナスは負け)

export const CHINCHIRO_HANDS = [
  'pinzoro', 'zorome', 'shigoro',
  'point6', 'point5', 'point4', 'point3', 'point2', 'point1',
  'menashi', 'hifumi',
]

export const DEFAULT_PAYOUTS = {
  pinzoro: 5,
  zorome: 3,
  shigoro: 2,
  point6: 1,
  point5: 0.5,
  point4: 0,
  point3: -0.5,
  point2: -0.75,
  point1: -1,
  menashi: -1,
  hifumi: -2,
}

export const BET_UNIT = 10 // 掛金は10万円単位で、最低も10万円(所持金は万円単位)
export const MAX_ROLLS = 3
export const MAX_BET = 1000 // 掛金の上限(1000万円)
export const LEDGER_BET = 100 // 出納帳のPCの掛金(100万円固定)
export const DAILY_PLAY_LIMIT = 8 // PCごとの1日のプレイ回数上限の既定値(日本時間0時に戻る。管理画面で変えられる)
export const MAX_DAILY_PLAY_LIMIT = 1000

// 日本時間の今日0時を、DBの created_at と同じ形式(UTC 'YYYY-MM-DD HH:MM:SS')で返す
export function todayStartUtc() {
  const jstNow = new Date(Date.now() + 9 * 60 * 60 * 1000)
  const jstMidnight = Date.UTC(jstNow.getUTCFullYear(), jstNow.getUTCMonth(), jstNow.getUTCDate())
  return new Date(jstMidnight - 9 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ')
}

// 今日のプレイ回数(インデックス (pc_id, created_at) で今日の分だけ数える)
export function countPlaysTodayStatement(db, pcId) {
  return db
    .prepare('SELECT COUNT(*) AS c FROM chinchiro_games WHERE pc_id = ? AND created_at >= ?')
    .bind(pcId, todayStartUtc())
}

export async function countPlaysToday(db, pcId) {
  const row = await countPlaysTodayStatement(db, pcId).first()
  return row?.c ?? 0
}

// 出目から役を判定(役なしは null)
export function judgeRoll(dice) {
  const [a, b, c] = [...dice].sort((x, y) => x - y)
  if (a === b && b === c) return a === 1 ? 'pinzoro' : 'zorome'
  if (a === 4 && b === 5 && c === 6) return 'shigoro'
  if (a === 1 && b === 2 && c === 3) return 'hifumi'
  if (a === b) return `point${c}`
  if (b === c) return `point${a}`
  return null
}

function rollDie() {
  // 偏りのない 1〜6 (252以上は捨てる)
  const buf = new Uint8Array(1)
  do {
    crypto.getRandomValues(buf)
  } while (buf[0] >= 252)
  return (buf[0] % 6) + 1
}

export function playChinchiro() {
  const rolls = []
  for (let i = 0; i < MAX_ROLLS; i++) {
    const dice = [rollDie(), rollDie(), rollDie()]
    rolls.push(dice)
    const hand = judgeRoll(dice)
    if (hand) return { rolls, hand }
  }
  return { rolls, hand: 'menashi' }
}

export async function loadPayouts(event, db) {
  const { results } = await cached(event, 'casino:payouts', () =>
    db.prepare('SELECT hand, multiplier FROM chinchiro_payouts').all()
  )
  const payouts = { ...DEFAULT_PAYOUTS }
  for (const r of results) {
    if (r.hand in payouts) payouts[r.hand] = r.multiplier
  }
  return payouts
}

// ディーラー設定と1日の回数上限: { pcId, pcName, share(%), dailyLimit }。未設定なら pcId は null
export function loadDealer(event, db) {
  return cached(event, 'casino:dealer', () => loadDealerFromDb(db))
}

async function loadDealerFromDb(db) {
  const { results } = await db.prepare('SELECT key, value FROM casino_settings').all()
  const map = Object.fromEntries(results.map((r) => [r.key, r.value]))
  const pcId = map.dealer_pc_id ? Number(map.dealer_pc_id) : null
  const share = map.dealer_share !== undefined && map.dealer_share !== null ? Number(map.dealer_share) : 100
  const dailyLimit = map.daily_limit !== undefined && map.daily_limit !== null ? Number(map.daily_limit) : DAILY_PLAY_LIMIT

  let pcName = null
  if (pcId) {
    const pc = await db.prepare('SELECT name FROM pcs WHERE id = ?').bind(pcId).first()
    if (!pc) return { pcId: null, pcName: null, share, dailyLimit } // ディーラーのPCが削除済み
    pcName = pc.name
  }
  return { pcId, pcName, share, dailyLimit }
}

// プレイヤーの増減に対するディーラーの増減(負けの share% を受け取り、勝ちの share% を支払う)
export function dealerDeltaOf(net, share) {
  return -Math.round((net * share) / 100)
}
