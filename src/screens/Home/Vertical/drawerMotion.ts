export type DrawerPhase = 'closed' | 'opening' | 'open' | 'dragging' | 'closing' | 'disposed'

interface DrawerDriver {
  stopAnimation: (read?: (value: number) => void) => void
  setValue: (value: number) => void
  animate: (to: number, done: (finished: boolean) => void) => void
}

interface DrawerDrag {
  startX: number
  latestDx: number
  reading: boolean
  pendingRelease: { vx: number } | null
}

export function deriveDrawerView(phase: DrawerPhase, pauseHomeGlass: boolean) {
  return {
    mountMask: phase !== 'closed' && phase !== 'disposed',
    dismissible: phase === 'open' || phase === 'opening',
    menuEnabled: phase === 'open',
    pauseDrawerGlass: phase === 'closed' || pauseHomeGlass,
  }
}

export function createDrawerMotion(width: number, driver: DrawerDriver, changed: () => void) {
  let phase: DrawerPhase = 'closed'
  let targetOpen = false
  let lastX = 0
  let token = 0
  let drag: DrawerDrag | null = null
  const clamp = (x: number) => Math.max(0, Math.min(width, x))

  function settle(open: boolean, resize = false) {
    if (phase === 'disposed') return
    const revision = ++token
    targetOpen = open
    drag = null
    const to = open ? width : 0
    const target = open ? 'open' : 'closed'
    phase = open ? 'opening' : 'closing'
    driver.stopAnimation()
    if (resize) {
      lastX = to
      driver.setValue(to)
      phase = target
    } else {
      driver.animate(to, finished => {
        if (token !== revision) return
        lastX = to
        if (!finished) driver.setValue(to)
        phase = target
        changed()
      })
    }
    changed()
  }

  function apply(active: DrawerDrag) {
    lastX = clamp(active.startX + active.latestDx)
    driver.setValue(lastX)
    if (active.pendingRelease) {
      const { vx } = active.pendingRelease
      settle(vx > 0.35 ? true : vx < -0.35 ? false : lastX > width * 0.42)
    }
  }

  return {
    get phase() { return phase },
    observe(value: number) {
      if ((phase === 'opening' || phase === 'closing') && Number.isFinite(value)) lastX = clamp(value)
    },
    open: () => settle(true),
    close() {
      if (phase !== 'closed' && phase !== 'closing') settle(false)
    },
    resize(nextWidth: number) {
      if (nextWidth === width || phase === 'disposed') return
      width = nextWidth
      settle(targetOpen, true)
    },
    startDrag() {
      if (phase === 'disposed' || phase === 'dragging') return null
      const session = ++token
      const active: DrawerDrag = { startX: lastX, latestDx: 0, reading: true, pendingRelease: null }
      drag = active
      phase = 'dragging'
      changed()
      driver.stopAnimation(value => {
        if (session !== token || !active.reading) return
        active.reading = false
        active.startX = Number.isFinite(value) ? clamp(value) : lastX
        apply(active)
      })
      return session
    },
    moveDrag(session: number, dx: number) {
      if (session !== token || !drag || drag.pendingRelease) return
      drag.latestDx = dx
      if (!drag.reading) apply(drag)
    },
    releaseDrag(session: number, dx: number, vx: number) {
      if (session !== token || !drag || drag.pendingRelease) return
      drag.latestDx = dx
      drag.pendingRelease = { vx }
      if (!drag.reading) apply(drag)
    },
    terminateDrag(session: number) {
      if (session === token && drag && !drag.pendingRelease) settle(targetOpen)
    },
    dispose() {
      if (phase === 'disposed') return
      token++
      drag = null
      phase = 'disposed'
      driver.stopAnimation()
    },
  }
}
