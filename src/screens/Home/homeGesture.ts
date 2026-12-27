import { type NAV_ID_Type } from '@/config/constant'
import { DRAWER_CATEGORIES } from './tabs'
import { type DrawerPhase } from './Vertical/drawerMotion'
import { type PlayerPhase } from './Vertical/playerOverlay'

export const DRAWER_EDGE = 48

interface DrawerGesture {
  navId: NAV_ID_Type
  playerPhase: PlayerPhase
  drawerPhase: DrawerPhase
  touches: number
  x: number
  y: number
  dx: number
  dy: number
  miniPlayerTop: number
  detailOpen: boolean
  controlTouched: boolean
}

export function canStartDrawerGesture({
  navId, playerPhase, drawerPhase, touches, x, y, dx, dy, miniPlayerTop, detailOpen, controlTouched,
}: DrawerGesture) {
  if (playerPhase !== 'closed' || touches !== 1 || controlTouched || y >= miniPlayerTop - 8) return false
  if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.45) return false
  if (drawerPhase === 'open' || drawerPhase === 'opening') return dx < 0
  if (drawerPhase !== 'closed' && drawerPhase !== 'closing') return false
  if (detailOpen || dx <= 0) return false
  const category = DRAWER_CATEGORIES.find(item => item.navIds.includes(navId))
  return !!category && (category.defaultNavId === navId || x <= DRAWER_EDGE)
}
