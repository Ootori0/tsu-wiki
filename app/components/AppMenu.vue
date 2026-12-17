<script setup>
const { user, ensureUser, logout } = useAuth()
const { openMoneyDialog } = useMoneyDialog()

const openMoney = () => {
  if (!wide.value) drawer.value = false
  openMoneyDialog()
}

onMounted(() => {
  ensureUser()
})

const drawer = ref(false)
const route = useRoute()

// 広い画面(PC)ではメニューを左に出したままにする(ロゴのボタンで隠すこともできる)
const WIDE_QUERY = '(min-width: 1200px)'
const wide = ref(false)
// 読み込み直後は、出したままのメニューが横から滑り込まないよう動きを止める
const ready = ref(false)

// 開いたメニューの幅: 画面の85%(広い画面では400pxまで)。出したままのときは細めにする
const drawerWidth = ref(300)
const updateDrawerWidth = () => {
  drawerWidth.value = wide.value ? 272 : Math.round(Math.min(window.innerWidth * 0.85, 400))
}
let mql = null
const onWideChange = () => {
  wide.value = mql.matches
  drawer.value = wide.value
  updateDrawerWidth()
}

// 下へスクロールしたら上部バーに区切り線とページ名を出す(どこを見ているか見失わないように)
const scrolled = ref(false)
const onScroll = () => {
  scrolled.value = window.scrollY > 48
}

onMounted(() => {
  mql = window.matchMedia(WIDE_QUERY)
  onWideChange()
  mql.addEventListener('change', onWideChange)
  window.addEventListener('resize', updateDrawerWidth)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ready.value = true
    document.documentElement.classList.add('menu-ready')
  }))
})
onBeforeUnmount(() => {
  mql?.removeEventListener('change', onWideChange)
  window.removeEventListener('resize', updateDrawerWidth)
  window.removeEventListener('scroll', onScroll)
})

// 項目を押したら閉じる(出したままの広い画面では閉じない)
const onNavigate = () => {
  if (!wide.value) drawer.value = false
}

// 上部バーに出すページ名(表紙は出さない)
const pageTitle = computed(() => route.meta.title ?? '')

// みんなで見るページと、自分・運営用のページを分けて並べる
const groups = computed(() => [
  {
    label: '',
    links: [
      { to: '/', label: '表紙', icon: 'mdi-home-outline' },
      { to: '/pc', label: 'PC', icon: 'mdi-account-outline' },
      { to: '/magic', label: '魔法', icon: 'mdi-magic-staff' },
      { to: '/shop', label: '魔法店/武器屋', icon: 'mdi-store-outline' },
      { to: '/casino', label: 'カジノ[アーリア]', icon: 'mdi-cards-playing-outline' },
      { to: '/setting', label: '背景設定集', icon: 'mdi-book-open-page-variant-outline' },
      { to: '/faq', label: 'よくある質問,裁定', icon: 'mdi-help-circle-outline' },
    ],
  },
  {
    label: 'あなた',
    links: [
      ...(user.value ? [{ to: '/mypage', label: 'マイページ', icon: 'mdi-account-circle-outline' }] : []),
      ...(user.value?.permissions?.includes('KP') ? [{ to: '/kp', label: 'KP画面', icon: 'mdi-dice-multiple-outline' }] : []),
      ...(user.value?.permissions?.some((p) => p === '魔陵' || p === 'admin') ? [{ to: '/maryo', label: '魔陵', icon: 'mdi-storefront-edit-outline' }] : []),
      ...(user.value?.permissions?.includes('admin') ? [{ to: '/admin', label: '管理者画面', icon: 'mdi-shield-crown-outline' }] : []),
    ],
  },
].filter((g) => g.links.length))

// 今いるページ(PCの級別表示などの下の階層も、親のページとして示す)
const isCurrent = (to) => (to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`) || (to === '/pc' && route.path === '/pc-tier'))

const handleLogout = async () => {
  if (!wide.value) drawer.value = false
  await logout()
}
</script>

<template>
  <div>
    <div class="top-bar" :class="{ 'drawer-open': drawer, scrolled, wide }">
      <!-- ハンバーガーボタン -->
      <button
        type="button"
        class="hamburger-box"
        :aria-label="drawer ? (wide ? 'メニューを隠す' : 'メニューを閉じる') : 'メニューを開く'"
        :aria-expanded="drawer"
        :class="{ active: drawer && !wide }"
        @click="drawer = !drawer"
      >
        <svg viewBox="0 0 100 100" class="hamburger-svg">
          <rect x="20" y="20" width="60" height="60" class="fill-bg" />

          <g class="frame-group" :class="{ active: drawer && !wide }">
            <line x1="42" y1="20" x2="100" y2="20" class="frame-line ln-tr-h" />
            <line x1="80" y1="0" x2="80" y2="58" class="frame-line ln-tr-v" />
            <line x1="0" y1="80" x2="58" y2="80" class="frame-line ln-bl-h" />
            <line x1="20" y1="42" x2="20" y2="100" class="frame-line ln-bl-v" />
          </g>

          <g class="hamburger-lines" :class="{ active: drawer && !wide }">
            <line x1="30" y1="38" x2="70" y2="38" class="ham-line line-1" />
            <line x1="30" y1="50" x2="70" y2="50" class="ham-line line-2" />
            <line x1="30" y1="62" x2="70" y2="62" class="ham-line line-3" />
          </g>
        </svg>
      </button>

      <!-- スクロールして見出しが隠れたら、今いるページの名前を出す -->
      <Transition name="bar-title">
        <span v-if="scrolled && pageTitle && !(drawer && !wide)" class="bar-title" aria-hidden="true">{{ pageTitle }}</span>
      </Transition>

      <!-- メニューを開いたとき、メニューの枠外の右上に出す -->
      <Transition name="money-btn">
        <button v-if="user && drawer" class="drawer-money-btn" @click="openMoney">
          <v-icon icon="mdi-cash" size="18" />所持金
        </button>
      </Transition>
    </div>

    <!-- スライドメニュー -->
    <v-navigation-drawer
      v-model="drawer"
      :temporary="!wide"
      :permanent="wide"
      :width="drawerWidth"
      class="drawer-menu"
      :class="{ 'no-anim': !ready, wide }"
    >
      <!-- ログイン状態表示エリア(ドロワー上部) -->
      <div class="drawer-account-area">
        <template v-if="user">
          <div class="drawer-user-info">
            <v-icon color="theme-color">mdi-account-circle</v-icon>
            <span class="drawer-user-name">{{ user.name }}</span>
          </div>
          <button class="drawer-logout-btn" @click="handleLogout">ログアウト</button>
        </template>
        <template v-else>
          <NuxtLink to="/login" class="drawer-login-btn" @click="onNavigate">
            ログイン
          </NuxtLink>
        </template>
      </div>

      <nav aria-label="メニュー" class="drawer-nav">
        <div v-for="g in groups" :key="g.label" class="nav-group">
          <p v-if="g.label" class="nav-group-label">{{ g.label }}</p>
          <NuxtLink
            v-for="link in g.links"
            :key="link.to"
            :to="link.to"
            class="nav-item"
            :class="{ current: isCurrent(link.to) }"
            :aria-current="isCurrent(link.to) ? 'page' : undefined"
            @click="onNavigate"
          >
            <v-icon :icon="link.icon" size="22" class="nav-icon" />
            <span class="nav-label">{{ link.label }}</span>
          </NuxtLink>
        </div>
      </nav>
    </v-navigation-drawer>
  </div>
</template>

<style scoped>
.top-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 1010;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 64px;
  padding: 6px 8px;
  /* スクロールしてもロゴの下に本文が透けて重ならないよう、ページと同じ色の帯にする */
  background: color-mix(in srgb, var(--color-page) 92%, transparent);
  -webkit-backdrop-filter: blur(8px);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid transparent;
  transition: border-color var(--transition), background-color var(--transition);
}

/* 出したままのメニュー(広い画面)の上は、メニューと同じ白にしてつなげる */
.top-bar.wide.drawer-open {
  background: linear-gradient(to right, var(--color-bg) 272px, color-mix(in srgb, var(--color-page) 92%, transparent) 272px);
}

/* スクロールしたら帯の下に区切り線を出す */
.top-bar.scrolled {
  border-bottom-color: var(--color-line);
}

/* スマホでメニューを開いている間は、帯を透明にしてメニューと暗幕を見せる */
.top-bar.drawer-open:not(.wide) {
  background: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  border-bottom-color: transparent;
}

/* 帯自体はクリックを受けず、ボタンだけ押せるようにする(帯の下のページのボタンを塞がない。メニューを開いているときは下の暗幕が受ける) */
.top-bar.drawer-open:not(.wide) {
  pointer-events: none;
}

.bar-title {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 1rem;
  font-weight: bold;
}

.bar-title-enter-active,
.bar-title-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.bar-title-enter-from,
.bar-title-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

/* 出したままのメニュー(広い画面)は、ページ名をメニューの右から出す */
.top-bar.wide.drawer-open .bar-title {
  margin-left: calc(272px - 70px);
}

/* 読み込み直後は動かさない(メニューも、メニューの分だけ右へ寄る本文も) */
.drawer-menu.no-anim,
:global(html:not(.menu-ready) .v-main) {
  transition: none !important;
}

.hamburger-box {
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
  padding: 0;
  border: none;
  background: none;
  width: 52px;
  height: 52px;
  cursor: pointer;
  flex-shrink: 0;
}

.hamburger-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.fill-bg {
  fill: var(--color-accent, #ffd400);
}

.frame-line {
  stroke: var(--color-text, #000000);
  stroke-width: 4;
  stroke-linecap: square;
  transform-box: view-box;
  transition: transform 0.3s ease;
}

.frame-group {
  transform-box: view-box;
  transform-origin: 50px 50px;
  transform: rotate(0deg);
  transition: transform 0.3s ease;
}

.frame-group.active {
  transform: rotate(225deg);
}

.frame-group.active .ln-tr-h {
  transform: translate(-22px, 30px);
}

.frame-group.active .ln-tr-v {
  transform: translate(-30px, 20px);
}

.frame-group.active .ln-bl-h {
  transform: translate(22px, -30px);
}

.frame-group.active .ln-bl-v {
  transform: translate(30px, -20px);
}

.ham-line {
  stroke: var(--color-text, #000000);
  stroke-width: 5;
  stroke-linecap: round;
  opacity: 1;
  transition: opacity 0.15s ease;
}

.hamburger-lines.active .line-1 { opacity: 0; transition-delay: 0s; }
.hamburger-lines.active .line-2 { opacity: 0; transition-delay: 0.08s; }
.hamburger-lines.active .line-3 { opacity: 0; transition-delay: 0.16s; }

.hamburger-lines:not(.active) .line-1 { transition-delay: 0.16s; }
.hamburger-lines:not(.active) .line-2 { transition-delay: 0.08s; }
.hamburger-lines:not(.active) .line-3 { transition-delay: 0s; }

/* メニューの項目: 今いるページは黄色の面と左の線で示す */
.drawer-nav {
  padding: 0 10px 24px;
}

.nav-group + .nav-group {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-line);
}

.nav-group-label {
  margin: 4px 10px 6px;
  font-size: 0.72rem;
  font-weight: bold;
  letter-spacing: 0.08em;
  opacity: 0.55;
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 52px;
  padding: 0 14px;
  margin-bottom: 2px;
  color: var(--color-text);
  text-decoration: none;
  font-size: 1.02rem;
  font-weight: bold;
  line-height: 1.4;
  transition: background-color var(--transition);
}

.nav-item:hover {
  background: var(--color-accent-soft);
}

.nav-item:active {
  background: var(--color-accent-soft);
  transform: scale(0.99);
}

.nav-item.current {
  background: var(--color-accent-soft);
}

.nav-item.current::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 4px;
  background: var(--color-accent);
  box-shadow: 1px 0 0 var(--color-text);
}

.nav-icon {
  opacity: 0.85;
}

.nav-item.current .nav-icon {
  opacity: 1;
}

.nav-label {
  min-width: 0;
}

/* 出したままのメニューは、ページとの境目に線を引く(影は付けない) */
.drawer-menu.wide {
  border-right: 1px solid var(--color-line) !important;
  box-shadow: none !important;
}

/* ログイン状態表示エリア */
.drawer-account-area {
  padding: 72px 20px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.drawer-user-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-user-name {
  font-size: 1rem;
  font-weight: bold;
  color: var(--color-text, #000);
}

.drawer-money-btn {
  pointer-events: auto;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid #000;
  background: var(--color-accent, #ffd400);
  color: #000;
  padding: 6px 12px;
  font-size: 0.85rem;
  font-weight: bold;
  cursor: pointer;
  box-shadow: 2px 2px 0 #000;
}

.money-btn-enter-active {
  transition: transform 0.3s ease, opacity 0.3s ease;
}

.money-btn-leave-active {
  transition: transform 0.2s ease, opacity 0.2s ease;
}

/* 画面の右外からスライドして入る */
.money-btn-enter-from,
.money-btn-leave-to {
  transform: translateX(calc(100% + 16px));
  opacity: 0;
}

.drawer-logout-btn {
  border: 1px solid var(--color-text, #000);
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
  padding: 5px 12px;
  font-size: 0.8rem;
  cursor: pointer;
}

.drawer-login-btn {
  display: block;
  width: 100%;
  text-align: center;
  text-decoration: none;
  border: 1px solid var(--color-text, #000);
  background: var(--color-accent, #ffd400);
  color: var(--color-text, #000);
  padding: 8px;
  font-size: 0.9rem;
  font-weight: bold;
}
</style>