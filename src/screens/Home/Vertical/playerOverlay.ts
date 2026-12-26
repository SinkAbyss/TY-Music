import { PAGE_COVER, type Presentation } from '../../PlayDetail/presentation'

type Stable = 'closed' | 'open'
export type PlayerPhase = Stable | 'dragOpening' | 'opening' | 'dragClosing' | 'closing' | 'disposed'
export type DragKind = 'mini' | 'dismiss' | 'interrupt'

export interface DragHandle {
  readonly session: number
  readonly token: number
}

interface ActiveDrag {
  session: number
  token: number
  kind: DragKind
  startP: number
  latestDy: number
  reading: boolean
  pendingRelease: { vy: number } | null
}

interface ProgressDriver {
  stopAnimation: (read?: (value: number) => void) => void
  setValue: (value: number) => void
  animate: (to: number, duration: number, done: (finished: boolean) => void, velocity?: number) => void
}

export function derivePlayerView(
  phase: PlayerPhase,
  keyboardShown = false,
  hasTrack = false,
  presentation?: Presentation,
) {
  const closed = phase === 'closed'
  const open = phase === 'open'
  const overlayActive = !closed && phase !== 'disposed'
  const isMorphing = overlayActive && !open
  const miniEnabled = closed && !keyboardShown
  return {
    overlayActive,
    isAnimating: phase === 'opening' || phase === 'closing',
    isMorphing,
    mountPlayDetail: overlayActive,
    pauseHomeGlass: overlayActive,
    allowDrawerGesture: closed,
    showSharedCover: hasTrack && isMorphing &&
      presentation?.pageIndex === PAGE_COVER && presentation.queuePhase === 'hidden',
    pointerEvents: {
      gestureHost: isMorphing ? 'auto' : phase === 'disposed' ? 'none' : 'box-none',
      morphClip: miniEnabled ? 'box-none' : open ? 'auto' : 'none',
      playDetail: open ? 'auto' : 'none',
      mini: miniEnabled ? 'auto' : 'none',
    } as const,
  }
}

const clamp = (p: number) => Math.max(0, Math.min(1, p))

export function createPlayerOverlay(driver: ProgressDriver, travel: () => number, changed: () => void) {
  let phase: PlayerPhase = 'closed'
  let origin: Stable = 'closed'
  // 中途接管时 origin 是动画目标，状态栏则跟随上次定格的页面。
  let lastStable: Stable = 'closed'
  let animToken = 0
  let dragSession = 0
  let activeDrag: ActiveDrag | null = null
  let lastProgress = 0

  function advance() {
    dragSession++
    return ++animToken
  }

  function setPhase(next: PlayerPhase) {
    phase = next
    if (next === 'open' || next === 'closed') lastStable = next
    changed()
  }

  function write(value: number) {
    lastProgress = value
    driver.setValue(value)
  }

  // 调用方先使旧会话失效。stopAnimation 可同步触发上一段动画的完成回调。
  function settle(target: Stable, animated = true, rebound = false, velocity = 0) {
    const token = animToken
    const opening = target === 'open'
    const { isAnimating } = derivePlayerView(phase)
    const interrupted = isAnimating || activeDrag?.kind === 'interrupt'
    const needRead = isAnimating || activeDrag?.reading
    activeDrag = null
    setPhase(opening ? 'opening' : 'closing')

    function run(value: number) {
      if (token !== animToken) return
      const p = Number.isFinite(value) ? clamp(value) : lastProgress
      lastProgress = p
      const to = opening ? 1 : 0
      if (!animated || (opening ? p >= 0.995 : p <= 0.005)) {
        write(to)
        setPhase(target)
        return
      }
      const duration = !opening
        ? Math.max(300, Math.round(460 * p))
        : rebound
          ? Math.max(280, Math.round(380 * (1 - p)))
          : interrupted ? 400 : Math.max(320, Math.round(500 * (1 - p)))
      driver.animate(to, duration, finished => {
        if (token !== animToken) return
        if (finished) lastProgress = to
        else write(to)
        setPhase(target)
      }, (to - p) * velocity < 0 ? 0 : velocity)
    }

    if (needRead && animated) driver.stopAnimation(run)
    else {
      driver.stopAnimation()
      run(lastProgress)
    }
  }

  function command(target: Stable, animated = true) {
    if (phase === 'disposed') return
    advance()
    settle(target, animated)
  }

  function current(handle: DragHandle) {
    if (!activeDrag || activeDrag.pendingRelease) return null
    if (handle.session !== dragSession || handle.token !== animToken) return null
    return activeDrag
  }

  function apply(drag: ActiveDrag) {
    const distance = Math.max(1, travel())
    write(clamp(drag.startP - drag.latestDy / distance))
    if (!drag.pendingRelease) return
    const { vy } = drag.pendingRelease
    // 手势向下为正，展开进度向上为正。将 dp/ms 换成每秒进度。
    const rawVel = (-vy * 1000) / distance
    const velocity = Math.max(-6, Math.min(6, rawVel))
    const dy = drag.latestDy
    if (drag.kind === 'interrupt' && Math.abs(dy) < 8 && Math.abs(vy) < 0.25) {
      settle(origin, true, origin === 'open', velocity)
      return
    }
    const open = drag.kind === 'mini'
      ? dy < -70 || vy < -0.42 || lastProgress > 0.45
      : drag.kind === 'dismiss'
        ? !(dy > 80 || vy > 0.42)
        : vy < -0.42 ? true : vy > 0.42 ? false : lastProgress > 0.45
    settle(open ? 'open' : 'closed', true, drag.kind === 'dismiss' && open, velocity)
  }

  function startDrag(kind: DragKind): DragHandle | null {
    if (kind === 'interrupt') {
      if (!derivePlayerView(phase).isAnimating) return null
    } else if (phase !== (kind === 'mini' ? 'closed' : 'open')) return null
    origin = phase === 'open' || phase === 'opening' ? 'open' : 'closed'
    const expanding = phase === 'closed' || phase === 'opening'
    const token = advance()
    const drag: ActiveDrag = {
      session: dragSession, kind, token, startP: lastProgress, latestDy: 0,
      reading: kind === 'interrupt', pendingRelease: null,
    }
    activeDrag = drag
    setPhase(expanding ? 'dragOpening' : 'dragClosing')
    if (drag.reading) {
      driver.stopAnimation(value => {
        if (activeDrag !== drag || drag.token !== animToken || !drag.reading) return
        drag.reading = false
        drag.startP = Number.isFinite(value) ? clamp(value) : lastProgress
        apply(drag)
      })
    } else {
      driver.stopAnimation()
    }
    return { session: drag.session, token }
  }

  function cancelDrag(handle: DragHandle) {
    if (!current(handle)) return
    advance()
    settle(origin, true, origin === 'open')
  }

  return {
    get phase() { return phase },
    get ownsStatusBar() { return lastStable === 'open' && phase !== 'disposed' },
    get animToken() { return animToken },
    get dragSession() { return dragSession },
    get lastProgress() { return lastProgress },
    observe(value: number) {
      if (derivePlayerView(phase).isAnimating && Number.isFinite(value)) lastProgress = clamp(value)
    },
    open: () => command('open'),
    close: (animated = true) => command('closed', animated),
    startDrag,
    moveDrag(handle: DragHandle, dy: number) {
      const drag = current(handle)
      if (!drag) return
      drag.latestDy = dy
      if (!drag.reading) apply(drag)
    },
    releaseDrag(handle: DragHandle, dy: number, vy: number) {
      const drag = current(handle)
      if (!drag) return
      // 松手立即作废外部句柄，仅保留本次原生读取的完成权。
      drag.token = advance()
      drag.session = dragSession
      drag.latestDy = dy
      drag.pendingRelease = { vy }
      if (!drag.reading) apply(drag)
    },
    cancelDrag,
    terminateDrag: cancelDrag,
    dispose() {
      if (phase === 'disposed') return
      advance()
      phase = 'disposed'
      activeDrag = null
      driver.stopAnimation()
    },
  }
}

export type PlayerOverlay = ReturnType<typeof createPlayerOverlay>
