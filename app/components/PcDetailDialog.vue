<script setup>
const pc = defineModel({ type: Object, default: null })

// Esc・戻るで閉じる。開いている間は後ろのページをスクロールさせない
useDialogBehavior(computed(() => !!pc.value), { onClose: () => (pc.value = null), autofocus: false })

// ステータスが1つでも入っていれば表示する
const hasStats = computed(() => STAT_KEYS.some((k) => pc.value?.stats?.[k] !== undefined))
const derived = computed(() => derivedStats(pc.value?.stats))
const statOf = (k) => {
  const v = pc.value?.stats?.[k]
  if (v !== undefined) return v
  if (k === 'HP') return derived.value.hp ?? '-'
  if (k === 'MP') return derived.value.mp ?? '-'
  return '-'
}
</script>

<template>
  <Transition name="fade">
    <div v-if="pc" class="overlay" @click.self="pc = null">
      <div class="detail" role="dialog" aria-modal="true" :aria-label="pc.name">
        <div class="detail-band">
          <span class="band-label">{{ pc.affiliation || '無所属' }}</span>
          <button class="close-btn" aria-label="閉じる" @click="pc = null">
            <v-icon icon="mdi-close" size="20" />
          </button>
        </div>

        <div class="detail-head">
          <div class="detail-image">
            <PcImage :src="pc.image_url" :bg="pc.image_bg" :lost="pc.is_lost" :alt="pc.name" :icon-size="64" />
          </div>
          <div class="detail-names">
            <span v-for="part in pcRankParts(pc)" :key="part" class="detail-rank">{{ part }}</span>
            <h2 class="detail-name">{{ pc.name }}<span v-if="pc.is_lost" class="lost-tag">ロスト</span></h2>
          </div>
        </div>

        <dl class="detail-meta">
          <div class="meta-item">
            <dt>所属</dt>
            <dd>{{ pc.affiliation || '-' }}</dd>
          </div>
          <div class="meta-item">
            <dt>級</dt>
            <dd>{{ pc.grade ? `${pc.grade}級` : '-' }}</dd>
          </div>
          <div class="meta-item">
            <dt>役職</dt>
            <dd>
              <span v-for="role in pcRoleList(pc)" :key="role" class="role">{{ role }}</span>
              <template v-if="pcRoleList(pc).length === 0">-</template>
            </dd>
          </div>
        </dl>

        <div v-if="pc.office" class="detail-office">
          <span class="office-label">事務所</span>
          <span class="office-text">{{ pc.office }}</span>
        </div>

        <div v-if="hasStats" class="detail-stats">
          <div class="stat-grid">
            <div v-for="k in STAT_KEYS" :key="k" class="stat-cell">
              <span class="stat-key">{{ k }}</span>
              <span class="stat-val">{{ statOf(k) }}</span>
            </div>
          </div>
          <p class="stat-derived">
            アイデア {{ derived.idea ?? '-' }} / 幸運 {{ derived.luck ?? '-' }} / 知識 {{ derived.know ?? '-' }} / DB {{ derived.db }}
          </p>
        </div>

        <div v-if="pc.memo" class="detail-memo">
          <MarkdownText :text="pc.memo" />
        </div>

        <div class="dialog-foot">
          <button class="foot-close" @click="pc = null">閉じる</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 1800; /* 上部バー(1010)より上、入力のポップアップ(1900)より下 */
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.detail {
  width: 100%;
  max-width: 440px;
  max-height: 90vh;
  overflow-y: auto;
  box-sizing: border-box;
  border: 2px solid #000;
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  box-shadow: 6px 6px 0 #000;
}

.detail-band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px 6px 14px;
  background: var(--color-accent, #ffd400);
  color: #000;
  border-bottom: 2px solid #000;
}

.band-label {
  font-size: 0.8rem;
  font-weight: bold;
  letter-spacing: 0.1em;
}

.close-btn {
  display: flex;
  border: none;
  background: none;
  color: #000;
  padding: 2px;
  cursor: pointer;
}

.detail-head {
  display: flex;
  gap: 14px;
  align-items: flex-end;
  padding: 16px 16px 12px;
}

.detail-image {
  flex: 0 0 120px;
  border: 2px solid #000;
}

.detail-names {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.detail-rank {
  font-size: 0.75rem;
  opacity: 0.7;
  word-break: break-word;
}

.lost-tag {
  margin-left: 8px;
  padding: 0 6px;
  font-size: 0.68rem;
  font-weight: bold;
  background: #666;
  color: #fff;
  vertical-align: middle;
  letter-spacing: 0.05em;
}

.detail-name {
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.3;
  word-break: break-word;
}

.detail-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin: 0 16px 16px;
  border-top: 1px solid var(--color-text, #000);
  border-bottom: 1px solid var(--color-text, #000);
}

.meta-item {
  padding: 8px 0;
  text-align: center;
}

.meta-item + .meta-item {
  border-left: 1px solid var(--color-text, #000);
}

.meta-item dt {
  font-size: 0.65rem;
  opacity: 0.6;
}

.meta-item dd {
  margin: 2px 0 0;
  font-size: 0.85rem;
  font-weight: bold;
}

.detail-office {
  display: flex;
  gap: 10px;
  align-items: baseline;
  margin: -6px 16px 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--color-text, #000);
}

.office-label {
  flex-shrink: 0;
  font-size: 0.65rem;
  opacity: 0.6;
}

.office-text {
  font-size: 0.85rem;
  font-weight: bold;
  white-space: pre-line;
  word-break: break-word;
}

.role {
  display: block;
}

.detail-items-label {
  margin: 0 0 4px;
  font-size: 0.75rem;
  font-weight: bold;
}

.detail-memo {
  padding: 0 16px 18px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.15s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.detail-stats {
  margin: 0 16px 12px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 1px solid var(--color-text, #000);
  padding: 3px 2px;
}

.stat-key {
  font-size: 0.62rem;
  font-weight: bold;
  opacity: 0.7;
}

.stat-val {
  font-size: 0.9rem;
  font-weight: bold;
}

.stat-derived {
  margin: 6px 0 0;
  font-size: 0.75rem;
  opacity: 0.75;
}

/* ---------- スマホ: 下から出すシートにして、閉じるボタンを親指の届く下端に置く ---------- */
.dialog-foot {
  display: none;
}

@media (max-width: 600px) {
  .overlay {
    align-items: flex-end;
    padding: 0;
  }

  .detail {
    max-width: none;
    max-height: 90dvh;
    border-width: 2px 0 0;
    box-shadow: none;
  }

  /* 上の角の×は押しにくいので出さない */
  .close-btn {
    display: none;
  }

  .dialog-foot {
    display: block;
    position: sticky;
    bottom: 0;
    padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
    background: var(--color-bg, #fff);
    border-top: 2px solid #000;
  }

  .foot-close {
    width: 100%;
    min-height: 48px;
    border: 1px solid var(--color-text, #000);
    background: var(--color-bg, #fff);
    color: var(--color-text, #000);
    font-size: 0.95rem;
    font-weight: bold;
    cursor: pointer;
  }
}
</style>
