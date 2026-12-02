<script setup>
const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    default: '確認',
  },
  // false の場合は削除以外の確認用(黄色ボタン)
  danger: {
    type: Boolean,
    default: true,
  },
  confirmLabel: {
    type: String,
    default: '削除する',
  },
  cancelLabel: {
    type: String,
    default: 'キャンセル',
  },
  message: {
    type: String,
    default: 'この操作を実行しますか?',
  },
})

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel'])

const onCancel = () => {
  emit('update:modelValue', false)
  emit('cancel')
}

const onConfirm = () => {
  emit('update:modelValue', false)
  emit('confirm')
}

// Esc・戻るでキャンセル。開いたら、削除の確認ではキャンセルに、それ以外は実行ボタンにフォーカスする
const boxEl = ref(null)
useDialogBehavior(toRef(props, 'modelValue'), {
  onClose: onCancel,
  root: boxEl,
  focus: () => (props.danger ? '.confirm-cancel' : '.confirm-delete'),
})
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="confirm-overlay" @click.self="onCancel">
      <div ref="boxEl" class="confirm-box" role="alertdialog" aria-modal="true" :aria-label="title">
        <div class="confirm-icon">!</div>
        <h2 class="confirm-title">{{ title }}</h2>
        <p class="confirm-message">{{ message }}</p>

        <div class="confirm-actions">
          <button class="confirm-cancel" @click="onCancel">{{ cancelLabel }}</button>
          <button class="confirm-delete" :class="{ safe: !danger }" @click="onConfirm">{{ confirmLabel }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 16px;
  box-sizing: border-box;
  animation: fadeIn 0.2s ease;
}

.confirm-box {
  width: 100%;
  max-width: 320px;
  box-sizing: border-box; /* ← 追加:paddingを幅に含める */
  background: var(--color-bg, #fff);
  border: 2px solid var(--color-text, #000);
  box-shadow: 4px 4px 0 var(--color-text, #000);
  padding: 24px 20px 20px;
  text-align: center;
  animation: popIn 0.2s ease;
}

.confirm-icon {
  width: 40px;
  height: 40px;
  margin: 0 auto 12px;
  border: 2px solid #c00;
  border-radius: 50%;
  color: #c00;
  font-size: 1.3rem;
  font-weight: bold;
  display: flex;
  align-items: center;
  justify-content: center;
}

.confirm-title {
  margin: 0 0 10px;
  font-size: 1.1rem;
  color: var(--color-text, #000);
}

.confirm-message {
  white-space: pre-line;
  margin: 0 0 20px;
  font-size: 0.9rem;
  line-height: 1.6;
  color: var(--color-text, #000);
}

.confirm-actions {
  display: flex;
  gap: 10px;
}

.confirm-cancel,
.confirm-delete {
  flex: 1;
  min-height: 44px;
  padding: 10px;
  font-size: 0.9rem;
  cursor: pointer;
  border: 1px solid var(--color-text, #000);
}

.confirm-cancel {
  background: var(--color-bg, #fff);
  color: var(--color-text, #000);
}

.confirm-delete {
  background: #c00;
  color: #fff;
  border-color: #c00;
}

.confirm-delete:active {
  background: #900;
}

.confirm-delete.safe {
  background: var(--color-accent, #ffd400);
  color: #000;
  border-color: #000;
  font-weight: bold;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes popIn {
  from { transform: scale(0.9); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
</style>