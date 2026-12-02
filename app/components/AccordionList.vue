<script setup>
const props = defineProps({
  items: {
    type: Array,
    required: true,
  },
  titleKey: {
    type: String,
    default: 'title',
  },
  bodyKey: {
    type: String,
    default: 'body',
  },
  // true なら複数を同時に開ける(false だと1つ開くと他は閉じる)
  multiple: {
    type: Boolean,
    default: false,
  },
  // 最初から開いておく id
  defaultOpen: {
    type: Array,
    default: () => [],
  },
  // 閉じる前に呼ぶ(item を受け取り、false か false に解決する Promise を返すと閉じない)
  beforeClose: {
    type: Function,
    default: null,
  },
  // 指定すると、開いている項目をこのタブの間(sessionStorage)覚えておき、ページに戻ったときに開き直す
  storageKey: {
    type: String,
    default: '',
  },
})

const openIds = ref(new Set(props.defaultOpen))

// 開いていた項目を覚える(表示のずれを防ぐため、復元は画面に出たあとで行う)
if (props.storageKey) {
  const key = `accordion:${props.storageKey}`
  onMounted(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      if (Array.isArray(saved)) {
        const ids = new Set(props.items.map((i) => i.id))
        const restored = saved.filter((id) => ids.has(id))
        if (restored.length) openIds.value = new Set(props.multiple ? restored : restored.slice(0, 1))
      }
    } catch {
      // 保存できない環境(プライベートブラウズなど)では覚えない
    }
    watch(openIds, (v) => {
      try {
        sessionStorage.setItem(key, JSON.stringify([...v]))
      } catch {
        // 同上
      }
    })
  })
}
const isOpen = (id) => openIds.value.has(id)

const toggle = async (id, event) => {
  if (isOpen(id) && props.beforeClose) {
    const item = props.items.find((i) => i.id === id)
    if ((await props.beforeClose(item)) === false) return
  }
  const opening = !isOpen(id)
  const next = new Set(props.multiple ? openIds.value : [])
  if (isOpen(id)) next.delete(id)
  else next.add(id)
  openIds.value = next
  // 上で開いていた項目が閉じて見出しが画面の上に流れたら戻す
  if (opening && !props.multiple) keepInView(event?.currentTarget)
}

// 開閉する中身と見出しを結ぶ id(読み上げ用)
const uid = useId()
</script>

<template>
  <div class="accordion-list">
    <div v-for="item in items" :key="item.id" class="accordion-item">
      <button
        :id="`${uid}-h-${item.id}`"
        class="accordion-header"
        :aria-expanded="isOpen(item.id)"
        :aria-controls="`${uid}-d-${item.id}`"
        @click="toggle(item.id, $event)"
      >
        <span class="accordion-title">
          <slot name="title" :item="item">{{ item[titleKey] }}</slot>
        </span>
        <span class="accordion-icon" :class="{ open: isOpen(item.id) }">
          <svg viewBox="0 0 24 24" width="14" height="14">
            <path d="M8 5l8 7-8 7z" fill="currentColor" />
          </svg>
        </span>
      </button>

      <!-- 閉じている中身は Tab で入れないようにする(inert) -->
      <div
        :id="`${uid}-d-${item.id}`"
        class="detail-outer"
        :class="{ open: isOpen(item.id) }"
        role="region"
        :aria-labelledby="`${uid}-h-${item.id}`"
        :inert="!isOpen(item.id)"
      >
        <div class="detail-inner">
          <slot name="detail" :item="item" :is-open="isOpen(item.id)">
            <p class="accordion-body">{{ item[bodyKey] }}</p>
          </slot>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.accordion-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.accordion-item {
  border: 1px solid var(--color-text);
  border-left: 6px solid var(--color-accent);
  background: var(--color-bg);
  transition: box-shadow var(--transition);
}

/* 開いている項目は影を付けて浮かせる */
.accordion-item:has(> .detail-outer.open) {
  box-shadow: var(--shadow-sm);
}

.accordion-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  background: none;
  border: none;
  min-height: 48px;
  padding: 12px 14px;
  cursor: pointer;
  text-align: left;
  color: var(--color-text);
  transition: background-color var(--transition);
}

@media (hover: hover) {
  .accordion-header:hover {
    background: var(--color-accent-soft);
  }
}

.accordion-title {
  flex: 1;
  font-weight: bold;
  font-size: 0.95rem;
  word-break: break-word;
}

.accordion-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.25s ease;
  flex-shrink: 0;
}

.accordion-icon.open {
  transform: rotate(90deg);
}

.detail-outer {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s ease;
}

.detail-outer.open {
  grid-template-rows: 1fr;
}

.detail-inner {
  overflow: hidden;
  min-height: 0;
}

.detail-outer.open > .detail-inner {
  border-top: 1px dashed var(--color-line);
}

.accordion-body {
  margin: 0;
  padding: 14px;
  font-size: 0.9rem;
  line-height: 1.7;
  white-space: pre-line;
}
</style>
