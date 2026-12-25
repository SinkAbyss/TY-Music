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
  let horizontalQueue: (() => void) | null = null
  let lastPress: number | null = null

  function registerQueue(close: () => void) {
    horizontalQueue = close
    return () => {
      if (horizontalQueue === close) horizontalQueue = null
    }
  }

  function register(navId: NAV_ID_Type, active: boolean, handler: () => void) {
    if (!active) return
    leaves.set(navId, handler)
    return () => {
      if (leaves.get(navId) === handler) leaves.delete(navId)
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
    const local = leaves.get(navId)
    if (local) {
      local()
      return true
    }
    const target = getBackTargetNavId(navId, lastNavId)
    if (target) navigate(target)
    else if (previous !== null && now - previous < 2000) exit()
    else {
      lastPress = now
      prompt()
    }
    return true
  }

  return { register, registerQueue, dispatch }
}
