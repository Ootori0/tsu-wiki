import { requireMaryo, editLogStatement, afterShopChange, discountActive, guardStatements, runGuarded } from '../../../utils/maryo'

// 自分の割引を取り下げる(通常販売に戻す)
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)
  const id = Number(getRouterParam(event, 'id'))

  const item = await db.prepare('SELECT id, price, discount_price, discount_stock FROM shop_items WHERE id = ?').bind(id).first()
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '商品が見つかりません' })
  }
  const { results: current } = await db
    .prepare('SELECT pcs.created_by FROM shop_item_discount_sellers s JOIN pcs ON pcs.id = s.pc_id WHERE s.item_id = ?')
    .bind(id)
    .all()
  if (!current.length || !current.every((s) => s.created_by === user.id)) {
    throw createError({ statusCode: 403, statusMessage: '自分の割引だけ取り下げられます' })
  }

  await runGuarded(db, [
    ...guardStatements(db, id, 'discount_price IS ? AND discount_stock = ?', [item.discount_price, item.discount_stock]),
    editLogStatement(db, user, {
      itemIdParams: [id],
      note: '割引を取り下げ',
      oldPrice: item.discount_price ?? item.price,
      newPrice: item.price,
      oldStock: discountActive(item) ? item.discount_stock : 0,
      newStock: 0,
    }),
    db.prepare(`UPDATE shop_items SET discount_price = NULL, discount_stock = 0, updated_at = datetime('now') WHERE id = ?`).bind(id),
    db.prepare('DELETE FROM shop_item_discount_sellers WHERE item_id = ?').bind(id),
  ], 'その間に割引で売れました。読み込み直してからもう一度取り下げてください')

  afterShopChange()
  return { success: true }
})
