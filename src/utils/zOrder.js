/**
 * 环形双向链表节点。
 *
 * 链表带一个哨兵节点，哨兵的下一个节点是最底层，上一个节点是最顶层。
 */
class OrderNode {
  constructor(id = null) {
    this.id = id
    this.prev = null
    this.next = null
  }
}

/**
 * 以环形双向链表维护徽章的层叠顺序。
 *
 * `sentinel.next` 是最底层，`sentinel.prev` 是最顶层。每次调用 `touch(id)`
 * 都会把节点摘下并接到最顶层，随后按链表顺序重排 z-index。这样既满足
 * 「后摆放的在上」的语义，也避免 z-index 无限增长。
 */
export class CircularZOrder {
  constructor(ids = []) {
    this.sentinel = new OrderNode()
    this.sentinel.prev = this.sentinel
    this.sentinel.next = this.sentinel
    this.nodes = new Map()
    this.sync(ids)
  }

  /**
   * 与最新应用列表同步：删除已经不存在的节点，新节点放到最顶层。
   *
   * @param {string[]} ids 当前存在的全部应用标识
   */
  sync(ids) {
    const valid = new Set(ids)

    for (const [id, node] of this.nodes) {
      if (!valid.has(id)) {
        this.detach(node)
        this.nodes.delete(id)
      }
    }

    for (const id of ids) {
      if (!this.nodes.has(id)) {
        const node = new OrderNode(id)
        this.nodes.set(id, node)
        this.insertTop(node)
      }
    }
  }

  /**
   * 将指定节点提升到最顶层。
   *
   * @param {string} id 应用标识
   */
  touch(id) {
    let node = this.nodes.get(id)
    if (!node) {
      node = new OrderNode(id)
      this.nodes.set(id, node)
    } else {
      this.detach(node)
    }
    this.insertTop(node)
  }

  /**
   * 返回从最底层到最顶层的标识列表。
   *
   * @returns {string[]}
   */
  toArray() {
    const result = []
    for (let node = this.sentinel.next; node !== this.sentinel; node = node.next) {
      result.push(node.id)
    }
    return result
  }

  detach(node) {
    node.prev.next = node.next
    node.next.prev = node.prev
    node.prev = null
    node.next = null
  }

  insertTop(node) {
    const tail = this.sentinel.prev
    node.prev = tail
    node.next = this.sentinel
    tail.next = node
    this.sentinel.prev = node
  }
}

