<script setup>
definePageMeta({ title: '魔法' })
const { data: fetchedTags } = await useCachedFetch('/api/tags', {
  key: 'tags-list',
})

const tabs = ['すべて', '魔法', '魔道具', 'AF', '魔術・その他']
const activeTab = ref('すべて')

const searchName = ref('')
const selectedTags = ref([])
// タグの一覧は折りたたんでおき、押すと開く
const tagFilterOpen = ref(false)
const selectedPerms = ref([])
const permFilterOpen = ref(false)

// admin/KP/SKP のみ公開権限で絞り込み可能
const { user } = useAuth()
const canFilterByPerm = computed(() =>
  (user.value?.permissions ?? []).some((p) => ['admin', 'KP', 'SKP'].includes(p))
)
const { data: allPermsList, execute: loadPerms } = await useCachedFetch('/api/permissions', {
  key: 'permissions-list',
  immediate: false,
})
// ログイン情報はクライアントで後から読み込まれるので、権限が分かった時点で取得する
watch(canFilterByPerm, (can) => {
  if (can && !allPermsList.value) loadPerms()
}, { immediate: true })

// 全件を一度だけ読み込み、区分タブの切り替えは手元で絞り込む(タブを替えても再読み込みしない)
const { data: fetchedItems } = await useCachedFetch('/api/magics', {
  key: 'magics-list',
})

const filteredItems = computed(() => {
  let list = fetchedItems.value ?? []

  if (activeTab.value !== 'すべて') {
    list = list.filter((item) => item.type === activeTab.value)
  }

  if (searchName.value) {
    list = list.filter((item) => item.name.includes(searchName.value))
  }

  if (selectedTags.value.length > 0) {
    list = list.filter((item) =>
      selectedTags.value.every((tag) => item.tags.includes(tag))
    )
  }

  if (canFilterByPerm.value && selectedPerms.value.length > 0) {
    list = list.filter((item) =>
      selectedPerms.value.some((perm) => item.visible_permissions.includes(perm))
    )
  }

  return list
})

// 絞り込みの条件が1つでもあるか(「すべて」以外の種類・名前・タグ・公開権限)
const hasFilter = computed(() =>
  activeTab.value !== 'すべて' || !!searchName.value || selectedTags.value.length > 0 || selectedPerms.value.length > 0
)
const clearFilters = () => {
  activeTab.value = 'すべて'
  searchName.value = ''
  selectedTags.value = []
  selectedPerms.value = []
}

const toggleTag = (tagName) => {
  const idx = selectedTags.value.indexOf(tagName)
  if (idx === -1) {
    selectedTags.value.push(tagName)
  } else {
    selectedTags.value.splice(idx, 1)
  }
}

const togglePerm = (permName) => {
  const idx = selectedPerms.value.indexOf(permName)
  if (idx === -1) {
    selectedPerms.value.push(permName)
  } else {
    selectedPerms.value.splice(idx, 1)
  }
}
</script>

<template>
  <div class="page">
    <h1 class="page-title">魔法</h1>

    <!-- タブ -->
    <div class="tab-bar">
      <button
        v-for="tab in tabs"
        :key="tab"
        class="tab-btn"
        :class="{ active: activeTab === tab }"
        @click="activeTab = tab"
      >
        {{ tab }}
      </button>
    </div>

    <!-- 名前検索 -->
    <div class="search-row">
      <input v-model="searchName" type="search" placeholder="名前で検索" aria-label="名前で検索" class="search-input" enterkeyhint="search" @keydown.enter="$event.target.blur()" />
    </div>

    <!-- タグ選択式検索 -->
    <div class="tag-filter">
      <button class="tag-filter-toggle" :aria-expanded="tagFilterOpen" @click="tagFilterOpen = !tagFilterOpen">
        <span class="tag-filter-label">タグで絞り込み</span>
        <span v-if="selectedTags.length" class="tag-filter-count">{{ selectedTags.length }}件選択中</span>
        <span class="tag-filter-icon" :class="{ open: tagFilterOpen }">
          <svg viewBox="0 0 24 24" width="12" height="12">
            <path d="M8 5l8 7-8 7z" fill="currentColor" />
          </svg>
        </span>
      </button>
      <div class="tag-filter-outer" :class="{ open: tagFilterOpen }" :inert="!tagFilterOpen">
        <div class="tag-filter-inner">
          <div class="tag-chip-list">
            <button
              v-for="tag in fetchedTags ?? []"
              :key="tag.id"
              class="tag-chip"
              :class="{ active: selectedTags.includes(tag.name) }"
              @click="toggleTag(tag.name)"
            >
              {{ tag.name }}
            </button>
          </div>
          <button v-if="selectedTags.length" class="tag-clear" @click="selectedTags = []">選択を解除</button>
        </div>
      </div>
    </div>

    <!-- 公開権限で絞り込み(admin/KP/SKPのみ)。タグと同じく折りたたんでおく -->
    <div v-if="canFilterByPerm && (allPermsList ?? []).length" class="tag-filter">
      <button class="tag-filter-toggle" :aria-expanded="permFilterOpen" @click="permFilterOpen = !permFilterOpen">
        <span class="tag-filter-label">公開権限で絞り込み</span>
        <span v-if="selectedPerms.length" class="tag-filter-count">{{ selectedPerms.length }}件選択中</span>
        <span class="tag-filter-icon" :class="{ open: permFilterOpen }">
          <svg viewBox="0 0 24 24" width="12" height="12">
            <path d="M8 5l8 7-8 7z" fill="currentColor" />
          </svg>
        </span>
      </button>
      <div class="tag-filter-outer" :class="{ open: permFilterOpen }" :inert="!permFilterOpen">
        <div class="tag-filter-inner">
          <div class="tag-chip-list">
            <button
              v-for="perm in allPermsList ?? []"
              :key="perm.id"
              class="tag-chip"
              :class="{ active: selectedPerms.includes(perm.name) }"
              @click="togglePerm(perm.name)"
            >
              {{ perm.name }}
            </button>
          </div>
          <button v-if="selectedPerms.length" class="tag-clear" @click="selectedPerms = []">選択を解除</button>
        </div>
      </div>
    </div>

    <p v-if="hasFilter && filteredItems.length" class="result-count">{{ filteredItems.length }}件が該当</p>
    <div v-if="filteredItems.length === 0" class="empty">
      {{ hasFilter ? '条件に合う魔法がありません' : 'まだ魔法がありません' }}
      <button v-if="hasFilter" class="empty-action" @click="clearFilters">条件をすべて解除</button>
    </div>
    <AccordionList :items="filteredItems" title-key="name">
      <template #detail="{ item }">
        <div class="magic-detail">
          <p class="meta-line">区分: {{ item.type }} / 使用者: {{ item.owner_pc_name || item.owner || '-' }}</p>
          <p class="meta-line">コスト: {{ item.cost || '-' }} / 発動条件: {{ item.condition || '-' }}</p>
          <MarkdownText :text="item.effect" />
        </div>
      </template>
    </AccordionList>
  </div>
</template>

<style scoped>
.page {
  max-width: var(--page-width);
  margin: 0 auto;
  padding: 72px 16px 48px;
  box-sizing: border-box;
}

.result-count {
  margin: 0 0 8px;
  font-size: 0.78rem;
  opacity: 0.7;
}

.page-title {
  font-size: 1.3rem;
  border-left: 5px solid var(--color-accent);
  padding-left: 10px;
  margin-bottom: 16px;
}

.tab-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.tab-btn {
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 6px 12px;
  font-size: 0.8rem;
  cursor: pointer;
}

.tab-btn.active {
  background: var(--color-accent, #ffd400);
  font-weight: bold;
}

.search-row {
  margin-bottom: 12px;
}

.search-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-text, #000);
  border-left: 6px solid var(--color-accent, #ffd400);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 8px 10px;
  font-size: 16px;
}

.tag-filter {
  margin-bottom: 16px;
}

.tag-filter-label {
  display: block;
  font-size: 0.75rem;
  font-weight: bold;
  color: var(--color-text, #000);
  margin-bottom: 6px;
}

.tag-filter-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 4px 0;
  border: none;
  background: none;
  color: var(--color-text, #000);
  cursor: pointer;
  text-align: left;
}

.tag-filter-toggle .tag-filter-label {
  margin-bottom: 0;
}

.tag-filter-count {
  font-size: 0.72rem;
  padding: 1px 8px;
  background: var(--color-accent, #ffd400);
  border: 1px solid var(--color-text, #000);
  border-radius: 10px;
}

.tag-filter-icon {
  display: flex;
  margin-left: auto;
  transition: transform 0.25s ease;
}

.tag-filter-icon.open {
  transform: rotate(90deg);
}

.tag-filter-outer {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s ease;
}

.tag-filter-outer.open {
  grid-template-rows: 1fr;
}

.tag-filter-inner {
  overflow: hidden;
  min-height: 0;
}

.tag-filter-outer.open > .tag-filter-inner {
  padding-top: 6px;
}

.tag-clear {
  margin-top: 8px;
  border: none;
  background: none;
  padding: 0;
  font-size: 0.75rem;
  text-decoration: underline;
  color: var(--color-text, #000);
  cursor: pointer;
}

.tag-chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-chip {
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 4px 10px;
  font-size: 0.78rem;
  border-radius: 12px;
  cursor: pointer;
}

.tag-chip.active {
  background: var(--color-accent, #ffd400);
  font-weight: bold;
}

.magic-detail {
  padding: 14px;
}

.meta-line {
  margin: 0 0 4px;
  font-size: 0.8rem;
  opacity: 0.75;
}

.magic-effect {
  margin: 6px 0 0;
  font-size: 0.9rem;
  line-height: 1.7;
  white-space: pre-line;
  color: var(--color-text, #000);
}
</style>