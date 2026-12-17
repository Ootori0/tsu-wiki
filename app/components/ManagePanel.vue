<script setup>
// 管理者画面とKP画面で共通の管理パネル。表示するタブは tabs で指定する
const props = defineProps({
  title: { type: String, required: true },
  tabs: { type: Array, required: true },
})

const { show } = useToast()
const { resize, fitAll } = useAutoResize()

// 操作を実行して結果をトーストで知らせる(失敗時はAPIのメッセージを出す)
const run = async (action, successMessage, errorMessage = '操作に失敗しました') => {
  try {
    await action()
    if (successMessage) show(successMessage)
    return true
  } catch (e) {
    show(e?.data?.statusMessage ?? errorMessage, 'error')
    return false
  }
}

const tabs = computed(() => props.tabs)
// 開いているタブはアドレス(?tab=)に残し、再読み込みしても同じタブを開く
const route = useRoute()
const router = useRouter()
const activeTab = ref(props.tabs.includes(route.query.tab) ? route.query.tab : props.tabs[0])
watch(activeTab, (tab) => {
  router.replace({ query: { ...route.query, tab } })
})
const hasTab = (name) => props.tabs.includes(name)

// --- アカウント管理 ---
// アカウント・権限は admin 専用なので、そのタブがあるときだけ読み込む
const { data: users, refresh: refreshUsers } = await useFetch('/api/admin/users', {
  immediate: hasTab('アカウント管理'),
})
const { data: allPermissions, refresh: refreshPermissions } = await useFetch('/api/admin/permissions', {
  immediate: hasTab('アカウント管理') || hasTab('権限管理'),
})

// 記入・編集はポップアップで行う(編集中の id が null なら新規作成)
const userDialogOpen = ref(false)
const editingUserId = ref(null)
const userForm = ref({ name: '', password: '', permissions: [] })
const savingUser = ref(false)

const openUserCreate = () => {
  editingUserId.value = null
  userForm.value = { name: '', password: '', permissions: [] }
  userDialogOpen.value = true
}

const openUserEdit = (u) => {
  editingUserId.value = u.id
  userForm.value = { name: u.name, password: '', permissions: [...u.permissions] }
  userDialogOpen.value = true
}

const toggleUserFormPerm = (permName) => {
  // admin権限は管理者画面から付け外し不可
  if (permName === 'admin') return
  const perms = userForm.value.permissions
  const idx = perms.indexOf(permName)
  if (idx === -1) perms.push(permName)
  else perms.splice(idx, 1)
}

const saveUser = async () => {
  const id = editingUserId.value
  if (!id && (!userForm.value.name || !userForm.value.password)) return
  savingUser.value = true
  const ok = await run(async () => {
    if (id) {
      await $fetch(`/api/admin/users/${id}`, {
        method: 'PUT',
        body: { permissions: userForm.value.permissions },
      })
      // 自分の権限を変えたときは、メニューなどに出す自分の権限も読み込み直す
      if (id === user.value?.id) await fetchUser()
    } else {
      await $fetch('/api/admin/users', { method: 'POST', body: userForm.value })
    }
    await refreshUsers()
  }, id ? `${userForm.value.name}の権限を更新しました` : 'アカウントを作成しました')
  savingUser.value = false
  if (ok) userDialogOpen.value = false
}

const deleteUser = async (id) => {
  if (!confirm('このアカウントを削除しますか?')) return
  const ok = await run(async () => {
    await $fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
    await refreshUsers()
  }, 'アカウントを削除しました')
  if (ok) userDialogOpen.value = false
}

// --- 期限付きのアカウント作成リンク ---
const INVITE_HOURS = [
  { value: 1, label: '1時間' },
  { value: 24, label: '1日' },
  { value: 72, label: '3日' },
  { value: 168, label: '7日' },
]
const { data: invites, refresh: refreshInvites } = await useFetch('/api/admin/invites', {
  immediate: hasTab('アカウント管理'),
})
const inviteHours = ref(24)
const issuedInvite = ref(null) // 発行したばかりのリンク(トークンはこのときしか分からない)
const formatUtc = (s) =>
  s ? new Date(`${s.replace(' ', 'T')}Z`).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
const issueInvite = async () => {
  await run(async () => {
    const r = await $fetch('/api/admin/invites', { method: 'POST', body: { hours: inviteHours.value } })
    issuedInvite.value = { url: `${window.location.origin}/invite?t=${r.token}`, expiresAt: r.expiresAt }
    await refreshInvites()
  }, 'リンクを発行しました')
}
const copyInvite = async () => {
  try {
    await navigator.clipboard.writeText(issuedInvite.value.url)
    show('リンクをコピーしました')
  } catch {
    show('コピーできませんでした。リンクを長押ししてコピーしてください', 'error')
  }
}
const revokeInvite = async (inv) => {
  if (!confirm('このリンクを無効にしますか?')) return
  await run(async () => {
    await $fetch(`/api/admin/invites/${inv.id}`, { method: 'DELETE' })
    await refreshInvites()
  }, 'リンクを無効にしました')
}

// --- 権限・タグ・所属の追加(名前だけのポップアップ) ---
const NAME_KINDS = {
  permission: { title: '権限の追加', label: '権限名' },
  tag: { title: 'タグの追加', label: 'タグ名' },
  affiliation: { title: '所属の追加', label: '所属名' },
}
const nameDialogOpen = ref(false)
const nameKind = ref('tag')
const nameValue = ref('')

const openNameCreate = (kind) => {
  nameKind.value = kind
  nameValue.value = ''
  nameDialogOpen.value = true
}

const saveName = async () => {
  if (!nameValue.value) return
  const create = { permission: createPermission, tag: createTag, affiliation: createAffiliation }[nameKind.value]
  if (await create(nameValue.value)) nameDialogOpen.value = false
}

// --- 権限管理 ---
const createPermission = async (name) => {
  return run(async () => {
    await $fetch('/api/admin/permissions', {
      method: 'POST',
      body: { name },
    })
    await refreshPermissions()
    // 魔法ページ・マイページの権限の一覧も次に開いたときに読み込み直す
    clearNuxtData('permissions-list')
  }, '権限を追加しました')
}

const deletePermission = async (id) => {
  if (!confirm('この権限を削除しますか?')) return
  await run(async () => {
    await $fetch(`/api/admin/permissions/${id}`, { method: 'DELETE' })
    await refreshPermissions()
    clearNuxtData('permissions-list')
  }, '権限を削除しました')
}

// --- タグ管理 ---
// 他のページと同じキーで共有し、ページを移動しても読み込み直さない(変更したら refresh で取り直す)
const { data: tags, refresh: refreshTags } = await useCachedFetch('/api/tags', {
  key: 'tags-list',
})
const createTag = async (name) => {
  return run(async () => {
    await $fetch('/api/tags', {
      method: 'POST',
      body: { name },
    })
    await refreshTags()
  }, 'タグを追加しました')
}

const deleteTag = async (id) => {
  if (!confirm('このタグを削除しますか?')) return
  await run(async () => {
    await $fetch(`/api/tags/${id}`, { method: 'DELETE' })
    await refreshTags()
  }, 'タグを削除しました')
}

// --- 所属管理 ---
const { data: affiliations, refresh: refreshAffiliations } = await useCachedFetch('/api/affiliations', {
  key: 'affiliations-list',
})

const createAffiliation = async (name) => {
  return run(async () => {
    await $fetch('/api/affiliations', {
      method: 'POST',
      body: { name },
    })
    await refreshAffiliations()
  }, '所属を追加しました')
}

const deleteAffiliation = async (id) => {
  if (!confirm('この所属を削除しますか?')) return
  await run(async () => {
    await $fetch(`/api/affiliations/${id}`, { method: 'DELETE' })
    await refreshAffiliations()
  }, '所属を削除しました')
}

// --- 商品管理 ---
const shops = ['魔法店', '武器屋']
const { data: shopItems, refresh: refreshShopItems } = await useFetch('/api/shop/items', {
  key: 'admin-shop-items',
})
const { data: allPurchases, refresh: refreshAllPurchases } = await useFetch('/api/shop/purchases', {
  key: 'admin-purchases',
})
// PCの持ち主が「自分のPCの出品」から変えた価格・在庫
const { data: listingEdits, refresh: refreshListingEdits } = await useFetch('/api/shop/listing-edits', {
  key: 'admin-listing-edits',
})

const { data: allPcs } = await useCachedFetch('/api/pcs', { key: 'pcs-list' })

// 管理画面の商品一覧: 魔法店は分類の順に並べる
const adminShopItems = (shop) => {
  const list = (shopItems.value ?? []).filter((i) => i.shop === shop)
  if (shop !== '魔法店') return list
  const order = (i) => {
    const n = MAGIC_SHOP_CATEGORIES.indexOf(i.shop_category)
    return n === -1 ? MAGIC_SHOP_CATEGORIES.length : n
  }
  return [...list].sort((a, b) => order(a) - order(b))
}

const emptyItemForm = () => ({
  shop: '魔法店', shopCategory: 'その他', name: '', price: 0, stock: '', description: '', sellers: [],
  // 割引販売(通常販売とは別の価格・在庫・販売者)
  discountEnabled: false, discountPrice: 0, discountStock: 0, discountSellers: [],
  // 買ったときに所持品へ入れる設定
  itemSize: 'small', itemPerSlot: 1, itemCategory: 'storage',
  // N個セット販売(1なら1個ずつ)
  setSize: 1,
  itemModifiers: Object.fromEntries(STAT_KEYS.map((k) => [k, ''])),
})

const addSeller = (form) => {
  form.sellers.push({ pcId: null, amount: 0 })
}

const removeSeller = (form, index) => {
  form.sellers.splice(index, 1)
}
// 記入・編集はポップアップで行う(編集中の id が null なら新規作成)
const itemDialogOpen = ref(false)
const editingItemId = ref(null)
const itemForm = ref(emptyItemForm())
const itemError = ref('')

const afterItemChange = async () => {
  // 店ページの商品キャッシュも破棄する
  clearNuxtData('shop-items')
  // 所持品は商品に結びついているので、マイページのPCも読み込み直させる
  clearNuxtData('my-pcs-list')
  await refreshShopItems()
}

const openItemCreate = () => {
  itemError.value = ''
  editingItemId.value = null
  itemForm.value = emptyItemForm()
  itemDialogOpen.value = true
}

const openItemEdit = (item) => {
  itemError.value = ''
  editingItemId.value = item.id
  itemForm.value = {
    shop: item.shop,
    shopCategory: item.shop_category || 'その他',
    name: item.name,
    price: item.price,
    stock: item.stock ?? '',
    description: item.description ?? '',
    sellers: (item.sellers ?? []).map((s) => ({ pcId: s.pcId, amount: s.amount })),
    discountEnabled: item.discount_price !== null,
    discountPrice: item.discount_price ?? 0,
    discountStock: item.discount_stock ?? 0,
    discountSellers: (item.discountSellers ?? []).map((s) => ({ pcId: s.pcId, amount: s.amount })),
    itemSize: item.item_size ?? 'none',
    itemPerSlot: item.item_per_slot ?? 1,
    itemCategory: item.item_category ?? 'storage',
    setSize: item.set_size ?? 1,
    itemModifiers: Object.fromEntries(STAT_KEYS.map((k) => [k, item.item_modifiers?.[k] ?? ''])),
  }
  itemDialogOpen.value = true
  fitAll()
}

const saveItem = async () => {
  if (!itemForm.value.name) return
  const id = editingItemId.value
  itemError.value = ''
  try {
    if (id) await $fetch(`/api/shop/items/${id}`, { method: 'PUT', body: itemForm.value })
    else await $fetch('/api/shop/items', { method: 'POST', body: itemForm.value })
    itemDialogOpen.value = false
    await afterItemChange()
    show(id ? '商品を保存しました' : '商品を追加しました')
  } catch (e) {
    itemError.value = e?.data?.statusMessage ?? '保存に失敗しました'
  }
}

const deleteItem = async (id) => {
  if (!confirm('この商品を削除しますか?(購入履歴は残ります)')) return
  const ok = await run(async () => {
    await $fetch(`/api/shop/items/${id}`, { method: 'DELETE' })
    await afterItemChange()
  }, '商品を削除しました')
  if (ok) itemDialogOpen.value = false
}

// --- 所持金履歴 ---
const logPcId = ref(null)
// 種別での絞り込み(空=すべて)
const logCategory = ref('')
const LOG_CATEGORIES = [
  { value: '', label: 'すべての種別' },
  { value: 'manual', label: '手動の増減' },
  { value: 'magic_shop', label: '魔法店' },
  { value: 'weapon_shop', label: '武器屋' },
  { value: 'casino', label: 'カジノ' },
  { value: 'casino_month', label: 'カジノ月計' },
  { value: 'dealer_month', label: 'ディーラー月計' },
  { value: 'showdown', label: 'Showdown' },
  { value: 'ledger', label: '清算・切替' },
]
const { data: moneyLogs, execute: loadMoneyLogs, pending: loadingLogs } = await useFetch('/api/admin/money-logs', {
  key: 'admin-money-logs',
  query: computed(() => ({
    ...(logPcId.value ? { pcId: logPcId.value } : {}),
    ...(logCategory.value ? { category: logCategory.value } : {}),
  })),
  immediate: false,
  watch: false,
})
// タブを開いたとき・PCを切り替えたときに読み込む
watch([activeTab, logPcId, logCategory], () => {
  if (activeTab.value === '所持金履歴') loadMoneyLogs()
})
// アドレスで所持金履歴のタブを開いたときも読み込む
onMounted(() => {
  if (activeTab.value === '所持金履歴') loadMoneyLogs()
})

// --- 履歴の削除(admin のみ) ---
const { user, fetchUser } = useAuth()
const canDeleteHistory = computed(() => !!user.value?.permissions?.includes('admin'))

// 削除で変わり得るもの(所持金・在庫・履歴)を読み込み直す
const afterHistoryDelete = async () => {
  clearNuxtData('shop-items')
  refreshNuxtData('my-pcs-list')
  await Promise.all([refreshShopItems(), refreshAllPurchases(), activeTab.value === '所持金履歴' ? loadMoneyLogs() : null])
}

const HISTORY_DELETE_NOTES = {
  purchase: '購入者に代金を戻し、販売者に入った金額を差し引き、在庫を戻します。',
  sale: '販売者に入った金額を差し引きます(購入者の代金はそのままです)。',
  casino: 'プレイヤーとディーラーの両方の増減を取り消します。この勝負はその日のプレイ回数からも外れます。',
  dealer: 'プレイヤーとディーラーの両方の増減を取り消します。この勝負はその日のプレイ回数からも外れます。',
  casino_month: 'この月計にまとめた勝負すべてについて、プレイヤーとディーラーの両方の増減を取り消します。',
  dealer_month: 'このディーラーのこの月の月計(全プレイヤー分)にまとめた勝負すべてについて、プレイヤーとディーラーの両方の増減を取り消します。',
  showdown: 'プレイヤーとディーラーの両方の増減を取り消します(勝負中のものは所持金が変わっていないので、記録が消えるだけです)。この勝負はその日の回数からも外れます。',
  showdown_dealer: 'プレイヤーとディーラーの両方の増減を取り消します。この勝負はその日の回数からも外れます。',
}

// --- カジノ履歴の圧縮(admin のみ) ---
const compressInfo = ref(null)
const compressing = ref(false)
const loadCompressInfo = async () => {
  if (!canDeleteHistory.value) return
  try {
    compressInfo.value = await $fetch('/api/admin/casino/compress')
  } catch {
    compressInfo.value = null
  }
}
watch(activeTab, (tab) => {
  if (tab === 'カジノ設定') loadCompressInfo()
}, { immediate: true })

const compressCasino = async () => {
  const info = compressInfo.value
  if (!info?.compressible) return
  if (!confirm(`${info.keepDays}日より前のチンチロの勝負${info.compressible}件を、PC・月ごとの月計にまとめますか?\n所持金は変わりません。まとめた勝負の出目や役は見られなくなります。\nこの操作は取り消せません。`)) return
  compressing.value = true
  await run(async () => {
    const res = await $fetch('/api/admin/casino/compress', { method: 'POST' })
    await loadCompressInfo()
    if (activeTab.value === '所持金履歴') await loadMoneyLogs()
    return res
  }, 'カジノの履歴を圧縮しました')
  compressing.value = false
}

const deleteHistory = async (kind, id) => {
  const note = HISTORY_DELETE_NOTES[kind] ?? 'この増減を所持金から取り消します。'
  if (!confirm(`この履歴を削除しますか?\n${note}\nこの操作は取り消せません。`)) return
  await run(async () => {
    await $fetch('/api/admin/history/delete', { method: 'POST', body: { kind, id } })
    await afterHistoryDelete()
  }, '履歴を削除し、増減を取り消しました')
}

const deleteAllHistoryOfPc = async () => {
  const pc = (allPcs.value ?? []).find((p) => p.id === logPcId.value)
  if (!pc) return
  if (!confirm(`${pc.name}の履歴をすべて削除しますか?\n手動の増減・購入・売上・チンチロ(ディーラーとしての勝負も含む)をすべて消し、それぞれの増減を取り消します。購入・チンチロの相手の所持金と商品の在庫も戻ります。\nこの操作は取り消せません。`)) return
  await run(async () => {
    await $fetch('/api/admin/history/delete', { method: 'POST', body: { pcId: pc.id, all: true } })
    await afterHistoryDelete()
  }, `${pc.name}の履歴をすべて削除しました`)
}

// --- カジノ設定 ---
const { data: chinchiroData, refresh: refreshChinchiro } = await useFetch('/api/casino/chinchiro/payouts', {
  key: 'admin-chinchiro-payouts',
})
const payoutForm = ref({})
const dealerForm = ref({ pcId: null, share: 100, dailyLimit: 8 })
watch(chinchiroData, (d) => {
  payoutForm.value = { ...(d?.payouts ?? {}) }
  dealerForm.value = { pcId: d?.dealer?.pcId ?? null, share: d?.dealer?.share ?? 100, dailyLimit: d?.dealer?.dailyLimit ?? 8 }
}, { immediate: true })
const savePayouts = async () => {
  await run(async () => {
    await $fetch('/api/casino/chinchiro/payouts', {
      method: 'PUT',
      body: {
        payouts: payoutForm.value,
        dealerPcId: dealerForm.value.pcId,
        dealerShare: dealerForm.value.share,
        dailyLimit: dealerForm.value.dailyLimit,
      },
    })
    clearNuxtData('chinchiro-payouts')
    clearNuxtData('chinchiro-games')
    await refreshChinchiro()
  }, 'カジノ設定を保存しました', '保存に失敗しました')
}
</script>

<template>
  <div class="page">
    <h1 class="page-title">{{ title }}</h1>

    <div class="tab-bar">
      <button
        v-for="tab in tabs"
        :key="tab"
        class="tab-btn"
        :class="{ active: activeTab === tab }"
        :aria-pressed="activeTab === tab"
        @click="activeTab = tab"
      >
        {{ tab }}
      </button>
    </div>

    <!-- アカウント管理 -->
    <div v-if="activeTab === 'アカウント管理'" class="tab-content">
      <div class="box">
        <h2 class="box-title">アカウント一覧</h2>
        <AccordionList :items="users ?? []" title-key="name">
          <template #detail="{ item }">
            <div class="detail">
              <p class="item-meta">権限: {{ item.permissions.length ? item.permissions.join('、') : 'なし' }}</p>
              <button class="edit-btn" @click="openUserEdit(item)">編集</button>
            </div>
          </template>
        </AccordionList>
        <button class="add-btn" @click="openUserCreate">＋ アカウントを作成</button>
      </div>

      <div class="box">
        <h2 class="box-title">アカウント作成リンク</h2>
        <p class="item-meta">期限内に1回だけ使えるリンクです。開いた人が ID とパスワードを決めてアカウントを作れます(権限なし)。リンクは発行した直後にしか表示されません。</p>
        <label class="field-label">期限</label>
        <select v-model="inviteHours" class="field-input">
          <option v-for="h in INVITE_HOURS" :key="h.value" :value="h.value">{{ h.label }}</option>
        </select>
        <button class="save-btn" @click="issueInvite">リンクを発行</button>
        <div v-if="issuedInvite" class="invite-issued">
          <p class="item-meta">{{ formatUtc(issuedInvite.expiresAt) }}まで使えます</p>
          <p class="invite-url">{{ issuedInvite.url }}</p>
          <button class="copy-btn" @click="copyInvite"><v-icon icon="mdi-content-copy" size="14" />コピー</button>
        </div>
        <div v-for="inv in invites ?? []" :key="inv.id" class="list-row">
          <span class="invite-status">
            <template v-if="inv.used_at">使用済み({{ inv.used_by_name ?? '削除済み' }})</template>
            <template v-else-if="inv.usable">{{ formatUtc(inv.expires_at) }}まで</template>
            <template v-else>期限切れ</template>
            <span class="item-meta">発行 {{ formatUtc(inv.created_at) }}</span>
          </span>
          <button v-if="!inv.used_at" class="delete-btn" @click="revokeInvite(inv)">{{ inv.usable ? '無効にする' : '削除' }}</button>
        </div>
      </div>
    </div>

    <!-- 権限管理 -->
    <div v-if="activeTab === '権限管理'" class="tab-content">
      <div class="box">
        <h2 class="box-title">権限一覧</h2>
        <div v-for="perm in allPermissions ?? []" :key="perm.id" class="list-row">
          <span>{{ perm.name }}</span>
          <button
            class="delete-btn"
            :disabled="perm.name === 'admin'"
            @click="deletePermission(perm.id)"
          >
            削除
          </button>
        </div>
        <button class="add-btn" @click="openNameCreate('permission')">＋ 権限を追加</button>
      </div>
    </div>

    <!-- タグ管理 -->
    <div v-if="activeTab === 'タグ管理'" class="tab-content">
      <div class="box">
        <h2 class="box-title">タグ一覧</h2>
        <div v-for="tag in tags ?? []" :key="tag.id" class="list-row">
          <span>{{ tag.name }}</span>
          <button class="delete-btn" @click="deleteTag(tag.id)">削除</button>
        </div>
        <button class="add-btn" @click="openNameCreate('tag')">＋ タグを追加</button>
      </div>
    </div>

    <!-- 所属管理 -->
    <div v-if="activeTab === '所属管理'" class="tab-content">
      <div class="box">
        <h2 class="box-title">所属一覧</h2>
        <div v-for="a in affiliations ?? []" :key="a.id" class="list-row">
          <span>{{ a.name }}</span>
          <button class="delete-btn" @click="deleteAffiliation(a.id)">削除</button>
        </div>
        <button class="add-btn" @click="openNameCreate('affiliation')">＋ 所属を追加</button>
      </div>
    </div>

    <!-- 商品管理 -->
    <div v-if="activeTab === '商品管理'" class="tab-content">
      <div v-for="shop in shops" :key="shop" class="box">
        <h2 class="box-title">{{ shop }}の商品</h2>
        <AccordionList :items="adminShopItems(shop)" title-key="name">
          <template #title="{ item }">
            <span v-if="item.shop === '魔法店'" class="category-tag">{{ item.shop_category || 'その他' }}</span>{{ item.name }}
          </template>
          <template #detail="{ item }">
            <div class="detail">
              <p class="item-meta">
                {{ formatMoney(item.price) }}{{ item.set_size > 1 ? `(${item.set_size}個セット)` : '' }} / 在庫: {{ item.stock === null ? '無制限' : item.stock }}
              </p>
              <p v-if="item.sellers?.length" class="item-meta">
                販売者: {{ item.sellers.map((s) => `${s.pcName}(${formatMoney(s.amount)})`).join('、') }}
              </p>
              <p v-if="item.discount_price !== null" class="item-meta discount-meta">
                割引: {{ formatMoney(item.discount_price) }} / 割引の在庫: {{ item.discount_stock }}{{ item.discount_stock > 0 ? '(割引販売中)' : '(終了・通常販売中)' }}
                <template v-if="item.discountSellers?.length">
                  <br />割引の販売者: {{ item.discountSellers.map((s) => `${s.pcName}(${formatMoney(s.amount)})`).join('、') }}
                </template>
              </p>
              <p class="item-meta">
                所持品: {{ item.item_size === 'none' ? '大きさなし' : sizeLabel(item.item_size) }}{{ item.item_per_slot > 1 ? `(${item.item_per_slot}個で1つ)` : '' }}{{ ` / ${categoryLabel(item.item_category)}` }}{{ Object.keys(item.item_modifiers ?? {}).length ? ` / ${modifiersText(item.item_modifiers)}` : '' }}
              </p>
              <p v-if="item.description" class="item-meta description">{{ item.description }}</p>
              <button class="edit-btn" @click="openItemEdit(item)">編集</button>
            </div>
          </template>
        </AccordionList>
      </div>
      <button class="add-btn add-item" @click="openItemCreate">＋ 商品を追加</button>

      <div class="box">
        <h2 class="box-title">購入履歴(最新100件)</h2>
        <button class="edit-btn reload-btn" @click="refreshAllPurchases()">再読み込み</button>
        <div v-for="p in allPurchases ?? []" :key="p.id" class="list-row">
          <span class="item-meta">
            {{ formatDateTime(p.created_at) }}<br />
            {{ p.pc_name ?? '(削除済みPC)' }}: [{{ p.shop }}] {{ p.item_name }}{{ p.discount ? '(割引)' : '' }}{{ p.carry_in ? '(持ち込み)' : '' }} ×{{ p.quantity }}{{ p.set_size > 1 ? `セット(${p.set_size}個入)` : '' }}
            <template v-for="po in p.payouts" :key="po.purchase_id + po.pc_name">
              <br />→ {{ po.pc_name ?? '(削除済みPC)' }} +{{ formatMoney(po.amount) }}
            </template>
          </span>
          <span class="purchase-side">
            <span class="user-row-name">{{ formatMoney(p.total) }}</span>
            <button v-if="canDeleteHistory" class="delete-btn" @click="deleteHistory('purchase', p.id)">削除</button>
          </span>
        </div>
      </div>

      <div class="box">
        <h2 class="box-title">出品者による価格・在庫の変更(最新100件)</h2>
        <button class="edit-btn reload-btn" @click="refreshListingEdits()">再読み込み</button>
        <p v-if="!listingEdits?.length" class="item-meta">まだありません</p>
        <div v-for="e in listingEdits ?? []" :key="e.id" class="list-row">
          <span class="item-meta">
            {{ formatDateTime(e.created_at) }}<br />
            {{ e.user_name }}: {{ e.item_name }}<br />
            {{ describeShopEdit(e) }}
          </span>
        </div>
      </div>
    </div>

    <!-- 所持金履歴 -->
    <div v-if="activeTab === '所持金履歴'" class="tab-content">
      <div class="box">
        <h2 class="box-title">所持金履歴(最新200件)</h2>
        <div class="inline-form">
          <select v-model="logPcId" class="field-input">
            <option :value="null">すべてのPC</option>
            <option v-for="pc in allPcs ?? []" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
          </select>
          <button class="edit-btn" :disabled="loadingLogs" @click="loadMoneyLogs()">再読み込み</button>
        </div>
        <select v-model="logCategory" class="field-input category-select" aria-label="種別">
          <option v-for="c in LOG_CATEGORIES" :key="c.value" :value="c.value">{{ c.label }}</option>
        </select>
        <div v-for="log in moneyLogs ?? []" :key="`${log.kind}-${log.id}`" class="log-row">
          <div class="log-top">
            <span class="log-pc">{{ log.pc_name ?? '(削除済みPC)' }}</span>
            <span class="log-amount" :class="{ plus: log.amount > 0, minus: log.amount < 0 }">
              {{ log.amount > 0 ? '+' : '' }}{{ formatMoney(log.amount) }}
            </span>
            <button v-if="canDeleteHistory" class="delete-btn" @click="deleteHistory(log.kind, log.id)">削除</button>
          </div>
          <div class="item-meta">
            <span class="log-kind">{{ MONEY_LOG_KIND_LABELS[log.kind] }}</span>
            {{ formatDateTime(log.created_at) }} / {{ describeMoneyLog(log) }}
            <template v-if="log.user_name">(操作: {{ log.user_name }})</template>
          </div>
        </div>
        <p v-if="!loadingLogs && (moneyLogs ?? []).length === 0" class="empty">履歴はありません</p>
        <button
          v-if="canDeleteHistory && logPcId && !logCategory && (moneyLogs ?? []).length"
          class="delete-btn delete-all"
          @click="deleteAllHistoryOfPc"
        >
          このPCの履歴をすべて削除
        </button>
      </div>
    </div>

    <!-- カジノ設定 -->
    <div v-if="activeTab === 'カジノ設定'" class="tab-content">
      <div v-if="canDeleteHistory" class="box">
        <h2 class="box-title">履歴の圧縮</h2>
        <p class="item-meta">
          {{ compressInfo?.keepDays ?? 7 }}日より前のチンチロの勝負を、PC・ディーラー・月ごとの月計(回数・掛金の合計・増減の合計)にまとめます。所持金は変わりません。まとめた勝負の出目や役は見られなくなります。
        </p>
        <p class="item-meta">
          圧縮できる勝負: {{ compressInfo?.compressible ?? '-' }}件 / 月計: {{ compressInfo?.monthly ?? '-' }}件
        </p>
        <button class="save-btn" :disabled="compressing || !compressInfo?.compressible" @click="compressCasino">圧縮する</button>
      </div>

      <div class="box">
        <h2 class="box-title">チンチロの回数制限</h2>
        <p class="item-meta">PCごとに1日(日本時間0時から)遊べる回数です。0にすると誰も遊べなくなります。</p>
        <label class="field-label">1日に遊べる回数</label>
        <input v-model.number="dealerForm.dailyLimit" type="number" min="0" max="1000" step="1" class="field-input" />
        <button class="save-btn" @click="savePayouts">保存</button>
      </div>

      <div class="box">
        <h2 class="box-title">チンチロのディーラー</h2>
        <p class="item-meta">プレイヤーの負け額の割合分を受け取り、勝ち額の割合分を支払います(所持金はマイナスになり得ます)。</p>
        <label class="field-label">ディーラーPC</label>
        <select v-model="dealerForm.pcId" class="field-input">
          <option :value="null">なし</option>
          <option v-for="pc in allPcs ?? []" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
        </select>
        <label class="field-label">還元割合(%)</label>
        <input v-model.number="dealerForm.share" type="number" min="0" max="100" step="1" class="field-input" />
        <button class="save-btn" @click="savePayouts">保存</button>
      </div>

      <div class="box">
        <h2 class="box-title">チンチロの倍率</h2>
        <p class="item-meta">入力するのは掛金に対する所持金の増減(マイナスは負け)。カジノ画面では1を足した払い戻し倍率で表示されます。小数第2位まで指定できます(増減額の万円未満は四捨五入)。</p>
        <table class="payout-table">
          <tbody>
            <tr>
              <th>役</th>
              <th>確率</th>
              <th>倍率</th>
            </tr>
            <tr v-for="h in CHINCHIRO_HANDS" :key="h.key">
              <td>{{ h.label }}<br /><span class="item-meta">{{ h.desc }}</span></td>
              <td class="item-meta">{{ (handProbability(h.key) * 100).toFixed(2) }}%</td>
              <td>
                <input v-model.number="payoutForm[h.key]" type="number" step="0.01" class="field-input payout-input" />
                <span class="item-meta payout-display">表示: {{ formatMultiplier(payoutForm[h.key]) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p class="item-meta expected">
          期待値: 掛金1に対して {{ expectedReturn(payoutForm) >= 0 ? '+' : '' }}{{ expectedReturn(payoutForm).toFixed(3) }}
          (還元率 {{ ((1 + expectedReturn(payoutForm)) * 100).toFixed(1) }}%)
        </p>
        <button class="save-btn" @click="savePayouts">保存</button>
      </div>
    </div>
    <!-- アカウントの作成・編集 -->
    <FormDialog
      v-model="userDialogOpen"
      :title="editingUserId ? 'アカウントの編集' : 'アカウントの作成'"
      :save-disabled="savingUser || (!editingUserId && (!userForm.name || !userForm.password))"
      @save="saveUser"
    >
      <template v-if="editingUserId">
        <label class="field-label">ID</label>
        <p class="dialog-value">{{ userForm.name }}</p>
      </template>
      <template v-else>
        <label class="field-label">ID</label>
        <input v-model="userForm.name" class="field-input" />
        <label class="field-label">パスワード</label>
        <PasswordInput v-model="userForm.password" class="field-input" autocomplete="new-password" />
      </template>
      <label class="field-label">{{ editingUserId ? '権限' : '初期権限' }}</label>
      <div class="chip-list">
        <button
          v-for="perm in allPermissions ?? []"
          :key="perm.id"
          class="chip"
          :class="{ active: userForm.permissions.includes(perm.name) }"
          :disabled="perm.name === 'admin'"
          @click="toggleUserFormPerm(perm.name)"
        >
          {{ perm.name }}
        </button>
      </div>

      <template v-if="editingUserId" #extra>
        <button
          class="delete-btn dlg"
          :disabled="userForm.permissions.includes('admin')"
          @click="deleteUser(editingUserId)"
        >
          削除
        </button>
      </template>
    </FormDialog>

    <!-- 権限・タグ・所属の追加 -->
    <FormDialog
      v-model="nameDialogOpen"
      :title="NAME_KINDS[nameKind].title"
      save-label="追加"
      :save-disabled="!nameValue"
      @save="saveName"
    >
      <label class="field-label">{{ NAME_KINDS[nameKind].label }}</label>
      <input v-model="nameValue" class="field-input" />

    </FormDialog>

    <!-- 商品の追加・編集 -->
    <FormDialog
      v-model="itemDialogOpen"
      :title="editingItemId ? '商品の編集' : '商品の追加'"
      :save-disabled="!itemForm.name"
      @save="saveItem"
    >
      <label class="field-label">店</label>
      <select v-model="itemForm.shop" class="field-input">
        <option v-for="s in shops" :key="s" :value="s">{{ s }}</option>
      </select>
      <template v-if="itemForm.shop === '魔法店'">
        <label class="field-label">分類</label>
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
      <label class="field-label">商品名</label>
      <input v-model="itemForm.name" class="field-input" />
      <label class="field-label">価格({{ MONEY_UNIT }})</label>
      <input v-model.number="itemForm.price" type="number" min="0" class="field-input" />
      <label class="field-label">何個セットで売るか(1なら1個ずつ。価格・在庫・販売者の金額はセット単位)</label>
      <input v-model.number="itemForm.setSize" type="number" min="1" class="field-input" />
      <label class="field-label">在庫(空欄=無制限){{ itemForm.setSize > 1 ? '・セット数' : '' }}</label>
      <input v-model="itemForm.stock" type="number" min="0" class="field-input" />
      <label class="field-label">説明</label>
      <textarea v-model="itemForm.description" class="field-input auto-wrap" rows="3" @input="resize" />
      <label class="field-label">販売者(1個売れるごとに入る金額)</label>
      <div v-for="(seller, i) in itemForm.sellers" :key="i" class="seller-row">
        <select v-model.number="seller.pcId" class="field-input">
          <option :value="null" disabled>PCを選択</option>
          <option v-for="pc in allPcs ?? []" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
        </select>
        <input v-model.number="seller.amount" type="number" min="0" class="field-input seller-amount" />
        <button class="delete-btn" @click="removeSeller(itemForm, i)">×</button>
      </div>
      <button class="edit-btn add-seller" @click="addSeller(itemForm)">＋ 販売者を追加</button>

      <!-- 買ったときに所持品へ入れる設定(荷物チェッカーのコストと補正) -->
      <p class="field-label">所持品としての設定(買うとPCの所持品に入る)</p>
      <div class="discount-box">
        <label class="field-label">大きさ</label>
        <select v-model="itemForm.itemSize" class="field-input">
          <option v-for="sz in ITEM_SIZES" :key="sz.value" :value="sz.value">{{ sz.label }}({{ sz.points }})</option>
        </select>
        <label class="field-label">何個で1つ分の大きさか(例: 御札は10、手榴弾は2)</label>
        <input v-model.number="itemForm.itemPerSlot" type="number" min="1" class="field-input" />
        <label class="field-label">入れる区分</label>
        <select v-model="itemForm.itemCategory" class="field-input">
          <option v-for="cat in ITEM_CATEGORIES" :key="cat.value" :value="cat.value">{{ cat.label }}({{ cat.note }})</option>
        </select>
        <label class="field-label">ステータスへの補正(装備品のときだけ反映)</label>
        <div class="mod-grid">
          <label v-for="k in STAT_KEYS" :key="k" class="mod-input">
            <span>{{ k }}</span>
            <input v-model.number="itemForm.itemModifiers[k]" type="number" />
          </label>
        </div>
      </div>

      <!-- 割引販売: 割引の在庫が残っている間は通常販売より優先し、なくなったら通常販売に戻る -->
      <label class="check-label discount-toggle">
        <input v-model="itemForm.discountEnabled" type="checkbox" />
        割引販売をする
      </label>
      <div v-if="itemForm.discountEnabled" class="discount-box">
        <p class="item-meta">割引の在庫が残っている間は割引価格で売り、なくなると通常販売に戻ります。割引中は割引の残り個数までしか買えません。</p>
        <label class="field-label">割引価格({{ MONEY_UNIT }})</label>
        <input v-model.number="itemForm.discountPrice" type="number" min="0" class="field-input" />
        <label class="field-label">割引の在庫(通常の在庫とは別)</label>
        <input v-model.number="itemForm.discountStock" type="number" min="0" class="field-input" />
        <label class="field-label">割引の販売者(割引で1個売れるごとに入る金額)</label>
        <div v-for="(seller, i) in itemForm.discountSellers" :key="i" class="seller-row">
          <select v-model.number="seller.pcId" class="field-input">
            <option :value="null" disabled>PCを選択</option>
            <option v-for="pc in allPcs ?? []" :key="pc.id" :value="pc.id">{{ pc.name }}</option>
          </select>
          <input v-model.number="seller.amount" type="number" min="0" class="field-input seller-amount" />
          <button class="delete-btn" @click="itemForm.discountSellers.splice(i, 1)">×</button>
        </div>
        <button class="edit-btn add-seller" @click="itemForm.discountSellers.push({ pcId: null, amount: 0 })">＋ 割引の販売者を追加</button>
      </div>
      <p v-if="itemError" class="error-text">{{ itemError }}</p>

      <template v-if="editingItemId" #extra>
        <button class="delete-btn dlg" @click="deleteItem(editingItemId)">削除</button>
      </template>
    </FormDialog>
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
  margin-bottom: 16px;
}

/* 横スクロールだと隠れたタブに気づけないので、折り返して全タブを見せる */
/* 同じ幅の札を格子に並べ、列をそろえて探しやすくする */
.tab-bar {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 6px;
  margin: 0 0 16px;
}

.tab-btn {
  min-height: 40px;
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 6px 8px;
  font-size: 0.82rem;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--transition);
}

.tab-btn:hover:not(.active) {
  background: var(--color-accent-soft);
}

.tab-btn.active {
  background: var(--color-accent, #ffd400);
  font-weight: bold;
  box-shadow: var(--shadow-sm);
}

.box {
  border: 1px solid var(--color-text, #000);
  border-left: 6px solid var(--color-accent, #ffd400);
  background: var(--color-bg, #fff);
  padding: 14px;
  margin-bottom: 16px;
}

.box-title {
  font-size: 1rem;
  margin: 0 0 10px;
  color: var(--color-text, #000);
}

.field-label {
  display: block;
  font-size: 0.75rem;
  font-weight: bold;
  margin-top: 8px;
  color: var(--color-text, #000);
}

.field-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-text, #000);
  padding: 8px;
  font-size: 16px;
  margin-top: 4px;
}

.inline-form {
  display: flex;
  gap: 8px;
}

.inline-form .save-btn {
  margin-top: 0;
}

.inline-form .field-input {
  margin-top: 0;
}

.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.chip {
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 4px 10px;
  font-size: 0.78rem;
  border-radius: 12px;
  cursor: pointer;
}

.chip.active {
  background: var(--color-accent, #ffd400);
  font-weight: bold;
}

.save-btn {
  margin-top: 12px;
  border: 1px solid var(--color-text, #000);
  background: var(--color-accent, #ffd400);
  padding: 8px 16px;
  font-size: 0.85rem;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}

.delete-btn:disabled,
.chip:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.save-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.user-row {
  border-top: 1px dashed var(--color-text, #000);
  padding-top: 10px;
  margin-top: 10px;
}

.user-row:first-child {
  border-top: none;
  padding-top: 0;
  margin-top: 0;
}

.user-row-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.user-row-name {
  font-weight: bold;
}

.invite-issued {
  display: flex;
  flex-direction: column;
  gap: var(--space-1, 4px);
  margin: var(--space-3, 12px) 0;
  padding: var(--space-2, 8px);
  background: var(--color-accent-soft, #fff7cc);
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 4px;
  min-height: 36px;
  border: 1px solid #000;
  background: #000;
  color: var(--color-accent, #ffd400);
  padding: 5px 12px;
  font-size: 0.8rem;
  font-weight: bold;
  cursor: pointer;
}

.invite-url {
  margin: 0;
  font-size: 0.8rem;
  word-break: break-all;
  user-select: all;
}

.invite-status {
  display: flex;
  flex-direction: column;
  font-size: 0.85rem;
}

.list-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px dashed var(--color-text, #000);
  padding: 8px 0;
}

.list-row:first-child {
  border-top: none;
}

.error-text {
  color: #c00;
  font-size: 0.8rem;
  margin: 6px 0 0;
}

.save-btn.cancel {
  background: var(--color-bg, #fff);
}

.edit-btn {
  border: 1px solid var(--color-text, #000);
  background: var(--color-accent, #ffd400);
  padding: 3px 10px;
  font-size: 0.78rem;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}

.seller-row {
  display: flex;
  gap: 6px;
  align-items: center;
}

.seller-row .field-input {
  flex: 1;
}

.seller-row .seller-amount {
  flex: 0 0 90px;
}

.add-seller {
  display: block;
  margin-top: 8px;
}

.payout-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;
  font-size: 0.85rem;
}

.payout-table th,
.payout-table td {
  padding: 4px;
  border-bottom: 1px dashed var(--color-text, #000);
  text-align: left;
  vertical-align: middle;
}

.log-row {
  border-top: 1px dashed var(--color-text, #000);
  padding: 8px 0;
}

.log-row:first-of-type {
  margin-top: 10px;
}

.log-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.log-pc {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: bold;
  font-size: 0.9rem;
}

.log-amount {
  font-weight: bold;
  white-space: nowrap;
}

.log-amount.plus {
  color: var(--color-plus);
}

.log-amount.minus {
  color: var(--color-error);
}

.category-choices {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.category-choice {
  min-height: 40px;
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  font-size: 0.85rem;
  cursor: pointer;
}

.category-choice.active {
  background: var(--color-accent, #ffd400);
  font-weight: bold;
}

.category-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 0 5px;
  font-size: 0.68rem;
  font-weight: bold;
  border: 1px solid var(--color-text, #000);
  vertical-align: middle;
}

.reload-btn {
  margin-bottom: 10px;
}

.log-kind {
  display: inline-block;
  margin-right: 4px;
  padding: 0 5px;
  font-size: 0.65rem;
  font-weight: bold;
  border: 1px solid #000;
  background: var(--color-accent);
}

.payout-display {
  display: block;
  margin-top: 2px;
  white-space: nowrap;
}

.payout-input {
  width: 90px;
  margin-top: 0;
}

.expected {
  margin-top: 10px;
  font-weight: bold;
}

.item-meta {
  margin: 0;
  font-size: 0.78rem;
  opacity: 0.8;
}

.delete-btn {
  border: 1px solid #c00;
  background: var(--color-bg, #fff);
  color: #c00;
  padding: 3px 10px;
  font-size: 0.78rem;
  cursor: pointer;
}

/* アコーディオンの中身(表示専用) */
.detail {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.detail .item-meta {
  margin: 0;
}

.description {
  white-space: pre-line;
}

.add-btn {
  width: 100%;
  box-sizing: border-box;
  margin-top: 12px;
  border: 2px dashed var(--color-text, #000);
  background: var(--color-bg, #fff);
  padding: 12px;
  font-size: 0.9rem;
  font-weight: bold;
  cursor: pointer;
}

.add-btn.add-item {
  margin: 0 0 16px;
}

/* ポップアップ内 */
.dialog-value {
  margin: 0;
  font-weight: bold;
}



.delete-btn.dlg {
  padding: 8px 16px;
  font-size: 0.85rem;
}

.auto-wrap {
  resize: none;
  overflow: hidden;
  white-space: pre-wrap;
  word-break: break-word;
}

.purchase-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex-shrink: 0;
}

.delete-btn.delete-all {
  display: block;
  width: 100%;
  margin-top: 12px;
  padding: 10px;
  font-size: 0.85rem;
  font-weight: bold;
}

.check-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.85rem;
  font-weight: bold;
}

.discount-toggle {
  margin-top: 14px;
}

.discount-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px dashed var(--color-text, #000);
  background: var(--color-accent-soft, #fff7cc);
}

.discount-box .field-label {
  margin-top: 4px;
}

.discount-meta {
  font-weight: bold;
}

.category-select {
  margin: 8px 0 4px;
}

.mod-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
}

.mod-input {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  font-size: 0.65rem;
  font-weight: bold;
}

.mod-input input {
  width: 100%;
  border: none;
  text-align: center;
  box-sizing: border-box;
}
</style>