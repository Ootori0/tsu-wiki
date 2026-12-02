<script setup>
// ページが見つからないとき・エラーのときの画面(サイトの見た目に揃え、表紙と前のページへ戻れるようにする)
const props = defineProps({
  error: { type: Object, default: null },
})

const notFound = computed(() => props.error?.statusCode === 404)
useHead({ title: notFound.value ? 'ページが見つかりません - tsu-wiki' : 'エラー - tsu-wiki' })

const goHome = () => clearError({ redirect: '/' })
const goBack = () => {
  if (window.history.length > 1) {
    clearError()
    window.history.back()
  } else {
    goHome()
  }
}
</script>

<template>
  <v-app>
    <NuxtLayout>
      <div class="page">
        <div class="error-box">
          <p class="error-code">{{ error?.statusCode ?? 'Error' }}</p>
          <h1 class="error-title">{{ notFound ? 'ページが見つかりません' : 'エラーが起きました' }}</h1>
          <p class="error-text">
            {{ notFound ? 'アドレスが間違っているか、ページが削除された可能性があります。' : '時間をおいて、もう一度お試しください。' }}
          </p>
          <div class="error-actions">
            <button class="btn-main" @click="goHome">表紙へ</button>
            <button class="btn-sub" @click="goBack">前のページへ戻る</button>
          </div>
        </div>
      </div>
    </NuxtLayout>
  </v-app>
</template>

<style scoped>
.page {
  max-width: 480px;
  margin: 0 auto;
  padding: 72px 16px 48px;
  box-sizing: border-box;
}

.error-box {
  border: 2px solid var(--color-text, #000);
  border-left: 6px solid var(--color-accent, #ffd400);
  background: var(--color-bg, #fff);
  box-shadow: var(--shadow);
  padding: 24px 20px;
}

.error-code {
  margin: 0;
  font-size: 2.4rem;
  font-weight: bold;
  line-height: 1;
  letter-spacing: 0.05em;
}

.error-title {
  margin: 12px 0 8px;
  font-size: 1.2rem;
}

.error-text {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.7;
  opacity: 0.8;
}

.error-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 20px;
}

.btn-main,
.btn-sub {
  min-height: 48px;
  border: 1px solid var(--color-text, #000);
  font-size: 0.95rem;
  font-weight: bold;
  cursor: pointer;
}

.btn-main {
  background: var(--color-accent, #ffd400);
  color: #000;
}

.btn-sub {
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
}
</style>
