// ログインが必要なページ: 未ログインならログイン画面へ(ログイン後にこのページへ戻る)
export default defineNuxtRouteMiddleware(async (to) => {
  const user = await useAuth().loadUserForRoute()

  if (!user) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
})
