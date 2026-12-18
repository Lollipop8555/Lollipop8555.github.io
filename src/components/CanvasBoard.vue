<script setup>
import { computed, ref } from 'vue'
import NotebookPaper from './NotebookPaper.vue'
import AppBadge from './AppBadge.vue'
import { useApps } from '../composables/useApps.js'
import { useCanvasViewport } from '../composables/useCanvasViewport.js'
import { useAppLayout } from '../composables/useAppLayout.js'
import { useCanvasGestures } from '../composables/useCanvasGestures.js'

const { apps } = useApps()

const stageRef = ref(null)

const {
  scale,
  panX,
  panY,
  worldStyle,
  screenToWorld,
  zoomAt,
  setPan,
  fitBounds
} = useCanvasViewport()

const {
  positions,
  zIndexMap,
  contentBounds,
  initialize,
  reset,
  touchApp,
  moveApp,
  commitPositions,
  getPosition
} = useAppLayout()

const { mode, activeBadgeId, onPointerDown, onStageClick } = useCanvasGestures({
    stageRef,
    scale,
    panX,
    panY,
    screenToWorld,
    zoomAt,
    setPan,
    moveApp,
    touchApp,
    commitPositions,
    getPosition
  })

const stageClass = computed(() => ({
  'stage--panning': mode.value === 'pan',
  'stage--dragging': mode.value === 'badge'
}))

function currentViewport() {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900 }
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight
  }
}

function fitAll() {
  fitBounds(contentBounds.value)
}

/**
 * 清除本地布局，按当前视口重新生成居中网格，并把视口切回概览状态。
 */
function resetLayout() {
  reset(apps.value, currentViewport())
  fitAll()
}

// 在首帧渲染前完成布局初始化与概览适配，避免徽章先堆在原点再跳开。
if (typeof window !== 'undefined') {
  initialize(apps.value, currentViewport())
  fitAll()
}

defineExpose({ resetLayout, fitAll })
</script>

<template>
  <main
    ref="stageRef"
    class="stage"
    :class="stageClass"
    @pointerdown="onPointerDown"
    @click.capture="onStageClick"
    @contextmenu.prevent
  >
    <NotebookPaper :scale="scale" :pan-x="panX" :pan-y="panY" />

    <div class="world" :style="worldStyle">
      <AppBadge
        v-for="app in apps"
        :key="app.id"
        :app="app"
        :position="positions[app.id]"
        :z-index="zIndexMap.get(app.id) || 1"
        :dragging="activeBadgeId === app.id"
      />
    </div>

    <p v-if="!apps.length" class="stage__empty">暂无内容</p>
  </main>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  z-index: var(--z-content);
  overflow: hidden;
  background: var(--paper-base);
  touch-action: none;
  overscroll-behavior: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: grab;
}

.stage--panning,
.stage--dragging {
  cursor: grabbing;
}

.stage--dragging :deep(.badge) {
  cursor: grabbing;
}

/* 世界原点固定在视口中心，平移与缩放只需更新这一层。 */
.world {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 2;
  width: 0;
  height: 0;
  transform-origin: 0 0;
  will-change: transform;
}

.stage__empty {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 3;
  font-size: 0.92rem;
  color: var(--text-tertiary);
  transform: translate(-50%, -50%);
  pointer-events: none;
}
</style>

