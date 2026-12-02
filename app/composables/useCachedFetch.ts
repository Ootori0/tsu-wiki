export function useCachedFetch(url, options = {}) {
  const nuxtApp = useNuxtApp()
  const result = useFetch(url, {
    ...options,
    getCachedData(key, _nuxtApp, ctx) {
      // refresh() 時はキャッシュを使わずDBから再取得する
      if (ctx?.cause === 'refresh:manual' || ctx?.cause === 'refresh:hook') return undefined
      return nuxtApp.payload.data[key] ?? nuxtApp.static.data[key]
    },
  })

  // 読み込みに失敗したら(通信が切れたなど)知らせて、その場で読み込み直せるようにする
  // (空の一覧を「まだありません」と見間違えないため。ログイン・権限の不足は各ページで扱う)
  if (import.meta.client) {
    const { show } = useToast()
    watch(
      result.error,
      (e) => {
        if (!e || e.statusCode === 401 || e.statusCode === 403) return
        show('読み込みに失敗しました。通信状況を確かめてください', 'error', { label: '読み込み直す', handler: () => result.refresh() }, { once: true })
      },
      { immediate: true }
    )
  }
  return result
}
