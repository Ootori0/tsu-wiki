<script setup>
// 長いページを下まで読んだあと、すぐ上へ戻れるボタン(画面2枚分ほど下へ進んだら右下に出す)
const visible = ref(false)
const onScroll = () => {
  visible.value = window.scrollY > window.innerHeight * 1.5
}
onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

const toTop = () => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}
</script>

<template>
  <Transition name="to-top">
    <button v-if="visible" type="button" class="to-top" aria-label="ページの先頭へ戻る" title="ページの先頭へ" @click="toTop">
      <v-icon icon="mdi-arrow-up" size="22" />
    </button>
  </Transition>
</template>

<style scoped>
.to-top {
  position: fixed;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  z-index: 900;
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border: 1px solid var(--color-text);
  background: var(--color-bg);
  color: var(--color-text);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
}

.to-top:hover {
  background: var(--color-accent-soft);
}

.to-top-enter-active,
.to-top-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.to-top-enter-from,
.to-top-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
