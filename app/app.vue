<script setup>
// ブラウザのタブ・履歴の題名を「ページ名 - tsu-wiki」にする(ページは definePageMeta の title で名前を付ける)
const route = useRoute()
useHead({
  title: computed(() => route.meta.title ?? ''),
  titleTemplate: (t) => (t ? `${t} - tsu-wiki` : 'tsu-wiki'),
})
</script>

<template>
  <v-app>
    <AppLoading />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </v-app>
</template>


<style>
html, body {
  overflow-x: hidden;
  box-sizing: border-box;
}

*, *::before, *::after {
  box-sizing: inherit;
}
</style>