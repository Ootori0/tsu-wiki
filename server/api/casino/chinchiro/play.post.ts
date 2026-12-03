import { getSessionUser } from '../../../utils/session'
import { isAdmin } from '../../../utils/permission'
import {
  BET_UNIT, MAX_BET, LEDGER_BET, loadPayouts, loadDealer, dealerDeltaOf, playChinchiro, countPlaysToday, todayStartUtc,
} from '../../../utils/chinchiro'

export default defineEventHandler(async (event) => {
  const db = event.context.cloudflare.env.tsu_wiki_db
  const sessionId = getCookie(event, 'session_id')
  const currentUser = await getSessionUser(db, sessionId ?? '')

  if (!currentUser) {
    throw createError({ statusCode: 401, statusMessage: 'ログインが必要です' })
  }

  const { pcId, bet } = (await readBody(event)) ?? {}
  const betNum = Number(bet)
  if (!Number.isInteger(betNum) || betNum < BET_UNIT || betNum % BET_UNIT !== 0) {
    throw createError({ statusCode: 400, statusMessage: `掛金は${BET_UNIT}万円単位で指定してください` })
  }
  if (betNum > MAX_BET) {
    throw createError({ statusCode: 400, statusMessage: `掛金の上限は${MAX_BET}万円です` })
  }

  const pc = await db.prepare('SELECT id, created_by, money, money_mode FROM pcs WHERE id = ?').bind(pcId).first()
  if (!pc) {
    throw createError({ statusCode: 404, statusMessage: 'PCが見つかりません' })
  }
  if (pc.created_by !== currentUser.id && !isAdmin(currentUser.permissions)) {
    throw createError({ statusCode: 403, statusMessage: '自分のPCでのみ遊べます' })
  }
  // 出納帳のPCは残高を確かめない
  const isLedger = pc.money_mode === 'ledger'
  // 出納帳のPCは掛金を固定する(残高を確かめない代わりに大きく賭けられないようにする)
  if (isLedger && betNum !== LEDGER_BET) {
    throw createError({ statusCode: 400, statusMessage: `出納帳のPCの掛金は${LEDGER_BET}万円固定です` })
  }
  if (!isLedger && pc.money < betNum) {
    throw createError({ statusCode: 409, statusMessage: '所持金が掛金に足りません' })
  }
  const dealer = await loadDealer(event, db)
  const dailyLimit = dealer.dailyLimit
  const playsBefore = await countPlaysToday(db, pc.id)
  if (playsBefore >= dailyLimit) {
    throw createError({ statusCode: 429, statusMessage: `今日のプレイ回数の上限(${dailyLimit}回)に達しました` })
  }

  const payouts = await loadPayouts(event, db)
  const { rolls, hand } = playChinchiro()
  const multiplier = payouts[hand]
  const net = Math.round(betNum * multiplier)

  // ディーラー自身が遊ぶ場合はディーラーとしての増減なし
  const dealerPcId = dealer.pcId && dealer.pcId !== pc.id ? dealer.pcId : null
  const dealerDelta = dealerPcId ? dealerDeltaOf(net, dealer.share) : 0

  // 掛金分の所持金があることを balance_checks の CHECK 制約で確かめてから増減する
  // (足りなければバッチ全体がロールバック。負けで所持金がマイナスになるのは許容)
  let batchResults
  try {
    batchResults = await db.batch([
      ...(isLedger ? [] : [db.prepare('INSERT INTO balance_checks (money) SELECT money - ? FROM pcs WHERE id = ?').bind(betNum, pc.id)]),
      // 同時に遊ばれても上限を超えないよう、残り回数が0以上であることも同じ仕組みで確かめる
      db
        .prepare(
          `INSERT INTO balance_checks (money)
           SELECT ? - 1 - COUNT(*) FROM chinchiro_games WHERE pc_id = ? AND created_at >= ?`
        )
        .bind(dailyLimit, pc.id, todayStartUtc()),
      db.prepare('DELETE FROM balance_checks'),
      db
        .prepare('UPDATE pcs SET money = money + ?, updated_at = datetime(\'now\') WHERE id = ?')
        .bind(net, pc.id),
      ...(dealerPcId
        ? [
            db
              .prepare('UPDATE pcs SET money = money + ?, updated_at = datetime(\'now\') WHERE id = ?')
              .bind(dealerDelta, dealerPcId),
          ]
        : []),
      db
        .prepare(
          `INSERT INTO chinchiro_games (pc_id, bet, rolls, hand, multiplier, net, dealer_pc_id, dealer_delta, played_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(pc.id, betNum, JSON.stringify(rolls), hand, multiplier, net, dealerPcId, dealerDelta, currentUser.id),
    ])
  } catch {
    throw createError({ statusCode: 409, statusMessage: '所持金が掛金に足りないか、今日のプレイ回数の上限に達しました' })
  }

  const updated = await db.prepare('SELECT money FROM pcs WHERE id = ?').bind(pc.id).first()
  return {
    // 画面で読み込み直さずに済むよう、記録した勝負とディーラーの増減も返す
    gameId: batchResults.at(-1)?.meta?.last_row_id ?? null,
    bet: betNum,
    dealerPcId,
    dealerDelta,
    rolls,
    hand,
    multiplier,
    net,
    money: updated.money,
    // 遊ぶ前の回数に今回の1回を足す(数え直さない。上限はバッチの中で確かめ済み)
    playsToday: playsBefore + 1,
    dailyLimit,
  }
})
