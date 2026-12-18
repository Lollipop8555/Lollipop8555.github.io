# 🍭 Lollipop Home

> 一个 macOS 风格的伪桌面应用入口：空桌面机器人、顶部状态栏、居中 island 窗口、底部 Dock 与启动台。

基于 **Vue 3 + Vite** 构建，无第三方 UI 库，支持 GitHub Pages 自动抓取图标、字体与 iframe 可嵌入判定。

![tech](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js)
![tech](https://img.shields.io/badge/Vite-6-646cff?logo=vite)
![tech](https://img.shields.io/badge/PWA-offline-5a0fc8?logo=pwa)
![tech](https://img.shields.io/badge/%E9%83%A8%E7%BD%B2-GitHub%20Pages-222?logo=github)

## ✨ 特色

- **🖥 伪桌面入口** —— 顶部状态栏、底部 Dock、居中圆角 island 窗口，整体贴近 macOS 视觉语言
- **🤖 空桌面机器人** —— 没有打开 App 时，中间展示大号 `(oo)y` 机器人与实时时间
- **🪟 iframe 窗口驻留** —— 单主窗口切换 App，最多保留最近 5 个 iframe，LRU 淘汰并显示 Dock 短横
- **🚀 启动台** —— macOS 风格居中大对话框，Grid 展示全部 App，不分页，超出滚动
- **🖱 Dock 交互** —— 横向滚动、按指针距离连续放大、运行短横、长按/右键菜单（新页面打开、刷新、退出）
- **🪶 性能优先** —— Dock 使用半透明 + 杂色贴图模拟毛玻璃，不使用高斯模糊；隐藏 iframe 跳过渲染
- **🔗 新页面打开** —— 状态栏 App 名称与箭头在新标签页打开，保留当前 iframe 状态
- **🧩 可嵌入检测** —— 构建期检查 `X-Frame-Options` / CSP，不可嵌入的 App 点击后直接当前页面跳转
- **💾 状态恢复** —— 记住上次打开的 App；刷新后只恢复该 App，不强行恢复全部驻留 iframe
- **📱 PWA 缓存** —— 门户外壳预缓存；同源 App 首次打开按需缓存，App 自身 SW 优先
- **🔤 构建期字体** —— 自动下载 Noto Serif SC 子集并打包、预缓存，运行时不请求 Google Fonts
- **🌗 双主题** —— 浅色纸面桌面与暗色霓虹桌面，主题切换位于状态栏右侧
- **🔌 只读数据接口** —— 由 `apps.json` 自动生成 `/api/apps.json`，供外部调用方取数

## 🧭 交互说明

| 操作 | 行为 |
| --- | --- |
| 空桌面 | 中间显示大号 `(oo)y` 机器人与时间；状态栏左侧显示 `Lollipop`，右侧显示主题与日期 |
| 点击 Dock 图标 | 在居中 island 窗口中打开或切换到该 App |
| Dock 图标横向滑动/滚轮 | App 较多时横向滚动 Dock |
| 鼠标悬浮 Dock 图标 | 图标轻微放大并显示名称提示 |
| 长按（鼠标/触摸）或右键 Dock 图标 | 打开菜单：新页面打开、刷新、退出 |
| 点击状态栏 App 名称或箭头 | 在新标签页打开独立页面，保留当前 iframe 状态 |
| 点击 Dock 左侧启动台按钮 | 打开居中大对话框，Grid 展示全部 App |
| 点击状态栏日期 | 在日期下方弹出实色圆角月历气泡，可左右切换月份；点击外部或 `Esc` 自动关闭 |
| 点击状态栏主题按钮 | 在浅色与暗色桌面之间切换 |
| 点击状态栏 Lollipop / Logo | 打开桌面菜单：启动台、关闭全部 App、重置桌面 |

## 🧠 设计说明

| 模块 | 关键点 |
| --- | --- |
| 状态栏 | 无背景色，直接浮在壁纸上；空桌面左侧显示 `Lollipop`，打开 App 后显示 Logo + 加粗 App 名称 + 向右箭头 |
| 状态栏右侧 | 顺序固定为：主题 - 日期 - 时间；空桌面隐藏时间，保留主题与日期 |
| 响应式隐藏 | 日期 → 时间 → Logo → App 名称依次隐藏；主题按钮始终保留 |
| 空桌面 | 大号 `(oo)y` 机器人沿用眨眼、发呆与视线跟随；下方显示实时时间 |
| island 窗口 | 固定填满中间安全区，四周留边，圆角、毛玻璃与阴影，不贴状态栏和 Dock |
| iframe 驻留 | 最多 5 个，LRU 淘汰非当前项；当前 App 永不淘汰；关闭即销毁 iframe |
| 驻留短横 | 贴住 Dock 底部内侧的 7×3 半透明圆头短横：不占布局空间，当前项较亮，驻留项较暗，被回收或退出后隐藏 |
| 隐藏 iframe | 使用 `visibility` / `opacity` 保持原尺寸，并配合 `content-visibility: hidden` 跳过隐藏帧渲染 |
| Dock 材质 | 半透明底色 + SVG 杂色贴图模拟毛玻璃，不使用 `backdrop-filter`，避免持续 GPU 模糊开销 |
| 启动台材质 | 变暗遮罩 + 半透明杂色贴图对话框，不使用高斯模糊 |
| 悬浮放大 | 根据指针到各图标的距离连续计算缩放，邻近图标平滑过渡，而非单图标离散跳变 |
| 刷新恢复 | 只恢复上次打开的 App；其他驻留 iframe 不强行恢复 |
| 启动台 | 原生 Popover 居中大对话框、Grid 不分页、超出滚动；点击外部、`Esc` 或点击空白自动关闭 |
| 日历气泡 | 原生 Popover；周日为首列，显示年、月、ISO 周数与 6 周网格；周一至周六圆点按 1 / 2 / 1+2 / 2+2 / 2+3 / 3+3 分行，周日用圆环表示；左右半透明无尾箭头切换月份；今天高亮；实色背景带淡水印月份数字 |
| 气泡遮罩 | 状态栏菜单或日历打开时，透明遮罩覆盖 iframe 与窗口区域，首次点击空白即关闭气泡且不穿透到 iframe |
| 不可嵌入 App | 构建期检查响应头；标记为不可嵌入时，点击 Dock/启动台直接当前页面跳转 |
| 主题 | 浅色为米白纸面 + 柔和晨光；暗色为近黑桌面 + 荧光青网格与紫粉氛围光 |

### iframe 可嵌入检测

`vite-plugins/app-icons.js` 在抓取图标的同时读取页面响应头：

- `X-Frame-Options: DENY` → 不可嵌入
- `Content-Security-Policy` 中 `frame-ancestors 'none'` → 不可嵌入
- `frame-ancestors` 仅允许特定来源且不包含 `*` / `'self'` → 不可嵌入
- 页面不可达时默认按可嵌入处理，由运行时加载失败兜底
- `apps.json` 可用 `iframe: false` 手动覆盖

当前 25 个 App 均允许 iframe 嵌入。`m.looly.top` 为跨子域，浏览器可能限制第三方 Cookie；状态栏箭头与窗口兜底按钮仍可在新页面打开。

### PWA 缓存策略

- 门户外壳、Dock、窗口框架、图标、字体与 `/api/apps.json` 在构建期预缓存。
- 门户根路径导航使用网络优先，离线回退到门户 `index.html`。
- iframe 里的同源 App 导航不再回退到门户首页，而是按自身 URL 进入运行时缓存；离线时回退到同一 URL 的缓存。
- 同源 App 资源使用缓存优先并后台更新；运行时缓存限制 160 条，超出时清理最旧条目。
- 如果 App 自己注册了子路径 Service Worker，会优先接管自己的页面与缓存，门户 SW 不抢占。
- 跨域 App（如 `m.looly.top`）由自身 SW / HTTP 缓存处理，门户 SW 不拦截。
- 同源 iframe 保留 `allow-same-origin`，确保 Service Worker、缓存、Cookie 与 localStorage 正常工作。

## 🔄 只改 apps.json 的发布流程

后续新增应用只需要在根目录 `apps.json` 中增加条目并推送到 `main`：

```json
{
  "NewApp": {
    "name": "新应用",
    "url": "https://looly.top/NewApp/",
    "emoji": "🧩"
  }
}
```

GitHub Actions 会执行 `npm ci && npm run build`，期间自动完成：

- 抓取每个应用站点的 maskable 图标或 favicon
- 检查每个站点是否允许 iframe 嵌入
- 按应用名称与完整 URL 的字符集下载 Noto Serif SC 字体子集
- 将图标与字体打包为同源静态资源，并写入 Service Worker 预缓存清单
- 生成 `/api/apps.json`

无需在本地执行构建或图标生成脚本，也不依赖本机图像处理环境。`public/` 中已提交站点自身的固定 PWA 图标，CI 构建时直接复用。

可选字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `icon` | string | 手工指定图标地址，覆盖构建期抓取结果 |
| `iframe` | boolean | 手工覆盖 iframe 可嵌入判定；`false` 时点击图标直接当前页面跳转 |

## 🗂 目录结构

```
LollipopHome/
├─ public/
│  ├─ favicon.svg
│  ├─ manifest.webmanifest
│  ├─ apple-touch-icon.png
│  ├─ pwa-192x192.png
│  ├─ pwa-512x512.png
│  ├─ pwa-maskable-192x192.png
│  └─ pwa-maskable-512x512.png
├─ src/
│  ├─ components/
│  │  ├─ StatusBar.vue         # 顶部状态栏、主题切换与桌面菜单
│  │  ├─ DesktopStage.vue      # 空桌面机器人、壁纸与 island iframe 窗口
│  │  ├─ DockBar.vue           # 底部 Dock、横向滚动、短横与长按/右键菜单
│  │  ├─ LaunchpadOverlay.vue  # 居中启动台宫格
│  │  ├─ LollipopFace.vue      # 可复用颜文字机器人
│  │  └─ AppIcon.vue           # 应用图标与 emoji / 首字降级
│  ├─ composables/
│  │  ├─ useDesktop.js         # iframe 驻留池、LRU、恢复与窗口操作
│  │  ├─ useClock.js           # 状态栏与空桌面时间
│  │  ├─ useApps.js            # 元数据、图标与可嵌入标记合并
│  │  ├─ useFace.js            # 字标表情状态机
│  │  ├─ useGaze.js            # 字标眼神跟随
│  │  ├─ useTheme.js           # 主题状态与 theme-color 同步
│  │  └─ useTitleFace.js       # 标签页标题轮播
│  ├─ data/
│  │  └─ faces.js              # 颜文字词表
│  ├─ utils/
│  │  └─ url.js                # 完整 URL 格式化
│  ├─ App.vue
│  ├─ main.js
│  ├─ pwa.js                   # Service Worker 注册
│  └─ styles.css               # 设计令牌与全局样式
├─ vite-plugins/
│  ├─ app-icons.js             # 构建期抓取图标 + 检查 iframe 可嵌入
│  ├─ apps-api.js              # 由 apps.json 生成只读数据接口
│  ├─ google-fonts.js          # 构建期下载 Google Fonts 子集
│  └─ pwa.js                   # 构建期生成 Service Worker 与缓存策略
├─ .github/workflows/deploy.yml
├─ apps.json                   # 项目清单（唯一需要维护的数据文件）
├─ index.html
├─ vite.config.js
└─ package.json
```

## 🔌 数据接口

站点是纯静态托管（GitHub Pages），没有服务端。这里的「接口」是构建阶段由 `apps.json` 生成的一份静态 JSON 文件，随构建产物一并发布，因此无需任何服务端进程。页面本身不引用、也不展示这个接口。

### 请求

```
GET https://looly.top/api/apps.json
```

| 项 | 说明 |
| --- | --- |
| 方法 | `GET`（`HEAD` 也可用，只返回响应头） |
| 参数 | 无 |
| 鉴权 | 无，公开只读 |
| 响应类型 | `application/json; charset=utf-8` |
| 跨域 | 允许任意来源（GitHub Pages 对静态资源返回 `Access-Control-Allow-Origin: *`），可直接在浏览器前端 `fetch` |

本地开发时同一路径由 dev server 提供：`http://localhost:5173/api/apps.json`。
部署在子路径时（`LOLLIPOP_BASE=/repo/`），地址相应变为 `/repo/api/apps.json`。
构建产物中的文件位置固定为 `dist/api/apps.json`。

### 响应

```json
{
  "count": 2,
  "apps": [
    {
      "id": "WhatToEat",
      "name": "今天吃点啥",
      "url": "https://looly.top/WhatToEat/",
      "emoji": "🍱"
    },
    {
      "id": "ConstellationDaily",
      "name": "每日星座",
      "url": "https://looly.top/ConstellationDaily/",
      "emoji": "✨"
    }
  ]
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` | number | `apps` 的条目数 |
| `apps` | array | 应用列表，顺序与 `apps.json` 中的书写顺序一致 |
| `apps[].id` | string | 应用标识，即 `apps.json` 中的键名 |
| `apps[].name` | string | 显示名称；源数据未提供时回退为 `id` |
| `apps[].url` | string | 应用入口地址，绝对 URL |
| `apps[].emoji` | string \| null | 图标降级用的字符；源数据未提供时为 `null` |

说明：

- 源数据中缺少 `url` 的条目会被过滤，不会出现在接口结果里。
- 接口只输出 `apps.json` 已有的三个字段，不返回站点图标与 iframe 可嵌入标记：它们属于构建期结果，不适合作为接口契约。
- 更新时机：修改 `apps.json` 后重新构建并部署，接口内容随之更新；接口没有独立的数据副本，始终与 `apps.json` 同源。

## 📄 License

[MIT](LICENSE) © Lollipop
