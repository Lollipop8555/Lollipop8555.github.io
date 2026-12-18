/**
 * 将应用地址整理为适合徽章铭文展示的完整 URL。
 *
 * 保留协议、域名、路径、查询串和锚点，仅去掉根路径与末尾多余斜杠。
 *
 * @param {string} rawUrl 原始地址
 * @returns {string}
 */
export function formatUrlForInscription(rawUrl) {
  try {
    const url = new URL(rawUrl)
    const pathname = url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, '')
    return `${url.protocol}//${url.host}${pathname}${url.search}${url.hash}`
  } catch {
    return String(rawUrl || '')
  }
}

