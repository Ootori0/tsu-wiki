import { getSessionUser } from '../../../utils/session'
import { invalidateCache } from '../../../utils/cache'
import { findMyListing } from '../../../utils/shopListings'

// 自分のPCの出品の価格・在庫を変える
// expectedStock: 画面に出ていた在庫。その間に売れて在庫が変わっていたら上書きせずに知らせる
export default defineEventHandler(async (event) => {
  const db = event.context.cloudflare.env.tsu_wiki_db
  const sessionId = getCookie(event, 'session_id')
  const currentUser = await getSessionUser(db, sessionId ?? '')

  if (!currentUser) {
    throw createError({ statusCode: 401, statusMessage: 'ログインが必要です' })
  }

  const id = Number(getRouterParam(event, 'id'))
  const item = await findMyListing(db, currentUser.id, id)
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '自分のPCの出品ではない商品です' })
  }

  const { price, stock, expectedStock } = (await readBody(event)) ?? {}
  const priceNum = Number(price)
  if (price === '' || price === null || !Number.isInteger(priceNum) || priceNum < 0) {
    throw createError({ statusCode: 400, statusMessage: '価格は0以上の整数で指定してください' })
  }
  // 在庫は数で指定する。無制限(空欄)は、いま無制限の商品をそのままにするときだけ
  const blank = stock === '' || stock === null || stock === undefined
  let stockNum = null
  if (blank) {
    if (item.stock !== null) {
      throw createError({ statusCode: 400, statusMessage: '在庫は0以上の整数で指定してください' })
    }
  } else {
    stockNum = Number(stock)
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      throw createError({ statusCode: 400, statusMessage: '在庫は0以上の整数で指定してください' })
    }
  }
  const expected = expectedStock === undefined ? item.stock : expectedStock
  if (expected !== item.stock) {
    throw createError({ statusCode: 409, statusMessage: 'その間に在庫が変わりました。読み込み直してからもう一度変えてください' })
  }
  if (priceNum === item.price && stockNum === item.stock) {
    return { id, success: true, changed: false }
  }

  // 読んだときから変わっていないことを確かめながら、履歴と商品を同時に書く(途中で売れたら両方とも書かない)
  const unchanged = 'id = ?1 AND price = ?2 AND stock IS ?3'
  const [, update] = await db.batch([
    db.prepare(
      `INSERT INTO shop_item_edits (item_id, item_name, user_id, user_name, old_price, new_price, old_stock, new_stock)
       SELECT id, name, ?4, ?5, price, ?6, stock, ?7 FROM shop_items WHERE ${unchanged}`
    ).bind(id, item.price, item.stock, currentUser.id, currentUser.name, priceNum, stockNum),
    db.prepare(
      `UPDATE shop_items SET price = ?4, stock = ?5, updated_at = datetime('now') WHERE ${unchanged}`
    ).bind(id, item.price, item.stock, priceNum, stockNum),
    // 魔陵が自作で出品した商品は、売れたら価格がそのまま入る(販売者の金額を新しい価格に合わせる。上の変更が入ったときだけ)
    db.prepare(
      `UPDATE shop_item_sellers SET amount = ?2 WHERE item_id = ?1
       AND EXISTS (SELECT 1 FROM shop_items WHERE id = ?1 AND listed_by IS NOT NULL AND price = ?2 AND stock IS ?3)`
    ).bind(id, priceNum, stockNum),
  ])
  if (!update.meta.changes) {
    throw createError({ statusCode: 409, statusMessage: 'その間に在庫が変わりました。読み込み直してからもう一度変えてください' })
  }

  invalidateCache('shop:items')
  return { id, success: true, changed: true }
})
