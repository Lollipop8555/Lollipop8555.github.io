<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  app: { type: Object, required: true },
  size: { type: [Number, String], default: 56 }
})

const iconOk = ref(true)

watch(
  () => props.app.icon,
  () => {
    iconOk.value = true
  }
)

const showIcon = computed(() => Boolean(props.app.icon) && iconOk.value)
const initial = computed(() => Array.from(props.app.name || '?')[0] || '?')
const iconStyle = computed(() => ({
  '--icon-size': typeof props.size === 'number' ? `${props.size}px` : props.size
}))
</script>

<template>
  <span class="app-icon" :style="iconStyle">
    <img
      v-if="showIcon"
      class="app-icon__img"
      :src="app.icon"
      alt=""
      draggable="false"
      decoding="async"
      @error="iconOk = false"
    />
    <span v-else-if="app.emoji" class="app-icon__emoji" aria-hidden="true">{{ app.emoji }}</span>
    <span v-else class="app-icon__initial" aria-hidden="true">{{ initial }}</span>
  </span>
</template>

<style scoped>
.app-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: var(--icon-size);
  height: var(--icon-size);
  overflow: hidden;
  border-radius: 24%;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.42), rgba(255, 255, 255, 0.12));
  box-shadow:
    0 3px 6px -2px rgba(0, 0, 0, 0.35),
    0 1px 2px rgba(0, 0, 0, 0.2),
    inset 0 0 0 1px rgba(255, 255, 255, 0.18);
}

.app-icon__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  pointer-events: none;
}

.app-icon__emoji {
  font-size: calc(var(--icon-size) * 0.52);
  line-height: 1;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.25));
}

.app-icon__initial {
  font-family: var(--font-brand);
  font-size: calc(var(--icon-size) * 0.42);
  font-weight: 800;
  line-height: 1;
  color: var(--text-primary);
}
</style>

