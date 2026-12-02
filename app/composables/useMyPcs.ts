// ログイン中ユーザーのPCと、店・カジノで選択中のPC
export const useMyPcs = async () => {
  const { user } = useAuth()
  const selectedPcId = useState('selected-pc-id', () => null)

  let currentPcs = () => []
  // 店・カジノで最後に選んだPCをこのブラウザに覚えておき、次に開いたときもそのPCにする
  // (表示のずれを防ぐため、復元は画面に出たあと・アプリを開いて最初の1回だけ)
  // onMounted は await より前に登録する(await のあとでは呼び出し元のコンポーネントが分からなくなるため)
  const restored = useState('selected-pc-restored', () => false)
  const storageKey = () => (user.value ? `selected-pc:${user.value.id}` : '')
  onMounted(() => {
    if (!restored.value && storageKey()) {
      restored.value = true
      try {
        const saved = Number(localStorage.getItem(storageKey()))
        if (saved && currentPcs().some((pc) => pc.id === saved)) selectedPcId.value = saved
      } catch {
        // 保存できない環境では覚えない
      }
    }
    watch(selectedPcId, (id) => {
      try {
        if (id && storageKey()) localStorage.setItem(storageKey(), String(id))
      } catch {
        // 同上
      }
    })
  })

  const { data: myPcs, refresh: refreshMyPcs } = await useCachedFetch('/api/pcs/mine', {
    key: 'my-pcs-list',
    immediate: !!user.value,
  })

  currentPcs = () => myPcs.value ?? []
  const selectedPc = computed(() =>
    (myPcs.value ?? []).find((pc) => pc.id === selectedPcId.value) ?? null
  )

  // 未選択なら先頭のPCを選ぶ
  watchEffect(() => {
    if (!selectedPc.value && myPcs.value?.length) {
      selectedPcId.value = myPcs.value[0].id
    }
  })

  return { user, myPcs, refreshMyPcs, selectedPcId, selectedPc }
}
