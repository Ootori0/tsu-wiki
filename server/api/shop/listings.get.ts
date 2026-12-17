import { getSessionUser } from '../../utils/session'

// 自分のPCが通常販売の販売者になっている商品と、その価格・在庫の変更履歴(新しい順・商品ごとに20件まで)
export default defineEventHandler(async (event) => {
  const db = event.context.cloudflare.env.tsu_wiki_db
  const sessionId = getCookie(event, 'session_id')
  const currentUser = await getSessionUser(db, sessionId ?? '')

  if (!currentUser) {
    throw createError({ statusCode: 401, statusMessage: 'ログインが必要です' })
  }

  const [{ results: items }, { results: sellers }, { results: edits }] = await db.batch([
    db.prepare(
      `SELECT i.id, i.shop, i.shop_category, i.name, i.price, i.stock, i.set_size, i.discount_price, i.discount_stock, i.listed_by
       FROM shop_items i
       WHERE i.id IN (SELECT s.item_id FROM shop_item_sellers s JOIN pcs ON pcs.id = s.pc_id WHERE pcs.created_by = ?1)
       ORDER BY i.shop ASC, i.id DESC`
    ).bind(currentUser.id),
    // 自分のPCの分だけ(1個売れるごとに入る金額も見せる)
    db.prepare(
      `SELECT s.item_id, s.pc_id, s.amount, pcs.name AS pc_name
       FROM shop_item_sellers s JOIN pcs ON pcs.id = s.pc_id
       WHERE pcs.created_by = ?1 ORDER BY s.id ASC`
    ).bind(currentUser.id),
    db.prepare(
      `SELECT * FROM (
         SELECT e.*, ROW_NUMBER() OVER (PARTITION BY e.item_id ORDER BY e.id DESC) AS rn
         FROM shop_item_edits e
         WHERE e.item_id IN (SELECT s.item_id FROM shop_item_sellers s JOIN pcs ON pcs.id = s.pc_id WHERE pcs.created_by = ?1)
       ) WHERE rn <= 20 ORDER BY id DESC`
    ).bind(currentUser.id),
  ])

  return items.map((item) => ({
    ...item,
    sellers: sellers
      .filter((s) => s.item_id === item.id)
      .map((s) => ({ pcId: s.pc_id, pcName: s.pc_name, amount: s.amount })),
    edits: edits.filter((e) => e.item_id === item.id).map(({ rn, ...e }) => e),
  }))
})
