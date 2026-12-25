import { type NAV_ID_Type } from '@/config/constant'
import { type PlayerPresentation } from '../PlayDetail/presentation'
import { type PlayerOverlay } from './Vertical/playerOverlay'
import { type createDrawerMotion } from './Vertical/drawerMotion'
import { getBackTargetNavId } from './tabs'

export interface HomeLayers {
  player: Pick<PlayerOverlay, 'phase' | 'close'>
  drawer: Pick<ReturnType<typeof createDrawerMotion>, 'phase' | 'close'>
  presentation: PlayerPresentation
}

interface BackRequest {
  homeFocused: boolean
  layers: HomeLayers | null
  navId: NAV_ID_Type
  lastNavId: NAV_ID_Type
  navigate: (id: NAV_ID_Type) => void
  exit: () => void
  prompt: () => void
}

export function createHomeBack() {
  const leaves = new Map<NAV_ID_Type, () => void>()
  const filters = new Map<NAV_ID_Type, () => void>()
  const discovery: NAV_ID_Type[] = []

  // 搜索和设置覆盖在原页面之上，不改变发现子页的进入顺序。
  function visit(id: NAV_ID_Type) {
    if (id === 'nav_daily_rec') discovery.length = 0
    if (id !== 'nav_songlist' && id !== 'nav_top') return
    if (discovery[discovery.length - 1] !== id) discovery.push(id)
  }

  let horizontalQueue: (() => void) | null = null
  let lastPress: number | null = null

  function registerQueue(close: () => void) {
    horizontalQueue = close
    return () => {
      if (horizontalQueue === close) horizontalQueue = null
    }
  }

  function register(navId: NAV_ID_Type, active: boolean, handler: () => void, filter = false) {
    if (!active) return
    const handlers = filter ? filters : leaves
    handlers.set(navId, handler)
    return () => {
      if (handlers.get(navId) === handler) handlers.delete(navId)
    }
  }

  function dispatch({
    homeFocused, layers, navId, lastNavId, navigate, exit, prompt,
  }: BackRequest, now = Date.now()) {
    const previous = lastPress
    lastPress = null
    if (!homeFocused) return false
    if (horizontalQueue) {
      horizontalQueue()
      return true
    }
    if (layers) {
      const { player, drawer, presentation } = layers
      if (player.phase !== 'closed' && player.phase !== 'disposed') {
        if (presentation.handleQueueBack()) return true
        if (player.phase !== 'closing') player.close()
        return true
      }
      if (drawer.phase !== 'closed' && drawer.phase !== 'disposed') {
        if (drawer.phase !== 'closing') drawer.close()
        return true
      }
    }
    const local = filters.get(navId) ?? leaves.get(navId)
    if (local) {
      local()
      return true
    }
    let target = getBackTargetNavId(navId, lastNavId)
    if (discovery[discovery.length - 1] === navId) {
      discovery.pop()
      target = discovery[discovery.length - 1] ?? target
    }
    if (target) navigate(target)
    else if (previous !== null && now - previous < 2000) exit()
    else {
      lastPress = now
      prompt()
    }
    return true
  }

  return { register, registerQueue, visit, dispatch }
}
