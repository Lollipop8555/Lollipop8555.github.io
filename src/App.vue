<script setup>
import { ref } from 'vue'
import CornerControls from './components/CornerControls.vue'
import CanvasBoard from './components/CanvasBoard.vue'
import { useTitleFace } from './composables/useTitleFace.js'

// 标签页标题在品牌名与颜文字之间轮播
useTitleFace()

const boardRef = ref(null)

function handleFitView() {
  boardRef.value?.fitAll()
}

function handleResetLayout() {
  boardRef.value?.resetLayout()
}
</script>

<template>
  <CanvasBoard ref="boardRef" />
  <CornerControls @fit-view="handleFitView" @reset-layout="handleResetLayout" />
</template>
