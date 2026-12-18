<script setup>
import { onMounted } from 'vue'
import StatusBar from './components/StatusBar.vue'
import DesktopStage from './components/DesktopStage.vue'
import DockBar from './components/DockBar.vue'
import LaunchpadOverlay from './components/LaunchpadOverlay.vue'
import { useApps } from './composables/useApps.js'
import { useClock } from './composables/useClock.js'
import { useDesktop } from './composables/useDesktop.js'
import { useTitleFace } from './composables/useTitleFace.js'

useTitleFace()

const { apps } = useApps()
const { time, date } = useClock()
const {
  pool,
  activeId,
  activeApp,
  aliveIds,
  runningCount,
  launchpadOpen,
  openApp,
  closeApp,
  closeAll,
  resetDesktop,
  refreshApp,
  markLoaded,
  markError,
  openInNewTab,
  toggleLaunchpad,
  closeLaunchpad,
  restoreLast
} = useDesktop(apps)

onMounted(restoreLast)
</script>

<template>
  <StatusBar
    :active-app="activeApp"
    :time="time"
    :date="date"
    :running-count="runningCount"
    @toggle-launchpad="toggleLaunchpad"
    @close-all="closeAll"
    @reset-desktop="resetDesktop"
  />

  <DesktopStage
    :active-app="activeApp"
    :pool="pool"
    :time="time"
    @iframe-load="markLoaded"
    @iframe-error="markError"
    @retry="refreshApp"
  />

  <DockBar
    :apps="apps"
    :active-id="activeId"
    :alive-ids="aliveIds"
    :launchpad-open="launchpadOpen"
    @select="openApp"
    @refresh="refreshApp"
    @close="closeApp"
    @open-new-tab="openInNewTab"
    @toggle-launchpad="toggleLaunchpad"
  />

  <LaunchpadOverlay
    :open="launchpadOpen"
    :apps="apps"
    :alive-ids="aliveIds"
    :active-id="activeId"
    @select="openApp"
    @close="closeLaunchpad"
  />
</template>
