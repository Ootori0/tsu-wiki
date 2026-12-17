// 「自分のPCの出品」での価格・在庫の変更を「価格 100万円 → 120万円」のような文にする
const stockText = (v) => (v === null || v === undefined ? '無制限' : `${v}`)

export function describeShopEdit(e) {
  const parts = []
  if (e.old_price !== e.new_price) parts.push(`価格 ${formatMoney(e.old_price)} → ${formatMoney(e.new_price)}`)
  if (e.old_stock !== e.new_stock) parts.push(`在庫 ${stockText(e.old_stock)} → ${stockText(e.new_stock)}`)
  // 魔陵の出品・割引などは操作の内容を先に書く
  return [e.note, parts.join(' / ')].filter(Boolean).join(': ')
}
