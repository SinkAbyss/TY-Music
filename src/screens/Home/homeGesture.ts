import { type NAV_ID_Type } from '@/config/constant'
import { getDrawerCategoryForNavId, isOverlayNavId } from './tabs'
import { type DrawerPhase } from './Vertical/drawerMotion'
import { type PlayerPhase } from './Vertical/playerOverlay'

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
  headerBottom: number
}

export function canStartDrawerGesture({
  navId, playerPhase, drawerPhase, touches, x, y, dx, dy, miniPlayerTop, headerBottom,
}: DrawerGesture) {
  if (playerPhase !== 'closed' || touches !== 1) return false
  if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.45) return false
  if (drawerPhase === 'open' || drawerPhase === 'opening') return dx < 0
  if (drawerPhase !== 'closed' && drawerPhase !== 'closing') return false
  if (x <= 24 || navId === 'nav_daily_rec' || isOverlayNavId(navId)) return false
  if (y >= miniPlayerTop - 8) return false
  const category = getDrawerCategoryForNavId(navId)
  const hasTabs = category === 'discover' || category === 'netease' || category === 'library'
  const extra = navId === 'nav_songlist' || navId === 'nav_download' ? 112 : 64
  if (hasTabs && y <= headerBottom + extra) return false
  return dx > 0
}
