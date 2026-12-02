<script setup>
// パスワード欄: 右端の「表示」で入力した文字を確かめられる(スマホの打ち間違い対策)
// class・id・autocomplete などはそのまま input に渡す
defineOptions({ inheritAttrs: false })
const model = defineModel({ type: String, default: '' })
const visible = ref(false)
</script>

<template>
  <span class="password-input">
    <input v-model="model" v-bind="$attrs" :type="visible ? 'text' : 'password'" autocapitalize="off" autocorrect="off" spellcheck="false" />
    <button
      type="button"
      class="toggle"
      :aria-label="visible ? 'パスワードを隠す' : 'パスワードを表示'"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <v-icon :icon="visible ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" size="20" />
    </button>
  </span>
</template>

<style scoped>
.password-input {
  position: relative;
  display: block;
  width: 100%;
}

.password-input > input {
  width: 100%;
  padding-right: 48px !important;
}

.toggle {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  color: var(--color-text, #000);
  opacity: 0.6;
  cursor: pointer;
}

.toggle[aria-pressed='true'] {
  opacity: 1;
}
</style>
