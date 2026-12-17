<script setup>
// 魔陵のページ: 既存商品の割引出品と、自作の商品の出品
// 売れると、割引価格・価格がそのまま出品したPCに入る
definePageMeta({ middleware: 'maryo', title: '魔陵' })

const { show } = useToast()

const { data, refresh } = await useFetch('/api/maryo', { key: 'maryo' })
const pcs = computed(() => data.value?.pcs ?? [])
const items = computed(() => data.value?.items ?? [])
const edits = computed(() => data.value?.edits ?? [])

const myItems = computed(() => items.value.filter((i) => i.mine))
const discountActive = (i) => i.discount_price !== null && i.discount_stock > 0
const myDiscounts = computed(() => items.value.filter((i) => i.myDiscount && discountActive(i)))
// 割引を出せる商品(ほかの人が割引中でなく、通常の価格が0より大きい)
const discountable = (i) => i.price > 0 && (!discountActive(i) || i.myDiscount)
const unit = (i) => (i.set_size > 1 ? 'セット' : '個')
const stockText = (i) => (i.stock === null ? '無制限' : `${i.stock}${unit(i)}`)

// 前に選んだPCを次も選んでおく
const lastPcId = useState('maryo-last-pc', () => null)
const defaultPcId = () => (pcs.value.some((p) => p.id === lastPcId.value) ? lastPcId.value : pcs.value[0]?.id ?? null)

const saving = ref(false)
const run = async (fn, message) => {
  saving.value = true
  try {
    await fn()
    await refresh()
    // 店・マイページの一覧も次に開いたときに読み込み直す
    clearNuxtData(['shop-items', 'my-listings', 'my-pcs-list'])
    show(message)
    return true
  } catch (e) {
    show(e?.data?.statusMessage ?? '保存に失敗しました', 'error')
    if (e?.statusCode === 409) await refresh()
    return false
  } finally {
    saving.value = false
  }
}

// --- 自作の出品 ---
const emptyItemForm = () => ({
  pcId: defaultPcId(),
  shop: '魔法店', shopCategory: 'その他', name: '', price: 0, stock: 1, setSize: 1, description: '',
  itemSize: 'small', itemPerSlot: 1, itemCategory: 'storage',
  itemModifiers: Object.fromEntries(STAT_KEYS.map((k) => [k, ''])),
})
const itemDialogOpen = ref(false)
const editingItem = ref(null)
const itemForm = ref(emptyItemForm())

const openItemCreate = () => {
  editingItem.value = null
  itemForm.value = emptyItemForm()
  itemDialogOpen.value = true
}
const openItemEdit = (item) => {
  editingItem.value = item
  itemForm.value = {
    pcId: item.sellers[0]?.pcId ?? defaultPcId(),
    shop: item.shop,
    shopCategory: item.shop_category || 'その他',
    name: item.name,
    price: item.price,
    stock: item.stock ?? 0,
    setSize: item.set_size ?? 1,
    description: item.description ?? '',
    itemSize: item.item_size ?? 'none',
    itemPerSlot: item.item_per_slot ?? 1,
    itemCategory: item.item_category ?? 'storage',
    itemModifiers: Object.fromEntries(STAT_KEYS.map((k) => [k, item.item_modifiers?.[k] ?? ''])),
  }
  itemDialogOpen.value = true
}
const isCount = (v, min = 0) => typeof v === 'number' && Number.isInteger(v) && v >= min
const itemFormValid = computed(() => {
  const f = itemForm.value
  return !!f.pcId && !!f.name.trim() && isCount(f.price) && isCount(f.stock) && isCount(f.setSize, 1) && isCount(f.itemPerSlot, 1)
})
const saveItem = async () => {
  if (!itemFormValid.value) return
  const item = editingItem.value
  lastPcId.value = itemForm.value.pcId
  const ok = await run(
    () => (item
      ? $fetch(`/api/maryo/items/${item.id}`, { method: 'PUT', body: { ...itemForm.value, expectedStock: item.stock } })
      : $fetch('/api/maryo/items', { method: 'POST', body: itemForm.value })),
    item ? '出品を保存しました' : '出品しました'
  )
  if (ok) itemDialogOpen.value = false
}

// --- 割引出品 ---
const discountDialogOpen = ref(false)
const discountForm = ref({ itemId: null, pcId: null, price: 0, stock: 1 })
const discountTarget = computed(() => items.value.find((i) => i.id === discountForm.value.itemId) ?? null)
const editingDiscount = computed(() => !!discountTarget.value && discountTarget.value.myDiscount && discountActive(discountTarget.value))

const openDiscountCreate = () => {
  discountForm.value = { itemId: null, pcId: defaultPcId(), price: 0, stock: 1 }
  discountDialogOpen.value = true
}
const openDiscountEdit = (item) => {
  discountForm.value = { itemId: item.id, pcId: item.discountSellers[0]?.pcId ?? defaultPcId(), price: item.discount_price, stock: item.discount_stock }
  discountDialogOpen.value = true
}
// 商品を選んだら、割引価格の目安として通常の価格の1割引を入れておく(自分の割引を変えるときはそのまま)
watch(() => discountForm.value.itemId, (id) => {
  const item = items.value.find((i) => i.id === id)
  if (!item || editingDiscount.value) return
  discountForm.value.price = Math.max(0, Math.floor(item.price * 0.9))
})
const discountError = computed(() => {
  const f = discountForm.value
  const item = discountTarget.value
  if (!item) return ''
  if (isCount(f.price) && f.price >= item.price) return `割引価格は通常の価格(${formatMoney(item.price)})より安くしてください`
  return ''
})
const discountFormValid = computed(() => {
  const f = discountForm.value
  return !!discountTarget.value && !!f.pcId && isCount(f.price) && isCount(f.stock, 1) && !discountError.value
})
const saveDiscount = async () => {
  if (!discountFormValid.value) return
  const item = discountTarget.value
  lastPcId.value = discountForm.value.pcId
  const ok = await run(
    () => $fetch(`/api/maryo/discounts/${item.id}`, {
      method: 'PUT',
      body: {
        pcId: discountForm.value.pcId,
        price: discountForm.value.price,
        stock: discountForm.value.stock,
        ...(editingDiscount.value ? { expectedStock: item.discount_stock } : {}),
      },
    }),
    editingDiscount.value ? '割引を保存しました' : '割引を出しました'
  )
  if (ok) discountDialogOpen.value = false
}

// --- 取り下げ(確認してから) ---
const confirmOpen = ref(false)
const confirmTarget = ref(null) // { kind: 'item' | 'discount', item }
const askWithdraw = (kind, item) => {
  confirmTarget.value = { kind, item }
  confirmOpen.value = true
}
const confirmMessage = computed(() => {
  const t = confirmTarget.value
  if (!t) return ''
  return t.kind === 'item'
    ? `「${t.item.name}」を店から取り下げます。買った人の所持品はそのまま残ります。`
    : `「${t.item.name}」の割引を取り下げ、通常の価格(${formatMoney(t.item.price)})での販売に戻します。`
})
const withdraw = async () => {
  const t = confirmTarget.value
  if (!t) return
  const ok = await run(
    () => $fetch(t.kind === 'item' ? `/api/maryo/items/${t.item.id}` : `/api/maryo/discounts/${t.item.id}`, { method: 'DELETE' }),
    t.kind === 'item' ? '出品を取り下げました' : '割引を取り下げました'
  )
  if (ok && t.kind === 'item') itemDialogOpen.value = false
}
</script>

<template>
  <div class="page">
    <h1 class="page-title">魔陵</h1>
    <p class="lead">
      既存の商品に割引を出したり、自作の商品を出品したりできます。出すとすぐ店に並び、売れると割引価格・価格がそのまま出品したPCに入ります。
    </p>

    <div v-if="!pcs.length" class="empty">
      出品するにはPCが必要です
      <NuxtLink to="/mypage" class="empty-action">マイページでPCを作る</NuxtLink>
    </div>

    <template v-else>
      <!-- 自作の出品 -->
      <section class="box" aria-labelledby="maryo-items">
        <h2 id="maryo-items" class="box-title">自作の出品<span class="count">{{ myItems.length }}件</span></h2>
        <p v-if="!myItems.length" class="item-meta">まだ出品していません</p>
        <div v-for="item in myItems" :key="item.id" class="row">
          <div class="row-main">
            <p class="row-name">{{ item.name }}</p>
            <p class="item-meta">
              {{ item.shop }}{{ item.shop_category ? ` / ${item.shop_category}` : '' }} / {{ formatMoney(item.price) }}{{ item.set_size > 1 ? `(${item.set_size}個セット)` : '' }} / 在庫 {{ stockText(item) }}
            </p>
            <p class="item-meta">出品: {{ item.sellers.map((s) => s.pcName).join('、') || '-' }}</p>
            <p v-if="item.stock === 0" class="tag-soldout">売り切れ</p>
          </div>
          <button class="edit-btn" @click="openItemEdit(item)">編集</button>
        </div>
        <button class="add-btn" @click="openItemCreate">＋ 商品を出品</button>
      </section>

      <!-- 割引出品 -->
      <section class="box" aria-labelledby="maryo-discounts">
        <h2 id="maryo-discounts" class="box-title">割引出品<span class="count">{{ myDiscounts.length }}件</span></h2>
        <p class="item-meta note">割引の在庫が残っている間は、通常の販売より先に割引価格で売れます。ほかの人が割引中の商品には、その割引が売り切れるまで出せません。</p>
        <p v-if="!myDiscounts.length" class="item-meta">いま出している割引はありません</p>
        <div v-for="item in myDiscounts" :key="item.id" class="row">
          <div class="row-main">
            <p class="row-name">{{ item.name }}</p>
            <p class="item-meta">
              <s>{{ formatMoney(item.price) }}</s> → <strong>{{ formatMoney(item.discount_price) }}</strong> / 残り {{ item.discount_stock }}{{ unit(item) }}
            </p>
            <p class="item-meta">出品: {{ item.discountSellers.map((s) => s.pcName).join('、') }}</p>
          </div>
          <div class="row-actions">
            <button class="edit-btn" @click="openDiscountEdit(item)">変更</button>
            <button class="delete-btn" @click="askWithdraw('discount', item)">取り下げ</button>
          </div>
        </div>
        <button class="add-btn" @click="openDiscountCreate">＋ 割引を出す</button>
      </section>

      <!-- 履歴 -->
      <section class="box" aria-labelledby="maryo-history">
        <h2 id="maryo-history" class="box-title">これまでの操作<span class="count">最新50件</span></h2>
        <p v-if="!edits.length" class="item-meta">まだありません</p>
        <div v-for="e in edits" :key="e.id" class="history-row">
          <span class="item-meta">{{ formatDateTime(e.created_at) }}</span>
          <span class="history-text">{{ e.item_name }}: {{ describeShopEdit(e) }}</span>
        </div>
      </section>
    </template>

    <!-- 自作の出品の追加・編集 -->
    <FormDialog
      v-model="itemDialogOpen"
      :title="editingItem ? '出品の編集' : '商品を出品'"
      :save-label="editingItem ? '保存' : '出品する'"
      :save-disabled="saving || !itemFormValid"
      @save="saveItem"
    >
      <label class="field-label" for="maryo-item-pc">出品するPC(売れると価格がそのまま入ります)</label>
      <select id="maryo-item-pc" v-model.number="itemForm.pcId" class="field-input">
        <option v-for="pc in pcs" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
      </select>
      <label class="field-label" for="maryo-item-shop">店</label>
      <select id="maryo-item-shop" v-model="itemForm.shop" class="field-input">
        <option v-for="s in ['魔法店', '武器屋']" :key="s" :value="s">{{ s }}</option>
      </select>
      <template v-if="itemForm.shop === '魔法店'">
        <p class="field-label">分類</p>
        <div class="category-choices" role="radiogroup" aria-label="分類">
          <button
            v-for="c in MAGIC_SHOP_CATEGORIES"
            :key="c"
            type="button"
            role="radio"
            :aria-checked="itemForm.shopCategory === c"
            class="category-choice"
            :class="{ active: itemForm.shopCategory === c }"
            @click="itemForm.shopCategory = c"
          >{{ c }}</button>
        </div>
      </template>
      <label class="field-label" for="maryo-item-name">商品名</label>
      <input id="maryo-item-name" v-model="itemForm.name" class="field-input" />
      <div class="two-col">
        <div>
          <label class="field-label" for="maryo-item-price">価格({{ MONEY_UNIT }}{{ itemForm.setSize > 1 ? '・1セット' : '' }})</label>
          <input id="maryo-item-price" v-model.number="itemForm.price" type="number" inputmode="numeric" min="0" class="field-input" />
        </div>
        <div>
          <label class="field-label" for="maryo-item-stock">在庫({{ itemForm.setSize > 1 ? 'セット数' : '個数' }})</label>
          <input id="maryo-item-stock" v-model.number="itemForm.stock" type="number" inputmode="numeric" min="0" class="field-input" />
        </div>
      </div>
      <label class="field-label" for="maryo-item-set">何個セットで売るか(1なら1個ずつ)</label>
      <input id="maryo-item-set" v-model.number="itemForm.setSize" type="number" inputmode="numeric" min="1" class="field-input" />
      <label class="field-label" for="maryo-item-desc">説明</label>
      <textarea id="maryo-item-desc" v-model="itemForm.description" class="field-input" rows="3" />

      <p class="field-label">所持品としての設定(買うとPCの所持品に入る)</p>
      <div class="sub-box">
        <label class="field-label" for="maryo-item-size">大きさ</label>
        <select id="maryo-item-size" v-model="itemForm.itemSize" class="field-input">
          <option v-for="sz in ITEM_SIZES" :key="sz.value" :value="sz.value">{{ sz.label }}({{ sz.points }})</option>
        </select>
        <label class="field-label" for="maryo-item-per">何個で1つ分の大きさか(例: 御札は10、手榴弾は2)</label>
        <input id="maryo-item-per" v-model.number="itemForm.itemPerSlot" type="number" inputmode="numeric" min="1" class="field-input" />
        <label class="field-label" for="maryo-item-cat">入れる区分</label>
        <select id="maryo-item-cat" v-model="itemForm.itemCategory" class="field-input">
          <option v-for="cat in ITEM_CATEGORIES" :key="cat.value" :value="cat.value">{{ cat.label }}({{ cat.note }})</option>
        </select>
        <p class="field-label">ステータスへの補正(装備品のときだけ反映)</p>
        <div class="mod-grid">
          <label v-for="k in STAT_KEYS" :key="k" class="mod-input">
            <span>{{ k }}</span>
            <input v-model.number="itemForm.itemModifiers[k]" type="number" :aria-label="`${k}の補正`" />
          </label>
        </div>
      </div>
      <p class="item-meta note">在庫は無制限にできません。出品・変更は履歴に残り、KPも見られます。</p>

      <template v-if="editingItem" #extra>
        <button class="delete-btn dlg" @click="askWithdraw('item', editingItem)">取り下げ</button>
      </template>
    </FormDialog>

    <!-- 割引を出す・変える -->
    <FormDialog
      v-model="discountDialogOpen"
      :title="editingDiscount ? '割引の変更' : '割引を出す'"
      :save-label="editingDiscount ? '保存' : '割引を出す'"
      :save-disabled="saving || !discountFormValid"
      @save="saveDiscount"
    >
      <label class="field-label" for="maryo-discount-item">商品</label>
      <select id="maryo-discount-item" v-model.number="discountForm.itemId" class="field-input" :disabled="editingDiscount">
        <option :value="null" disabled>商品を選ぶ</option>
        <optgroup v-for="shop in ['魔法店', '武器屋']" :key="shop" :label="shop">
          <option v-for="i in items.filter((x) => x.shop === shop)" :key="i.id" :value="i.id" :disabled="!discountable(i)">
            {{ i.name }}({{ formatMoney(i.price) }}){{ discountActive(i) && !i.myDiscount ? ' - ほかの人が割引中' : '' }}
          </option>
        </optgroup>
      </select>
      <p v-if="discountTarget" class="item-meta">
        通常の価格: {{ formatMoney(discountTarget.price) }}{{ discountTarget.set_size > 1 ? `(${discountTarget.set_size}個セット)` : '' }} / 在庫 {{ stockText(discountTarget) }}
      </p>
      <label class="field-label" for="maryo-discount-pc">出品するPC(売れると割引価格がそのまま入ります)</label>
      <select id="maryo-discount-pc" v-model.number="discountForm.pcId" class="field-input">
        <option v-for="pc in pcs" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
      </select>
      <div class="two-col">
        <div>
          <label class="field-label" for="maryo-discount-price">割引価格({{ MONEY_UNIT }})</label>
          <input id="maryo-discount-price" v-model.number="discountForm.price" type="number" inputmode="numeric" min="0" class="field-input" />
        </div>
        <div>
          <label class="field-label" for="maryo-discount-stock">割引の在庫</label>
          <input id="maryo-discount-stock" v-model.number="discountForm.stock" type="number" inputmode="numeric" min="1" class="field-input" />
        </div>
      </div>
      <p v-if="discountError" class="error-text" role="alert">{{ discountError }}</p>
      <p class="item-meta note">割引の在庫は通常の在庫とは別です。割引が売り切れると、通常の価格での販売に戻ります。</p>
    </FormDialog>

    <ConfirmDialog
      v-model="confirmOpen"
      :title="confirmTarget?.kind === 'item' ? '出品の取り下げ' : '割引の取り下げ'"
      :message="confirmMessage"
      confirm-label="取り下げる"
      @confirm="withdraw"
    />
  </div>
</template>

<style scoped>
.page {
  max-width: var(--page-width);
  margin: 0 auto;
  padding: 72px 16px 48px;
  box-sizing: border-box;
}

.page-title {
  font-size: 1.3rem;
  border-left: 5px solid var(--color-accent);
  padding-left: 10px;
  margin-bottom: 8px;
}

.lead {
  margin: 0 0 16px;
  font-size: 0.82rem;
  line-height: 1.7;
  opacity: 0.8;
}

.box {
  border: 1px solid var(--color-text);
  border-left: 6px solid var(--color-accent);
  background: var(--color-bg);
  padding: 14px;
  margin-bottom: 16px;
}

.box-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 1rem;
  margin: 0 0 10px;
}

.count {
  font-size: 0.75rem;
  font-weight: normal;
  opacity: 0.6;
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--color-line);
}

.row:first-of-type {
  border-top: none;
}

.row-main {
  min-width: 0;
}

.row-name {
  margin: 0 0 2px;
  font-weight: bold;
  word-break: break-word;
}

.row-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}

.tag-soldout {
  display: inline-block;
  margin: 4px 0 0;
  padding: 0 6px;
  border: 1px solid var(--color-error);
  color: var(--color-error);
  font-size: 0.72rem;
}

.history-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 0;
  border-top: 1px solid var(--color-line);
}

.history-row:first-of-type {
  border-top: none;
}

.history-text {
  font-size: 0.85rem;
  word-break: break-word;
}

.item-meta {
  margin: 0;
  font-size: 0.78rem;
  opacity: 0.8;
}

.item-meta.note {
  margin: 8px 0;
  line-height: 1.6;
}

.field-label {
  display: block;
  margin: 10px 0 0;
  font-size: 0.75rem;
  font-weight: bold;
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-text);
  background: var(--color-bg);
  padding: 8px;
  font-size: 16px;
  margin-top: 4px;
}

.field-input:disabled {
  opacity: 0.6;
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.category-choices {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 4px;
}

.category-choice {
  min-height: 40px;
  border: 1px solid var(--color-text);
  background: var(--color-bg);
  font-size: 0.85rem;
  cursor: pointer;
}

.category-choice.active {
  background: var(--color-accent);
  font-weight: bold;
}

.sub-box {
  margin-top: 4px;
  padding: 2px 12px 12px;
  border: 1px dashed var(--color-text);
  background: var(--color-accent-soft);
}

.mod-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  margin-top: 4px;
}

.mod-input {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid var(--color-text);
  background: var(--color-bg);
  font-size: 0.65rem;
  font-weight: bold;
}

.mod-input input {
  width: 100%;
  border: none;
  text-align: center;
}

.edit-btn {
  border: 1px solid var(--color-text);
  background: var(--color-accent);
  padding: 4px 12px;
  font-size: 0.8rem;
  cursor: pointer;
  white-space: nowrap;
}

.delete-btn {
  border: 1px solid var(--color-error);
  background: var(--color-bg);
  color: var(--color-error);
  padding: 4px 12px;
  font-size: 0.8rem;
  cursor: pointer;
  white-space: nowrap;
}

.delete-btn.dlg {
  padding: 8px 16px;
  font-size: 0.85rem;
}

.add-btn {
  width: 100%;
  margin-top: 12px;
  border: 2px dashed var(--color-text);
  background: var(--color-bg);
  padding: 12px;
  font-size: 0.9rem;
  font-weight: bold;
  cursor: pointer;
}

.add-btn:hover {
  background: var(--color-accent-soft);
}

.error-text {
  margin: 6px 0 0;
  color: var(--color-error);
  font-size: 0.8rem;
}

.empty-action {
  text-decoration: none;
}
</style>
