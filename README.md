# 🍭 Lollipop Home

> 一个可自由排布的全屏应用门户：方格纸画布、圆形徽章、长按摆放与 PWA 离线入口。

基于 **Vue 3 + Vite** 构建，无第三方 UI 库，支持 GitHub Pages 自动抓取图标与构建。

![tech](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js)
![tech](https://img.shields.io/badge/Vite-6-646cff?logo=vite)
![tech](https://img.shields.io/badge/PWA-offline-5a0fc8?logo=pwa)
![tech](https://img.shields.io/badge/%E9%83%A8%E7%BD%B2-GitHub%20Pages-222?logo=github)

## ✨ 特色

- **🗺 全屏笛卡尔画布** —— 画布可无限平移，原点固定在视口中心，徽章以世界坐标保存
- **📐 方格纸与纸质肌理** —— 浅色主题为米白方格纸，暗色主题为黑底荧光网格
- **🏅 圆形徽章** —— 图标铺满整枚徽章；名称沿下弧排布，顶部细铭文为完整应用 URL
- **🔤 构建期字体子集** —— GitHub Actions 自动下载 Google Fonts 的 Noto Serif SC 子集，打包为同源资源
- **🖐 自由摆放** —— 长按徽章提起后拖到任意位置，支持堆叠，后摆放的徽章位于上层
- **🔍 平移与缩放** —— 空白处拖拽平移；鼠标滚轮或双指手势以指针位置为锚点缩放
- **💾 本地持久化** —— 徽章位置与层序写入 localStorage，刷新后恢复并自动缩放为概览
- **🤖 CI 自动抓取图标** —— GitHub Actions 中执行 `npm run build` 即可完成图标抓取与打包
- **📱 PWA** —— 提供 manifest、站点图标与 Service Worker，可安装并离线打开入口页
- **🌗 双主题** —— 跟随系统或手动切换，并在本地记忆
- **🔌 只读数据接口** —— 由 `apps.json` 自动生成 `/api/apps.json`，供外部调用方取数

## 🧭 交互说明

| 操作 | 行为 |
| --- | --- |
| 拖拽空白处 | 平移整个画布 |
| 鼠标滚轮 / 双指捏合 | 以指针位置或双指中点为锚点缩放画布 |
| 鼠标悬浮徽章 | 徽章旋转 15°，移开后转回原位 |
| 短按徽章 | 在当前页签打开对应应用 |
| 长按徽章（约 380ms） | 提起徽章并使用抬升阴影；继续拖动即可摆放到任意位置 |
| 按住徽章直接移动 | 未达到长按时长时视为拖动画布 |
| 点击左上角 Logo | 打开画布菜单：适应全部、重置布局 |
| 点击右上角主题按钮 | 在浅色方格纸与暗色荧光网格之间切换 |

徽章被提起时会提升到最高层。层序使用带哨兵的环形双向链表维护，每次 `touch`
将节点移至顶层，并按链表顺序重排为 `1..N` 的 `z-index`，避免层级无限增长。

## 🧠 设计说明

| 模块 | 关键点 |
| --- | --- |
| 默认布局 | 首次访问时按当前视口计算居中网格，并立即写入本地存储 |
| 后续新增 | 从 `apps.json` 新增的应用在原网格中寻找不重叠空位，并追加到本地布局 |
| 窗口变化 | 不重算徽章位置，也不改变当前缩放比例 |
| 刷新恢复 | 恢复本地位置与层序，并自动计算全部徽章的外接范围，缩放为概览状态 |
| 重置布局 | 清除本地排列，按当前视口重新生成网格并居中显示 |
| 世界坐标 | 世界原点与视口中心对齐，平移和缩放只更新画布世界层的一次变换 |
| 图标适配 | 图标直接铺满整个圆形徽章，不再叠加应用专属底色；无图标时使用中性底色承载 emoji |
| 名称展示 | 应用名称通过 SVG `textPath` 沿徽章下部弧线排布；顶部以细字铭文显示该应用的完整 URL |
| 徽章质感 | 左上柔和高光、右下弧面暗部、细金属边缘、内倒角和分层投影共同构成凸面立体感；悬浮时旋转 15°，拖拽时切换为明显的多层抬升阴影 |
| 文字处理 | 不使用文字描边；应用名称与完整 URL 采用无描边文字，并分别放在上下两段圆角弧形背景带上 |
| 字体 | 徽章文字使用 Noto Serif SC 子集；构建时按 `apps.json` 用到的字符自动下载并随 PWA 预缓存 |
| 纸质背景 | 网格线间距随缩放按 2 的幂切换，保证任意倍率下保持清晰且不产生摩尔纹 |
| 主题 | 浅色为米白纸面 + 蓝灰网格；暗色为近黑底色 + 荧光青网格与紫粉氛围光 |
| PWA | 构建期生成带内容版本号的 Service Worker；导航网络优先并回退离线入口，静态资源缓存优先 |
| 子路径部署 | HTML 使用 `%BASE_URL%` 注入；manifest 使用相对路径；Service Worker 以自身 scope 解析资源 |

### 图标解析顺序

`vite-plugins/app-icons.js` 在每次构建（包括 GitHub Actions）时执行，顺序为：

1. Web App Manifest 中 `purpose` 包含 `maskable` 的图标
2. `<link rel="apple-touch-icon">`（平台会对该图标做遮罩裁切，按 maskable 处理）
3. Web App Manifest 中的普通图标
4. `<link rel="icon">`
5. 站点根路径的 `/favicon.ico`
6. 全部失败时，由前端降级为 `apps.json` 中的 `emoji`，再降级为名称首字

小图以内联 data URI 进入产物，大图由 Vite 输出为带哈希的静态资源。网络异常或站点不可达不会中断构建。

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
- 按应用名称与完整 URL 的字符集下载 Noto Serif SC 字体子集
- 把图标与字体打包进站点静态资源，并写入 Service Worker 预缓存清单
- 为新增应用计算画布位置（首次构图与浏览器端本地布局均自动处理）
- 生成 Service Worker 与 PWA 静态产物

无需在本地执行构建或图标生成脚本，也不依赖本机图像处理环境。`public/` 中已提交站点自身的固定 PWA 图标，CI 构建时直接复用。

可选字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `icon` | string | 手工指定图标地址，覆盖构建期抓取结果 |
| `iconMaskable` | boolean | 覆盖图标的 maskable 判定，决定是否铺满圆形窗口 |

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
│  │  ├─ CanvasBoard.vue      # 全屏画布、世界层、初始布局与手势接入
│  │  ├─ NotebookPaper.vue    # 方格纸背景与纸质纹理
│  │  ├─ AppBadge.vue         # 圆形徽章、环形文字与图标降级
│  │  └─ CornerControls.vue   # 左上 Logo 菜单与右上主题按钮
│  ├─ composables/
│  │  ├─ useAppLayout.js      # 位置、层序、首次排列与本地持久化
│  │  ├─ useCanvasViewport.js # 坐标转换、锚点缩放与概览适配
│  │  ├─ useCanvasGestures.js # 平移、双指缩放、长按提起与点击抑制
│  │  ├─ useApps.js           # 元数据与构建期图标合并
│  │  ├─ useFace.js           # 字标表情状态机
│  │  ├─ useGaze.js           # 字标眼神跟随
│  │  ├─ useTheme.js          # 主题状态与 theme-color 同步
│  │  └─ useTitleFace.js      # 标签页标题轮播
│  ├─ data/
│  │  ├─ canvas.js            # 画布、徽章、手势与存储常量
│  │  └─ faces.js             # 颜文字词表
│  ├─ utils/
│  │  ├─ layout.js            # 默认网格与新增空位计算
│  │  ├─ url.js               # 完整 URL 的铭文格式化
│  │  └─ zOrder.js            # 环形双向链表层序
│  ├─ App.vue
│  ├─ main.js
│  ├─ pwa.js                  # Service Worker 注册
│  └─ styles.css              # 设计令牌与全局样式
├─ vite-plugins/
│  ├─ app-icons.js            # 构建期抓取 maskable 图标 / favicon
│  ├─ apps-api.js             # 由 apps.json 生成只读数据接口
│  ├─ google-fonts.js         # 构建期下载 Google Fonts 子集
│  └─ pwa.js                  # 构建期生成 Service Worker 与预缓存清单
├─ .github/workflows/deploy.yml
├─ apps.json                  # 项目清单（唯一需要维护的数据文件）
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
- 接口只输出 `apps.json` 已有的三个字段，不返回站点图标：图标是构建期从各站点抓取的结果，可能随时失败并降级为 `emoji`，不适合作为接口契约。
- 更新时机：修改 `apps.json` 后重新构建并部署，接口内容随之更新；接口没有独立的数据副本，始终与 `apps.json` 同源。

## 📄 License

[MIT](LICENSE) © Lollipop
