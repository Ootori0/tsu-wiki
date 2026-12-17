import { requireMaryo, assertMyPc, editLogStatement, afterShopChange, parseMaryoItem, guardStatements, runGuarded } from '../../../utils/maryo'

// 自分が出品した商品を変える(割引はそのまま。販売者は選んだPCにして、金額は新しい価格にする)
// expectedStock: 画面に出ていた在庫。その間に売れて在庫が変わっていたら上書きしない
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)
  const id = Number(getRouterParam(event, 'id'))
  const body = (await readBody(event)) ?? {}

  const current = await db.prepare('SELECT id, price, stock, listed_by FROM shop_items WHERE id = ?').bind(id).first()
  if (!current) {
    throw createError({ statusCode: 404, statusMessage: '商品が見つかりません' })
  }
  if (current.listed_by !== user.id) {
    throw createError({ statusCode: 403, statusMessage: '自分が出品した商品だけ変えられます' })
  }
  const pc = await assertMyPc(db, user.id, body.pcId)
  const item = parseMaryoItem(body)
  if (body.expectedStock !== undefined && body.expectedStock !== current.stock) {
    throw createError({ statusCode: 409, statusMessage: 'その間に売れて在庫が変わりました。読み込み直してからもう一度変えてください' })
  }

  await runGuarded(db, [
    ...guardStatements(db, id, 'stock IS ?', [current.stock]),
    editLogStatement(db, user, {
      itemIdParams: [id],
      note: `出品を変更(${pc.name})`,
      oldPrice: current.price,
      newPrice: item.price,
      oldStock: current.stock,
      newStock: item.stock,
    }),
    db
      .prepare(
        `UPDATE shop_items
         SET shop = ?, shop_category = ?, name = ?, price = ?, stock = ?, description = ?,
             item_size = ?, item_per_slot = ?, item_category = ?, item_modifiers = ?, set_size = ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .bind(
        item.shop, item.shopCategory, item.name, item.price, item.stock, item.description,
        item.asItem.size, item.asItem.perSlot, item.asItem.category, item.asItem.modifiers, item.setSize, id,
      ),
    db.prepare('DELETE FROM shop_item_sellers WHERE item_id = ?').bind(id),
    db.prepare('INSERT INTO shop_item_sellers (item_id, pc_id, amount) VALUES (?, ?, ?)').bind(id, pc.id, item.price),
    // 所持品はこの商品に結びついているので、名前・効果・大きさ・補正を合わせる(置き場所と個数はそのまま)
    db
      .prepare('UPDATE pc_items SET name = ?, effect = ?, size = ?, per_slot = ?, modifiers = ? WHERE shop_item_id = ?')
      .bind(item.name, item.description, item.asItem.size, item.asItem.perSlot, item.asItem.modifiers, id),
  ], 'その間に売れて在庫が変わりました。読み込み直してからもう一度変えてください')

  afterShopChange()
  return { success: true }
})
