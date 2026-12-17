// 「自分のPCの出品」: 自分のPCが通常販売の販売者になっている商品
// 持ち主は価格と在庫だけ変えられる(在庫を無制限にはできない)。変えたら shop_item_edits に残す

// 自分のPCが販売者になっている商品のうち、指定の商品(なければ null)
export async function findMyListing(db, userId, itemId) {
  return db
    .prepare(
      `SELECT i.id, i.name, i.price, i.stock FROM shop_items i
       WHERE i.id = ? AND EXISTS (
         SELECT 1 FROM shop_item_sellers s JOIN pcs ON pcs.id = s.pc_id
         WHERE s.item_id = i.id AND pcs.created_by = ?
       )`
    )
    .bind(itemId, userId)
    .first()
}
