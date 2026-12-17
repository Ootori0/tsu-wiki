import { requireMaryo, editLogStatement, afterShopChange } from '../../../utils/maryo'

// 自分が出品した商品を取り下げる(買った人の所持品は消さず、商品との結びつきだけ外す)
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)
  const id = Number(getRouterParam(event, 'id'))

  const item = await db.prepare('SELECT id, price, stock, listed_by FROM shop_items WHERE id = ?').bind(id).first()
  if (!item) {
    throw createError({ statusCode: 404, statusMessage: '商品が見つかりません' })
  }
  if (item.listed_by !== user.id) {
    throw createError({ statusCode: 403, statusMessage: '自分が出品した商品だけ取り下げられます' })
  }

  await db.batch([
    editLogStatement(db, user, {
      itemIdParams: [id],
      note: '出品を取り下げ',
      oldPrice: item.price,
      newPrice: item.price,
      oldStock: item.stock,
      newStock: 0,
    }),
    db.prepare('DELETE FROM shop_item_sellers WHERE item_id = ?').bind(id),
    db.prepare('DELETE FROM shop_item_discount_sellers WHERE item_id = ?').bind(id),
    db.prepare('DELETE FROM shop_items WHERE id = ?').bind(id),
    db.prepare('UPDATE pc_items SET shop_item_id = NULL WHERE shop_item_id = ?').bind(id),
  ])

  afterShopChange()
  return { success: true }
})
