<script setup>
import { computed, ref } from 'vue'
import { useFace } from '../composables/useFace.js'
import { useGaze } from '../composables/useGaze.js'

const props = defineProps({
  size: { type: [Number, String], default: 16 }
})

const { face, enter, leave, cheer, pressStart } = useFace()
const candy = computed(() => face.value.eyes === 'oo')

const faceEl = ref(null)
useGaze(faceEl)

const style = computed(() => ({
  '--face-size': typeof props.size === 'number' ? `${props.size}px` : props.size
}))
</script>

<template>
  <span
    class="lollipop-face"
    :style="style"
    @mouseenter="enter"
    @mouseleave="leave"
    @click="cheer"
    @pointerdown="pressStart"
  >
    <span
      ref="faceEl"
      class="face"
      :class="{ 'face--candy': candy }"
      :data-mood="face.mood"
    >
      <span class="face__cell face__cell--bracket">{{ face.open }}</span>
      <span class="face__cell face__cell--eye">
        <span class="face__o">{{ face.left }}</span>
        <span v-if="candy" class="face__candy" />
      </span>
      <span class="face__cell face__cell--eye">
        <span class="face__o">{{ face.right }}</span>
        <span v-if="candy" class="face__candy" />
      </span>
      <span class="face__cell face__cell--bracket">{{ face.close }}</span>
      <span class="face__cell face__cell--wave">{{ face.handGlyph }}</span>
    </span>
  </span>
</template>

<style scoped>
.lollipop-face {
  display: inline-grid;
  place-items: center;
  line-height: 1;
  user-select: none;
}

.face {
  display: grid;
  grid-auto-flow: column;
  grid-template-columns: 1ch 1.4ch 1.4ch 1ch 1ch;
  place-items: center;
  font-family: var(--font-mono);
  font-size: var(--face-size, 16px);
  line-height: 1;
  letter-spacing: 0;
  font-variant-ligatures: none;
  color: var(--text-primary);
}

.face__cell {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 1em;
}

.face__cell--eye {
  transform: translate3d(var(--gaze-x, 0px), var(--gaze-y, 0px), 0);
}

.face__cell--bracket {
  color: var(--text-secondary);
  transition: color var(--dur-fast) var(--ease-out);
}

.lollipop-face:hover .face__cell--bracket {
  color: var(--text-primary);
}

.face__o {
  display: block;
  opacity: 1;
  transform: scale(1);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-base) var(--ease-spring);
}

.lollipop-face:hover .face--candy .face__o {
  opacity: 0;
  transform: scale(0.4);
}

.face__candy {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0.72em;
  height: 0.72em;
  margin: -0.36em 0 0 -0.36em;
  border-radius: 50%;
  background: var(--accent-gradient);
  box-shadow: 0 0 0.7em -0.12em rgba(244, 114, 182, 0.55);
  opacity: 0;
  transform: scale(0.35) rotate(-30deg);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-base) var(--ease-spring);
}

.face__candy::after {
  content: "";
  position: absolute;
  top: 0.13em;
  left: 0.16em;
  width: 0.29em;
  height: 0.17em;
  border-radius: 50%;
  background: #fff;
  opacity: 0.6;
  transform: rotate(-18deg);
}

.lollipop-face:hover .face__candy {
  opacity: 1;
  transform: scale(1) rotate(0deg);
}

.face__cell--wave {
  transform-origin: 50% 85%;
}

.lollipop-face:hover .face__cell--wave {
  animation: face-wave 900ms var(--ease-in-out) 1;
}

@keyframes face-wave {
  0%,
  100% {
    transform: rotate(0deg) translateY(0);
  }
  30% {
    transform: rotate(14deg) translateY(-1px);
  }
  65% {
    transform: rotate(-8deg) translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .lollipop-face:hover .face__cell--wave {
    animation: none;
  }

  .face__o,
  .face__candy,
  .face__cell--bracket {
    transition: none;
  }
}
</style>

