// 魔陵(と admin)だけが入れるページ: 未ログインならログイン画面へ、権限がなければ表紙へ
export default defineNuxtRouteMiddleware(async (to) => {
  const user = await useAuth().loadUserForRoute()

  if (!user) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }
  if (!user.permissions?.some((p) => p === '魔陵' || p === 'admin')) {
    return navigateTo('/')
  }
})
