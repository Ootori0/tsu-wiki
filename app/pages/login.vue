<script setup>
// ログイン済みなら、戻る先(なければ表紙)へそのまま進む
definePageMeta({
  title: 'ログイン',
  middleware: async (to) => {
    const user = await useAuth().loadUserForRoute()
    if (user) return navigateTo(safeRedirect(to.query.redirect))
  },
})

const route = useRoute()
const { fetchUser } = useAuth()
// ログインが必要なページから来たとき(ログイン後にそのページへ戻る)
const redirectTo = computed(() => safeRedirect(route.query.redirect))
const fromProtected = computed(() => redirectTo.value !== '/')

const name = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

const login = async () => {
  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { name: name.value, password: password.value },
    })
    await fetchUser()
    // 閲覧権限で中身が変わる一覧や前のユーザーのPCなど、読み込み済みのデータを捨てる
    clearNuxtData()
    await navigateTo(redirectTo.value)
  } catch (e) {
    // 失敗が続いたときの待ち時間などはサーバーの文言を出す
    const status = e?.statusCode ?? e?.response?.status
    error.value = status === 401 || status === 400
      ? 'IDまたはパスワードが違います'
      : status === 429
        ? (e?.data?.statusMessage ?? 'しばらく待ってから再度お試しください')
        : 'ログインできませんでした。通信状況を確かめて、もう一度お試しください'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="login-box">
      <h1 class="login-title">ログイン</h1>
      <p v-if="fromProtected" class="login-note">このページを見るにはログインが必要です。ログインすると元のページに戻ります。</p>

      <form class="login-form" @submit.prevent="login">
        <label class="login-label" for="login-name">ID</label>
        <input id="login-name" v-model="name" type="text" class="login-input" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" />

        <label class="login-label" for="login-password">パスワード</label>
        <PasswordInput id="login-password" v-model="password" class="login-input" autocomplete="current-password" enterkeyhint="go" />

        <p v-if="error" class="login-error" role="alert">{{ error }}</p>

        <button type="submit" class="login-btn" :disabled="loading || !name.trim() || !password">
          {{ loading ? 'ログイン中...' : 'ログイン' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.page {
  max-width: 480px;
  margin: 0 auto;
  min-height: 100vh;
  padding: 72px 16px 48px;
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.login-box {
  width: 100%;
  border: 2px solid var(--color-text, #000);
  border-left: 6px solid var(--color-accent, #ffd400);
  background: var(--color-bg, #fff);
  padding: 24px 20px;
  box-sizing: border-box;
}

.login-title {
  font-size: 1.3rem;
  margin: 0 0 20px;
  color: var(--color-text, #000);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.login-label {
  font-size: 0.8rem;
  font-weight: bold;
  color: var(--color-text, #000);
  margin-top: 8px;
}

.login-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--color-text, #000);
  padding: 10px;
  font-size: 16px;
  color: var(--color-text, #000);
  background: var(--color-bg, #fff);
}

.login-note {
  font-size: 0.8rem;
  margin: -8px 0 12px;
  color: var(--color-text, #000);
  opacity: 0.75;
}

.login-error {
  color: #c00;
  font-size: 0.85rem;
  margin: 8px 0 0;
}

.login-btn {
  margin-top: 16px;
  border: 1px solid var(--color-text, #000);
  background: var(--color-accent, #ffd400);
  color: var(--color-text, #000);
  padding: 12px;
  font-size: 1rem;
  font-weight: bold;
  cursor: pointer;
}

.login-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>