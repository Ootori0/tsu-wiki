import { requireMaryo, assertMyPc, editLogStatement, afterShopChange, parseMaryoItem } from '../../utils/maryo'

// 自作の商品を出品する(出品したPCが販売者になり、売れたら価格がそのまま入る。在庫は無制限にできない)
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)
  const body = (await readBody(event)) ?? {}
  const pc = await assertMyPc(db, user.id, body.pcId)
  const item = parseMaryoItem(body)

  await db.batch([
    db
      .prepare(
        `INSERT INTO shop_items (shop, shop_category, name, price, stock, description, discount_price, discount_stock,
           item_size, item_per_slot, item_category, item_modifiers, set_size, listed_by)
         VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        item.shop, item.shopCategory, item.name, item.price, item.stock, item.description,
        item.asItem.size, item.asItem.perSlot, item.asItem.category, item.asItem.modifiers, item.setSize, user.id,
      ),
    db.prepare('INSERT INTO shop_item_sellers (item_id, pc_id, amount) VALUES ((SELECT MAX(id) FROM shop_items), ?, ?)').bind(pc.id, item.price),
    editLogStatement(db, user, {
      itemIdExpr: '(SELECT MAX(id) FROM shop_items)',
      note: `出品(${pc.name})`,
      oldPrice: item.price,
      newPrice: item.price,
      oldStock: 0,
      newStock: item.stock,
    }),
  ])

  afterShopChange()
  return { success: true }
})
