// アコーディオンを開いたとき、上の項目が閉じて開いた見出しが画面の上に流れてしまったら、見出しが見える位置まで戻す
// (開閉のアニメーション 0.3 秒のあとで確かめる。左上のメニューボタンに隠れない余白を取る)
const TOP_MARGIN = 72

export function keepInView(el: HTMLElement | null | undefined) {
  if (!el || typeof window === 'undefined') return
  window.setTimeout(() => {
    const top = el.getBoundingClientRect().top
    if (top < TOP_MARGIN) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      window.scrollBy({ top: top - TOP_MARGIN, behavior: reduce ? 'auto' : 'smooth' })
    }
  }, 320)
}
