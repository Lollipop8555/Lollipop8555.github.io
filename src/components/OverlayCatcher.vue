<script setup>
/**
 * 浮层打开时覆盖窗口与 iframe 的透明拦截层。
 *
 * iframe 内的点击不会冒泡到门户文档，因此需要在弹出气泡/菜单时
 * 先用一层透明遮罩接住外部点击；回调由父组件决定如何关闭浮层。
 */
defineProps({
  active: { type: Boolean, default: false }
})

const emit = defineEmits(['dismiss'])
</script>

<template>
  <Teleport to="body">
    <div
      v-if="active"
      class="overlay-catcher"
      aria-hidden="true"
      @pointerdown.prevent="emit('dismiss')"
      @click.prevent
    />
  </Teleport>
</template>

<style scoped>
.overlay-catcher {
  position: fixed;
  inset: 0;
  z-index: var(--z-backdrop);
  background: transparent;
  touch-action: none;
  cursor: default;
}
</style>

