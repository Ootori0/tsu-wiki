import { getSessionUser } from './session'
import { isMaryo } from './permission'
import { invalidateCache } from './cache'
import { parseShopItemBody } from './shop'

// 魔陵の出品(既存商品の割引出品・自作の商品の出品)で共通に使うもの
// 売れたときは、割引価格・価格がそのまま出品したPCに入る(販売者の金額 = 価格)

export async function requireMaryo(event) {
  const db = event.context.cloudflare.env.tsu_wiki_db
  const user = await getSessionUser(db, getCookie(event, 'session_id') ?? '')
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'ログインが必要です' })
  }
  if (!isMaryo(user.permissions)) {
    throw createError({ statusCode: 403, statusMessage: '魔陵の権限が必要です' })
  }
  return { db, user }
}

// 出品するPCが自分のPCか確かめる
export async function assertMyPc(db, userId, pcId) {
  const id = Number(pcId)
  const pc = Number.isInteger(id)
    ? await db.prepare('SELECT id, name FROM pcs WHERE id = ? AND created_by = ?').bind(id, userId).first()
    : null
  if (!pc) {
    throw createError({ statusCode: 400, statusMessage: '出品するPCを自分のPCから選んでください' })
  }
  return pc
}

// 0以上の整数(min 以上)
export function parseCount(value, label, min = 0) {
  const n = Number(value)
  if (value === '' || value === null || value === undefined || !Number.isInteger(n) || n < min) {
    throw createError({ statusCode: 400, statusMessage: `${label}は${min}以上の整数で指定してください` })
  }
  return n
}

// 履歴(shop_item_edits)に残す文。itemIdExpr は SQL の式(新しく追加した商品は (SELECT MAX(id) FROM shop_items))
export function editLogStatement(db, user, { itemIdExpr = '?', itemIdParams = [], note, oldPrice, newPrice, oldStock, newStock }) {
  return db
    .prepare(
      `INSERT INTO shop_item_edits (item_id, item_name, user_id, user_name, old_price, new_price, old_stock, new_stock, note)
       SELECT id, name, ?, ?, ?, ?, ?, ?, ? FROM shop_items WHERE id = ${itemIdExpr}`
    )
    .bind(user.id, user.name, oldPrice, newPrice, oldStock, newStock, note, ...itemIdParams)
}

// 読んだときから商品が変わっていないことを確かめる文(変わっていたら balance_checks の CHECK 制約でバッチ全体を取り消す)
// condition は shop_items の列についての条件(? を params で埋める)
export function guardStatements(db, itemId, condition, params) {
  return [
    db.prepare(`INSERT INTO balance_checks (money) SELECT CASE WHEN ${condition} THEN 0 ELSE -1 END FROM shop_items WHERE id = ?`)
      .bind(...params, itemId),
    db.prepare('DELETE FROM balance_checks'),
  ]
}

// バッチを流し、確かめで失敗したら 409 にする
export async function runGuarded(db, statements, message) {
  try {
    return await db.batch(statements)
  } catch {
    throw createError({ statusCode: 409, statusMessage: message })
  }
}

// 店・マイページ・管理画面の商品を読み直させる
export function afterShopChange() {
  invalidateCache('shop:items')
}

// 割引販売中か(割引が設定されていて、割引の在庫が残っている)
export const discountActive = (item) => item.discount_price !== null && item.discount_stock > 0

// 魔陵の出品の中身(KP の商品と同じ項目。割引と販売者は付けない。在庫は数で指定する)
export function parseMaryoItem(body) {
  const stock = body.stock
  if (stock === '' || stock === null || stock === undefined) {
    throw createError({ statusCode: 400, statusMessage: '在庫は0以上の整数で指定してください' })
  }
  if (!String(body.name ?? '').trim()) {
    throw createError({ statusCode: 400, statusMessage: '商品名を入れてください' })
  }
  return parseShopItemBody({ ...body, name: String(body.name).trim(), sellers: [], discountEnabled: false })
}
