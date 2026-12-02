// ポップアップの共通の振る舞い
// ・開いている間は後ろのページをスクロールさせない(重ねて開いても、全部閉じるまで止めておく)
// ・Esc キーで閉じる(一番上に開いているものだけ)
// ・ブラウザやスマホの「戻る」でページを離れず、ポップアップを閉じる
// ・開いたときは中の最初の入力欄へ(マウスの端末だけ。スマホはキーボードが急に出ないようにする)、閉じたら元のボタンへフォーカスを戻す
type Entry = { id: symbol; close: () => void }
const stack: Entry[] = []
let guardInstalled = false

export function useDialogBehavior(
  isOpen: Ref<boolean>,
  // focus: 開いたときにフォーカスする要素(セレクタ)。指定すると端末を問わずフォーカスする(ボタンならキーボードは出ない)
  options: { onClose: () => void; root?: Ref<HTMLElement | null>; autofocus?: boolean; focus?: () => string }
) {
  // サーバー描画では何もしない(ブラウザの中だけの振る舞い)
  if (import.meta.server) return

  const id = Symbol('dialog')
  let lastFocused: HTMLElement | null = null

  // 「戻る」: 開いている間はページを移らず、一番上のポップアップを閉じる(ポップアップの中にページを移るリンクはない)
  if (!guardInstalled) {
    guardInstalled = true
    useRouter().beforeEach(() => {
      const top = stack[stack.length - 1]
      if (!top) return true
      top.close()
      return false
    })
  }

  const onKeydown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || stack[stack.length - 1]?.id !== id) return
    e.preventDefault()
    options.onClose()
  }

  const lock = () => {
    if (stack.some((e) => e.id === id)) return
    stack.push({ id, close: options.onClose })
    if (stack.length === 1) document.documentElement.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeydown)
    lastFocused = document.activeElement as HTMLElement | null
    if (options.focus) {
      nextTick(() => options.root?.value?.querySelector<HTMLElement>(options.focus!())?.focus({ preventScroll: true }))
    } else if (options.autofocus !== false && window.matchMedia?.('(pointer: fine)').matches) {
      nextTick(() => {
        const el = options.root?.value?.querySelector<HTMLElement>(
          'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])'
        )
        el?.focus({ preventScroll: true })
      })
    }
  }

  const unlock = () => {
    const i = stack.findIndex((e) => e.id === id)
    if (i === -1) return
    stack.splice(i, 1)
    if (stack.length === 0) document.documentElement.style.overflow = ''
    document.removeEventListener('keydown', onKeydown)
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus({ preventScroll: true })
    lastFocused = null
  }

  watch(isOpen, (v) => (v ? lock() : unlock()))
  onMounted(() => {
    if (isOpen.value) lock()
  })
  onBeforeUnmount(unlock)
}
