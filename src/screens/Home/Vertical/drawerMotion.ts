export type DrawerPhase = 'closed' | 'opening' | 'open' | 'dragging' | 'closing' | 'disposed'

interface DrawerDriver {
  stopAnimation: (read?: (value: number) => void) => void
  setValue: (value: number) => void
  animate: (to: number, done: (finished: boolean) => void, velocity?: number) => void
}

interface DrawerDrag {
  startX: number
  latestDx: number
  reading: boolean
  pendingRelease: { velocity: number } | null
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

  function settle(open: boolean, resize = false, velocity = 0) {
    if (phase === 'disposed') return
    const revision = ++token
    const needRead = phase === 'opening' || phase === 'closing' || drag?.reading
    targetOpen = open
    drag = null
    const to = open ? width : 0
    const target = open ? 'open' : 'closed'
    phase = open ? 'opening' : 'closing'

    function run(value: number) {
      if (token !== revision) return
      if (Number.isFinite(value)) lastX = clamp(value)
      if (resize || Math.abs(to - lastX) <= 0.5) {
        lastX = to
        driver.setValue(to)
        phase = target
        changed()
        return
      }
      driver.animate(to, finished => {
        if (token !== revision) return
        lastX = to
        if (!finished) driver.setValue(to)
        phase = target
        changed()
      }, (to - lastX) * velocity < 0 ? 0 : velocity)
      changed()
    }

    if (needRead && !resize) {
      changed()
      driver.stopAnimation(run)
    } else {
      driver.stopAnimation()
      run(lastX)
    }
  }

  function apply(active: DrawerDrag) {
    lastX = clamp(active.startX + active.latestDx)
    driver.setValue(lastX)
    if (active.pendingRelease) {
      const { velocity } = active.pendingRelease
      const threshold = width * (targetOpen ? 0.42 : 0.30)
      const open = velocity > 260 || (velocity >= -350 && lastX >= threshold)
      settle(open, false, velocity)
    }
  }

  function finishDrag(session: number, dx: number, vx: number) {
    if (session !== token || !drag || drag.pendingRelease) return
    drag.latestDx = dx
    drag.pendingRelease = { velocity: Math.max(-2400, Math.min(2400, vx * 1000)) }
    if (!drag.reading) apply(drag)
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
      // 静止端点的位置已知，只有中断弹簧才需要异步读取原生位移。
      const reading = phase === 'opening' || phase === 'closing'
      const active: DrawerDrag = { startX: lastX, latestDx: 0, reading, pendingRelease: null }
      drag = active
      phase = 'dragging'
      changed()
      if (!reading) return session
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
    releaseDrag: finishDrag,
    terminateDrag(session: number) {
      // 原生取消没有松手速度。按最后一帧的实际位置结算，保留尚未回读的位移。
      if (drag) finishDrag(session, drag.latestDx, 0)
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
