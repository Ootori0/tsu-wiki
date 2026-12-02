// 保存していない変更があるときは、ページを離れる前(リンク・戻る・タブを閉じる・再読み込み)に確かめる
export function useUnsavedGuard(hasUnsaved: () => boolean, message = '保存していない変更があります。保存せずに移動しますか?') {
  onBeforeRouteLeave(() => {
    if (hasUnsaved() && !confirm(message)) return false
  })
  const warn = (e: BeforeUnloadEvent) => {
    if (hasUnsaved()) e.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', warn))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', warn))
}
