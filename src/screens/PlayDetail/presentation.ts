export const PAGE_INFO = 0
export const PAGE_COVER = 1
export const PAGE_LYRIC = 2

export type QueuePhase = 'hidden' | 'dragShowing' | 'showing' | 'shown' | 'dragHiding' | 'hiding'

export interface Presentation {
  pageIndex: number
  queuePhase: QueuePhase
}

// 展示态由首页浮层或独立播放页持有，手势和返回键在 React 刷新前也读到同一份快照。
export function createPresentation(pageIndex: number) {
  let state: Presentation = { pageIndex, queuePhase: 'hidden' }
  const listeners = new Set<() => void>()
  function update(next: Presentation) {
    state = next
    listeners.forEach(listener => listener())
  }

  function setQueue(open: boolean) {
    const phase = state.queuePhase
    if (open ? phase === 'shown' || phase === 'showing' : phase === 'hidden' || phase === 'hiding') return
    update({ ...state, queuePhase: open ? 'showing' : 'hiding' })
  }

  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    reset(pageIndex: number, withQueue: boolean) {
      update({ pageIndex, queuePhase: withQueue ? 'shown' : 'hidden' })
    },
    setPage(pageIndex: number) {
      if (state.pageIndex !== pageIndex) update({ ...state, pageIndex })
    },
    setQueue,
    handleQueueBack() {
      const { queuePhase } = state
      if (queuePhase === 'hidden') return false
      setQueue(false)
      return true
    },
    startQueueDrag(show: boolean) {
      if (state.queuePhase !== (show ? 'hidden' : 'shown')) return
      update({ ...state, queuePhase: show ? 'dragShowing' : 'dragHiding' })
    },
    finishQueueAnimation(start: Presentation) {
      if (state !== start) return
      if (start.queuePhase !== 'showing' && start.queuePhase !== 'hiding') return
      update({ ...state, queuePhase: start.queuePhase === 'showing' ? 'shown' : 'hidden' })
    },
  }
}

export type PlayerPresentation = ReturnType<typeof createPresentation>
