import { computed, ref } from 'vue'

// 通过 Vite alias 直接 import 根目录的 apps.json
// 加项目只改这一个文件，不需要碰任何代码
// @ts-ignore - vite alias
import rawApps from '@apps'
// 编译期插件产出：站点自己声明的图标（data URI 或已处理过的资源 URL）
// 抓不到图标的站点不会出现在这个对象里
// @ts-ignore - 虚拟模块
import resolvedIcons from 'virtual:app-icons'

/**
 * apps.json 的基础字段：
 *   name         必填  显示的名称
 *   url          必填  点击后打开的地址
 *   emoji        可选  站点取不到图标时的降级图标
 *   icon         可选  手工指定图标地址，覆盖构建期抓取结果
 *   iconMaskable 可选  覆盖图标的 maskable 判定
 *
 * 图标来源的优先级：
 *   1. apps.json 中手工指定的 icon
 *   2. 编译期从 Web App Manifest / 页面声明抓取的图标（virtual:app-icons）
 *   3. apps.json 里的 emoji
 *   4. 名称首字
 *
 * 新增应用通常只需要填写 name + url，图标与 maskable 判定由构建流程完成。
 */
function normalize(id, raw) {
  const resolved = resolvedIcons[id] || null
  const icon = raw.icon || resolved?.src || null
  const iconMaskable =
    raw.iconMaskable === undefined
      ? raw.icon
        ? true
        : Boolean(resolved?.maskable)
      : Boolean(raw.iconMaskable)

  if (import.meta.env.DEV && !icon && !raw.emoji) {
    console.warn(
      `[apps.json] "${id}" 未取到站点图标，且没有 emoji 字段，将回退为名称首字。`
    )
  }

  return {
    id,
    name: raw.name || id,
    url: raw.url,
    icon,
    iconMaskable,
    emoji: raw.emoji || null
  }
}

const apps = ref(
  Object.entries(rawApps)
    .map(([id, raw]) => normalize(id, raw))
    .filter((a) => Boolean(a.url))
)

export function useApps() {
  const count = computed(() => apps.value.length)
  return { apps, count }
}
