import { requireMaryo, assertMyPc, parseCount, editLogStatement, afterShopChange, discountActive, guardStatements, runGuarded } from '../../../utils/maryo'

// 既存商品に割引を出す・自分の割引を変える
// 割引価格は通常の価格より安くし、売れたら割引価格がそのまま出品したPCに入る
// 他の人が割引中の商品には出せない(割引の在庫が売り切れたら、誰でも出せる)
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)
  const id = Number(getRouterParam(event, 'id'))
  const { pcId, price, stock, expectedStock } = (await readBody(event)) ?? {}

  const item = await db.prepare('SELECT id, name, price, discount_price, discount_stock FROM shop_items WHERE id = ?').bind(id).first()
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '商品が見つかりません' })
  }
  const pc = await assertMyPc(db, user.id, pcId)
  const priceNum = parseCount(price, '割引価格')
  if (priceNum >= item.price) {
    throw createError({ statusCode: 400, statusMessage: `割引価格は通常の価格(${item.price}万円)より安くしてください` })
  }
  const stockNum = parseCount(stock, '割引の在庫', 1)

  const { results: current } = await db
    .prepare('SELECT s.pc_id, pcs.created_by FROM shop_item_discount_sellers s JOIN pcs ON pcs.id = s.pc_id WHERE s.item_id = ?')
    .bind(id)
    .all()
  const mine = current.length > 0 && current.every((s) => s.created_by === user.id)
  if (discountActive(item) && !mine) {
    throw createError({ statusCode: 409, statusMessage: 'ほかの人が割引中の商品です。割引が売り切れてから出せます' })
  }
  // 自分の割引を変えるときは、その間に割引で売れていないか確かめる
  const editing = discountActive(item) && mine
  if (editing && expectedStock !== undefined && expectedStock !== item.discount_stock) {
    throw createError({ statusCode: 409, statusMessage: 'その間に割引で売れました。読み込み直してからもう一度変えてください' })
  }

  await runGuarded(db, [
    // 読んだときから割引が変わっていない(その間に売れたり、ほかの人が出したりしていない)
    ...guardStatements(db, id, 'discount_price IS ? AND discount_stock = ?', [item.discount_price, item.discount_stock]),
    db.prepare(`UPDATE shop_items SET discount_price = ?, discount_stock = ?, updated_at = datetime('now') WHERE id = ?`)
      .bind(priceNum, stockNum, id),
    // 割引の販売者は出品したPCだけにする(売れたら割引価格がそのまま入る)
    db.prepare('DELETE FROM shop_item_discount_sellers WHERE item_id = ?').bind(id),
    db.prepare('INSERT INTO shop_item_discount_sellers (item_id, pc_id, amount) VALUES (?, ?, ?)').bind(id, pc.id, priceNum),
    editLogStatement(db, user, {
      itemIdParams: [id],
      note: editing ? `割引を変更(${pc.name})` : `割引を出品(${pc.name})`,
      oldPrice: editing ? item.discount_price : item.price,
      newPrice: priceNum,
      oldStock: editing ? item.discount_stock : 0,
      newStock: stockNum,
    }),
  ], 'その間に割引の内容が変わりました。読み込み直してからもう一度出してください')

  afterShopChange()
  return { success: true }
})
