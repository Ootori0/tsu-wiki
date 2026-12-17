import { requireMaryo } from '../../utils/maryo'

// 魔陵のページに出すもの: 自分のPC、全商品(割引の状況つき)、自分の出品の履歴
export default defineEventHandler(async (event) => {
  const { db, user } = await requireMaryo(event)

  const [{ results: pcs }, { results: items }, { results: discountSellers }, { results: sellers }, { results: edits }] = await db.batch([
    db.prepare('SELECT id, name FROM pcs WHERE created_by = ? ORDER BY id DESC').bind(user.id),
    db.prepare('SELECT * FROM shop_items ORDER BY shop ASC, id DESC'),
    db.prepare(
      `SELECT s.item_id, s.pc_id, s.amount, pcs.name AS pc_name, pcs.created_by
       FROM shop_item_discount_sellers s JOIN pcs ON pcs.id = s.pc_id ORDER BY s.id ASC`
    ),
    db.prepare(
      `SELECT s.item_id, s.pc_id, pcs.name AS pc_name FROM shop_item_sellers s JOIN pcs ON pcs.id = s.pc_id
       WHERE s.item_id IN (SELECT id FROM shop_items WHERE listed_by = ?) ORDER BY s.id ASC`
    ).bind(user.id),
    db.prepare('SELECT * FROM shop_item_edits WHERE user_id = ? ORDER BY id DESC LIMIT 50').bind(user.id),
  ])

  return {
    pcs,
    items: items.map((item) => {
      const ds = discountSellers.filter((s) => s.item_id === item.id)
      return {
        ...item,
        item_modifiers: JSON.parse(item.item_modifiers || '{}'),
        mine: item.listed_by === user.id,
        sellers: sellers.filter((s) => s.item_id === item.id).map((s) => ({ pcId: s.pc_id, pcName: s.pc_name })),
        discountSellers: ds.map((s) => ({ pcId: s.pc_id, pcName: s.pc_name })),
        // 自分のPCだけが割引の販売者になっている割引
        myDiscount: ds.length > 0 && ds.every((s) => s.created_by === user.id),
      }
    }),
    edits,
  }
})
